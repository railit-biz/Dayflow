// 앱이 쓰는 만큼만 흉내 낸 PostgREST. 행은 메모리에 있고 모르는 표·열·연산자는 거절한다.
// 표의 열과 기본값은 supabase/migrations 를 따른다. 플랜 한도 같은 트리거는 흉내 내지 않는다(pnpm test:db 가 확인한다).
import { randomUUID } from "node:crypto";
import { ApiError, Unsupported } from "./errors";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type Row = Record<string, Json>;
export type Caller = { role: "service" } | { role: "user"; userId: string };

interface Table {
  key: string;
  /** 행의 주인을 가리키는 열. */
  owner: string;
  unique?: string[];
  /** 결제 표처럼 service_role 만 읽고 쓴다. */
  serverOnly?: boolean;
  /** 주인 열의 기본값이 auth.uid() 이고 앱은 보내지 않는다. */
  ownerDefault?: boolean;
  /** 고칠 때 updated_at 을 바꾸는 트리거가 있다. */
  touch?: boolean;
  /** 기본값. REQUIRED 는 NOT NULL 이면서 기본값이 없는 열이다. */
  columns: Record<string, Json | typeof REQUIRED | (() => Json)>;
  check?: (row: Row) => boolean;
}

const REQUIRED: unique symbol = Symbol("required");
const uuid = () => randomUUID();
/** Postgres 가 timestamptz 를 돌려주는 모양. */
export const stamp = (at = new Date()) => at.toISOString().replace("Z", "+00:00");
const now = () => stamp();
const owned: Table["columns"] = { id: uuid, user_id: REQUIRED };

const TABLES: Record<string, Table> = {
  profiles: {
    key: "id", owner: "id", touch: true,
    columns: { id: REQUIRED, display_name: null, plan: "free", plan_updated_at: null, preferences: () => ({}), updated_at: now },
  },
  categories: {
    key: "id", owner: "user_id", unique: ["user_id", "kind", "name"],
    columns: { ...owned, name: REQUIRED, kind: REQUIRED, icon: null, color: null, parent_id: null, position: 0 },
  },
  transactions: {
    key: "id", owner: "user_id",
    columns: {
      ...owned, account_id: null, category_id: null, kind: REQUIRED, amount: REQUIRED, memo: null,
      occurred_at: now, created_at: now, description: null, counterparty: null,
    },
  },
  subscriptions: {
    key: "id", owner: "user_id",
    columns: {
      ...owned, name: REQUIRED, amount: REQUIRED, cycle: REQUIRED, next_billing_at: REQUIRED,
      account_id: null, category_id: null, active: true, created_at: now,
    },
  },
  calendar_events: {
    key: "id", owner: "user_id",
    columns: {
      ...owned, title: REQUIRED, description: null, starts_at: REQUIRED, ends_at: null, all_day: false, color: null,
      recurrence_rule: null, created_at: now, cat: null, place: null, alarm: null,
    },
  },
  notes: {
    key: "id", owner: "user_id", touch: true,
    columns: {
      ...owned, title: null, body: null, tags: () => [], pinned: false, created_at: now, updated_at: now,
      folder: null, starred: false,
    },
  },
  google_calendar_connections: {
    key: "user_id", owner: "user_id", serverOnly: true,
    columns: { user_id: REQUIRED, refresh_token: REQUIRED, broken: false, connected_at: now },
  },
  note_shares: {
    key: "note_id", owner: "user_id", ownerDefault: true,
    columns: { note_id: REQUIRED, user_id: REQUIRED, token: () => uuid().replaceAll("-", ""), created_at: now },
  },
  pinned_info: {
    key: "id", owner: "user_id",
    columns: {
      ...owned, label: REQUIRED, value: REQUIRED, category: null, is_secret: false, position: 0, created_at: now,
    },
  },
  billing_subscriptions: {
    key: "user_id", owner: "user_id", serverOnly: true, touch: true,
    columns: {
      user_id: REQUIRED, customer_key: REQUIRED, billing: null, status: "none", billing_key: null, card_label: null,
      trial_used: false, current_period_end: null, next_charge_at: null, failed_count: 0, pending_order_id: null,
      plan_off_at: null, cancel_requested_at: null, created_at: now, updated_at: now,
    },
    check: (row) =>
      (!["trialing", "active", "past_due"].includes(String(row.status)) || row.billing_key !== null) &&
      (row.cancel_requested_at === null || row.pending_order_id !== null),
  },
  billing_payments: {
    key: "order_id", owner: "user_id", serverOnly: true, touch: true,
    columns: {
      order_id: REQUIRED, user_id: null, billing: REQUIRED, amount: REQUIRED, status: "pending", payment_key: null,
      failure_code: null, failure_message: null, approved_at: null, period_end: null, refunded_amount: 0,
      refunded_at: null, refund_applied_at: null, receipt_url: null, created_at: now, updated_at: now,
    },
  },
};

/** 화면이 열릴 때 읽지만 이 테스트가 쓰지 않는 표. 늘 비어 있고 쓰기는 받지 않는다. */
const EMPTY_TABLES = new Set([
  "sticky_notes", "checklist_items", "daily_logs", "ledger_rules", "category_rules", "savings_goals",
]);

const FOREIGN_KEYS: Record<string, string> = { categories: "category_id", accounts: "account_id" };

/** 이름이 _at·_end 로 끝나는 열은 timestamptz 다. 정기구독의 결제일만 date 다. */
const isTimestamp = (column: string) => /_(at|end)$/.test(column) && column !== "next_billing_at";

/** 괄호와 따옴표 밖의 쉼표로 나눈다. */
function split(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  return text ? [...parts, text.slice(start)] : parts;
}

type Predicate = (row: Row) => boolean;

/** "열.연산자.값", "열.not.연산자.값", "and(…)", "or(…)". */
function parseCondition(text: string, assertColumn: (name: string) => void): Predicate {
  const group = /^(and|or)\((.*)\)$/s.exec(text);
  if (group) {
    const parts = split(group[2]).map((part) => parseCondition(part, assertColumn));
    return group[1] === "and" ? (row) => parts.every((test) => test(row)) : (row) => parts.some((test) => test(row));
  }
  const match = /^(\w+)\.(not\.)?(\w+)\.(.*)$/s.exec(text);
  if (!match) throw new Unsupported(`조건 ${text}`);
  const [, column, not, operator, raw] = match;
  assertColumn(column);

  const comparable = (value: Json) => (isTimestamp(column) ? Date.parse(String(value)) : String(value));
  const operand = comparable(raw.replace(/^"(.*)"$/s, "$1"));
  const list = operator === "in" ? split(raw.slice(1, -1)) : [];
  const tests: Record<string, (value: Json) => boolean> = {
    eq: (value) => comparable(value) === operand,
    neq: (value) => comparable(value) !== operand,
    lt: (value) => comparable(value) < operand,
    lte: (value) => comparable(value) <= operand,
    gt: (value) => comparable(value) > operand,
    gte: (value) => comparable(value) >= operand,
    in: (value) => list.includes(String(value)),
  };
  if (operator === "is") {
    if (raw !== "null") throw new Unsupported(`조건 ${text}`);
    return (row) => (row[column] === null) !== !!not;
  }
  const test = tests[operator];
  if (!test) throw new Unsupported(`연산자 ${operator}`);
  // SQL 처럼 NULL 과의 비교는 not 을 붙여도 참이 아니다.
  return (row) => row[column] !== null && test(row[column]) !== !!not;
}

function compareRows(order: string, assertColumn: (name: string) => void) {
  const keys = split(order).map((entry) => {
    const [column, direction = "asc", nulls] = entry.split(".");
    assertColumn(column);
    const desc = direction === "desc";
    return { column, desc, nullsFirst: nulls ? nulls === "nullsfirst" : desc };
  });
  return (a: Row, b: Row) => {
    for (const { column, desc, nullsFirst } of keys) {
      const [left, right] = [a[column], b[column]];
      if (left === right) continue;
      if (left === null || right === null) return (left === null) === nullsFirst ? -1 : 1;
      const [x, y] = isTimestamp(column)
        ? [Date.parse(String(left)), Date.parse(String(right))]
        : typeof left === "number" && typeof right === "number" ? [left, right] : [String(left), String(right)];
      if (x !== y) return (x < y) !== desc ? -1 : 1;
    }
    return 0;
  };
}

export interface RestRequest {
  method: string;
  table: string;
  params: URLSearchParams;
  prefer: string;
  /** 정확히 한 행을 객체로 받겠다는 요청(.single()). */
  single: boolean;
  body: unknown;
}

export interface RestReply {
  status: number;
  body?: Json;
  contentRange?: string;
}

const RESERVED = new Set(["select", "order", "offset", "limit", "on_conflict", "columns"]);

export class Database {
  private readonly tables = new Map(Object.keys(TABLES).map((name) => [name, [] as Row[]]));

  /** 테스트가 준비하거나 확인할 때 쓰는 행. 권한과 무관하게 그대로 돌려준다. */
  rows(name: string): Row[] {
    const rows = this.tables.get(name);
    if (!rows) throw new Unsupported(`표 ${name}`);
    return rows;
  }

  insert(name: string, values: Row): Row {
    const table = TABLES[name];
    const row: Row = {};
    for (const [column, initial] of Object.entries(table.columns)) {
      const value = column in values ? values[column] : typeof initial === "function" ? initial() : initial;
      if (typeof value === "symbol" || (initial === REQUIRED && value === null)) {
        throw new ApiError(400, "23502", `null value in column "${column}" of relation "${name}"`);
      }
      row[column] = normalize(column, value);
    }
    const rows = this.rows(name);
    const same = (columns: string[]) => rows.some((other) => columns.every((column) => other[column] === row[column]));
    if (same([table.key]) || (table.unique && same(table.unique))) {
      throw new ApiError(409, "23505", "duplicate key value violates unique constraint");
    }
    this.assertCheck(name, row);
    rows.push(row);
    return row;
  }

  handle(request: RestRequest, caller: Caller): RestReply {
    const { method, params } = request;
    if (EMPTY_TABLES.has(request.table)) {
      if (method !== "GET") throw new Unsupported(`${request.table} 쓰기`);
      return this.reply([], request, 0);
    }
    const table = TABLES[request.table];
    if (!table) throw new Unsupported(`표 ${request.table}`);
    if (table.serverOnly && caller.role !== "service") {
      throw new ApiError(403, "42501", `permission denied for table ${request.table}`);
    }

    const assertColumn = (name: string) => {
      if (!(name in table.columns)) throw new ApiError(400, "42703", `column ${request.table}.${name} does not exist`);
    };
    const allowed = (row: Row) => caller.role === "service" || row[table.owner] === caller.userId;
    const filters = [...params].filter(([name]) => !RESERVED.has(name)).map(([name, value]) =>
      parseCondition(name === "or" || name === "and" ? name + value : `${name}.${value}`, assertColumn));
    const matched = () => this.rows(request.table).filter((row) => allowed(row) && filters.every((test) => test(row)));

    if (method === "GET") {
      const rows = matched();
      const order = params.get("order");
      if (order) rows.sort(compareRows(order, assertColumn));
      const offset = Number(params.get("offset") ?? 0);
      const limit = Number(params.get("limit") ?? rows.length);
      return this.reply(rows.slice(offset, offset + limit), request, rows.length, offset);
    }
    if (method === "DELETE") {
      const rows = matched();
      this.tables.set(request.table, this.rows(request.table).filter((row) => !rows.includes(row)));
      // 0025: 메모를 지우면 공유도 지워진다.
      if (request.table === "notes") {
        const gone = new Set(rows.map((row) => row.id));
        this.tables.set("note_shares", this.rows("note_shares").filter((row) => !gone.has(row.note_id)));
      }
      return this.reply(rows, request);
    }
    if (method === "PATCH") {
      const patch = toRow(request.body);
      Object.keys(patch).forEach(assertColumn);
      const rows = matched();
      for (const row of rows) this.update(request.table, row, patch, caller);
      return this.reply(rows, request);
    }
    if (method === "POST") {
      const inputs = (Array.isArray(request.body) ? request.body : [request.body]).map(toRow);
      const conflict = params.get("on_conflict")?.split(",") ?? [table.key];
      const saved = inputs.flatMap((input) => {
        Object.keys(input).forEach(assertColumn);
        if (table.ownerDefault && caller.role === "user") input = { ...input, [table.owner]: caller.userId };
        if (caller.role === "user" && input[table.owner] !== caller.userId) {
          throw new ApiError(403, "42501", `new row violates row-level security policy for table "${request.table}"`);
        }
        const existing = conflict.every((column) => column in input)
          ? this.rows(request.table).find((row) => conflict.every((column) => row[column] === input[column]))
          : undefined;
        if (!existing || !request.prefer.includes("resolution=")) return [this.insert(request.table, input)];
        if (request.prefer.includes("resolution=ignore-duplicates")) return [];
        if (!allowed(existing)) {
          throw new ApiError(403, "42501", `new row violates row-level security policy for table "${request.table}"`);
        }
        this.update(request.table, existing, input, caller);
        return [existing];
      });
      return this.reply(saved, request);
    }
    throw new Unsupported(`${method} ${request.table}`);
  }

  /** 0025 get_shared_note. 로그인 없이 부른다. */
  sharedNote(token: unknown): Row[] {
    const share = this.rows("note_shares").find((row) => row.token === token);
    return this.rows("notes").filter((row) => row.id === share?.note_id)
      .map(({ title, body, updated_at }) => ({ title, body, updated_at }));
  }

  private update(name: string, row: Row, patch: Row, caller: Caller) {
    const next = { ...row };
    for (const [column, value] of Object.entries(patch)) {
      // 0013: 플랜은 결제 서버만 바꾼다.
      if (name === "profiles" && column.startsWith("plan") && caller.role !== "service") continue;
      if (value === null && TABLES[name].columns[column] === REQUIRED) {
        throw new ApiError(400, "23502", `null value in column "${column}" of relation "${name}"`);
      }
      next[column] = normalize(column, value);
    }
    if (TABLES[name].touch) next.updated_at = now();
    this.assertCheck(name, next);
    Object.assign(row, next);
  }

  private assertCheck(name: string, row: Row) {
    if (TABLES[name].check?.(row) === false) throw new ApiError(400, "23514", `new row for "${name}" violates check constraint`);
  }

  private reply(rows: Row[], { method, params, prefer, single }: RestRequest, total = rows.length, offset = 0): RestReply {
    if (method !== "GET" && !prefer.includes("return=representation")) return { status: method === "POST" ? 201 : 204 };
    const body = rows.map((row) => this.project(row, params.get("select") ?? "*"));
    if (single) {
      if (body.length !== 1) throw new ApiError(406, "PGRST116", "Cannot coerce the result to a single JSON object");
      return { status: 200, body: body[0] };
    }
    const range = rows.length ? `${offset}-${offset + rows.length - 1}` : "*";
    return {
      status: method === "POST" ? 201 : 200,
      body,
      contentRange: `${range}/${prefer.includes("count=exact") ? total : "*"}`,
    };
  }

  /** select 목록대로 열을 고르고, categories(name,color) 같은 연결 행을 붙인다. */
  private project(row: Row, select: string): Row {
    const result: Row = {};
    for (const field of split(select)) {
      if (field === "*") {
        Object.assign(result, row);
        continue;
      }
      const embed = /^(\w+)\((.+)\)$/.exec(field);
      if (!embed) {
        if (!(field in row)) throw new ApiError(400, "42703", `column ${field} does not exist`);
        result[field] = row[field];
        continue;
      }
      const [, target, columns] = embed;
      const foreignKey = FOREIGN_KEYS[target];
      if (!foreignKey || !(foreignKey in row)) throw new Unsupported(`연결 ${field}`);
      const id = row[foreignKey];
      const linked = id === null ? undefined : this.rows(target).find((other) => other.id === id);
      result[target] = linked ? this.project(linked, columns) : null;
    }
    return result;
  }
}

function normalize(column: string, value: Json): Json {
  if (!isTimestamp(column) || value === null) return value;
  const at = new Date(String(value));
  if (Number.isNaN(at.getTime())) throw new ApiError(400, "22007", `invalid input syntax for ${column}`);
  return stamp(at);
}

function toRow(value: unknown): Row {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Unsupported("객체가 아닌 요청 본문");
  return value as Row;
}
