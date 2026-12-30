import { HomeWidgets } from "@/screens/home/HomeWidgets";
import { BillingReminders } from "@/components/BillingReminders";
import { monthProgress } from "@/lib/month-progress";
import { useToday } from "@/hooks/useToday";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useTransactions, recent as selectRecent } from "@/data/transactions";
import { useEvents } from "@/data/events";
import { toLocalYmd } from "@/lib/date";
import { DailyLogCard } from "@/screens/home/DailyLogCard";
import { PinnedInfoCard } from "@/screens/home/PinnedInfoCard";
import { useSubscriptions } from "@/data/subscriptions";
import { upcomingItems, type UpcomingItem } from "@/screens/home/upcomingItems";
import { useChecklist } from "@/data/checklist";
import { useStickyNotes } from "@/data/sticky-notes";
import { Icon } from "@/components/Icon";
import {
  Amount,
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  formatAmount,
} from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { SwipeRow } from "@/screens/mobile/shared/SwipeRow";
import { showSaveError, showToast } from "@/screens/mobile/shared/Toast";
import { txnName } from "@/screens/mobile/shared/txnName";
import { paydayBadge, type MonthBudget } from "@/screens/mobile/shared/budget";
import type {
  CalendarEvent,
  ChecklistTask,
  Subscription,
  Txn,
  TxnType,
} from "@/types";
import { useTaskTarget, type TaskTarget } from "./home/useTaskTarget";
import styles from "./Home.module.css";

const DAY_MS = 86_400_000;

/** "오늘" / "어제" / "내일" / "12.11" */
function relDayLabel(dateKey: string, today: Date): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const diff = Math.round(
    (new Date(y, m - 1, d).getTime() - today.getTime()) / DAY_MS,
  );
  if (diff === 0) return "오늘";
  if (diff === -1) return "어제";
  if (diff === 1) return "내일";
  return `${m}.${d}`;
}

export interface MobileHomeProps {
  budget: MonthBudget;
  onNavigate: (route: "ledger" | "calendar" | "memo") => void;
  onOpenTxn: (txn: Txn) => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onOpenSub: (sub: Subscription) => void;
  onAddTxn: (type: TxnType) => void;
  /** 검색에서 고른 할 일. 그 자리까지 스크롤한 뒤 onTaskTargetTaken 으로 비운다. */
  taskTarget: TaskTarget | null;
  onTaskTargetTaken: () => void;
}

export const MobileHome = ({
  budget,
  onNavigate,
  onOpenTxn,
  onOpenEvent,
  onOpenSub,
  onAddTxn,
  taskTarget,
  onTaskTargetTaken,
}: MobileHomeProps) => {
  const today = useToday();

  // ── 다가오는 일: PC 홈과 같은 계산(일정 + 구독 결제 + 다음 월급일) ──
  const { data: events } = useEvents();
  const { all: subs } = useSubscriptions();
  const upcoming = useMemo(
    () =>
      upcomingItems({
        events,
        subs,
        nextPayday: budget.paydayKnown ? budget.nextPayday : null,
        payAmount: budget.lastPayAmount,
        today,
      }),
    [events, subs, budget.paydayKnown, budget.nextPayday, budget.lastPayAmount, today],
  );

  // ── 최근 거래 ──
  const { all: txnsAll, remove: removeTxn } = useTransactions();
  const recentTxns = useMemo(() => selectRecent(txnsAll, 3), [txnsAll]);
  const txnMeta = (t: Txn) =>
    [relDayLabel(t.date, today), t.cat].filter(Boolean).join(" · ");
  const deleteTxn = (t: Txn) =>
    removeTxn(t.id).then(() => showToast("거래를 삭제했어요"));

  // ── 스티커 ──
  const { data: stickies } = useStickyNotes();
  const firstSticky = stickies[0];

  // ── 오늘 할 일 (PC 홈 Checklist 와 같은 저장 모양) ──
  const { data: todos, upsert: upsertTodo, remove: removeTodo } = useChecklist();
  const foundTodoId = useTaskTarget(taskTarget, onTaskTargetTaken);
  const [newTodo, setNewTodo] = useState("");
  const [addingTodo, setAddingTodo] = useState(false);
  const todoPending = useRef(false);
  const { pending, completed } = useMemo(
    () => ({
      pending: todos.filter((t) => !t.done),
      // 먼저 끝낸 것이 위, 최근에 끝낸 것이 아래.
      completed: todos
        .filter((t) => t.done)
        .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? "")),
    }),
    [todos],
  );
  const addTodo = async () => {
    const text = newTodo.trim();
    if (!text || todoPending.current) return;
    todoPending.current = true;
    setAddingTodo(true);
    try {
      await upsertTodo({ text, done: false });
      setNewTodo((current) => current === newTodo ? "" : current);
    } catch (reason) {
      showSaveError(reason);
    } finally {
      todoPending.current = false;
      setAddingTodo(false);
    }
  };
  const toggleTodo = (t: ChecklistTask) => {
    const done = !t.done;
    upsertTodo({
      ...t,
      done,
      completedAt: done ? new Date().toISOString() : undefined,
    }).catch(showSaveError);
  };
  const barPct = Math.min(100, Math.max(0, budget.usedPct));
  // 쓴 돈이 이번 달 합계라 눈금도 급여 주기가 아니라 이번 달을 기준으로 둔다.
  const monthPct = monthProgress(today);
  const over = budget.usedPct >= 100;
  const hasBudget = budget.tone !== "empty" && budget.tone !== "noIncome";

  return (
    <div className={styles.stack}>
      <BillingReminders />
      <HomeWidgets mobile cards={{
        budget: <Card as="section" padding="sm" aria-labelledby="m-budget-h">
          <div className={styles.budgetHead}>
            <h2 id="m-budget-h" className={styles.budgetLabel}>
              {hasBudget ? "남은 예산" : "이번 달 지출"}
            </h2>
            {budget.tone !== "empty" && <Badge tone="highlight">{paydayBadge(budget)}</Badge>}
          </div>
          {budget.tone === "empty" ? (
            <EmptyState
              compact
              title="이번 달 기록이 아직 없어요"
              description="＋ 버튼으로 '점심 9500'처럼 한 줄로 적어 보세요."
              action={
                <Button variant="primary" size="md" onClick={() => onAddTxn("out")}>
                  기록하기
                </Button>
              }
            />
          ) : hasBudget ? (
            <>
              <p className={styles.budgetValue}>
                <span className={styles.marker}>
                <Amount value={budget.remaining} size="2xl" className={styles.budgetAmount} />
                </span>
              </p>
              <div
                className={styles.meter}
                role="img"
                aria-label={`예산의 ${budget.usedPct}% 사용, 이번 달은 ${monthPct}% 지났어요`}
              >
                <div
                  className={`${styles.meterFill} ${over ? styles.meterOver : ""}`}
                  style={{ width: `${barPct}%` }}
                />
                <div
                  className={styles.meterToday}
                  style={{ left: `${monthPct}%` }}
                />
              </div>
              <div className={styles.budgetFoot}>
                <span>
                  쓴 돈 {formatAmount(budget.expense)} · {budget.usedPct}%
                </span>
                <span>
                  {budget.remaining > 0
                    ? `오늘의 예산 ${formatAmount(budget.perDay)}`
                    : budget.remaining === 0 ? "예산을 다 썼어요" : `${formatAmount(Math.abs(budget.remaining))} 넘었어요`}
                </span>
              </div>
              {budget.remaining > 0 && budget.reserved > 0 && (
                <div className={styles.budgetFoot}>예정 구독료 {formatAmount(budget.reserved)} 제외</div>
              )}
            </>
          ) : (
            <>
              <p className={styles.budgetValue}>
                <Amount value={budget.expense} size="2xl" className={styles.budgetAmount} />
              </p>
              <div className={styles.noIncome}>
                <p className={styles.empty}>
                  이번 달 월급을 기록하면 남은 예산을 계산해 드려요.
                </p>
                <Button size="md" onClick={() => onAddTxn("in")}>
                  수입 기록하기
                </Button>
              </div>
            </>
          )}
        </Card>,
        upcoming: <Card
          as="section"
          padding="sm"
          heading="다가오는 일"
          actions={
            <button
              type="button"
              className={styles.more}
              onClick={() => onNavigate("calendar")}
            >
              캘린더
            </button>
          }
        >
          {upcoming.length === 0 ? (
            <p className={styles.empty}>앞으로 2주 동안 예정된 일이 없어요</p>
          ) : (
            <ul className={styles.list}>
              {upcoming.map((it) => (
                <li key={it.key}>
                  <UpcomingRow
                    item={it}
                    when={relDayLabel(toLocalYmd(it.date), today)}
                    onOpenEvent={onOpenEvent}
                    onOpenSub={onOpenSub}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>,
        recent: <Card
          as="section"
          padding="sm"
          heading="최근 거래"
          actions={
            <button
              type="button"
              className={styles.more}
              onClick={() => onNavigate("ledger")}
            >
              전체
            </button>
          }
        >
          {recentTxns.length === 0 ? (
            <p className={styles.empty}>아직 기록한 거래가 없어요</p>
          ) : (
            <div className={styles.list}>
              {recentTxns.map((t) => (
                <SwipeRow
                  key={t.id}
                  name={txnName(t)}
                  actions={[
                    {
                      label: "수정",
                      color: "edit",
                      icon: "edit",
                      onClick: () => onOpenTxn(t),
                    },
                    {
                      label: "삭제",
                      color: "delete",
                      icon: "trash",
                      confirm: `이 거래를 삭제할까요?\n${txnName(t)}`,
                      onClick: () => deleteTxn(t),
                    },
                  ]}
                >
                  <button
                    type="button"
                    className={styles.row}
                    onClick={() => onOpenTxn(t)}
                  >
                    <span className={styles.rowMain}>
                      <span className={styles.rowTitle}>{t.label || t.cat}</span>
                      <span className={styles.rowMeta}>{txnMeta(t)}</span>
                    </span>
                    <Amount
                      value={t.amount}
                      type={t.type === "in" ? "in" : "out"}
                      className={styles.rowAmount}
                    />
                  </button>
                </SwipeRow>
              ))}
            </div>
          )}
        </Card>,
        sticky: firstSticky && (
          <button
            type="button"
            className={`${styles.sticky} ${styles[firstSticky.color] ?? ""}`}
            onClick={() => onNavigate("memo")}
            aria-label={`스티커 메모 ${stickies.length}장 · 메모 탭에서 전체 보기`}
          >
            <span className={styles.stickyText}>
              {firstSticky.title || firstSticky.text.split("\n")[0]}
            </span>
            <span className={styles.stickyMore}>
              전체 {stickies.length}
              <Icon name="chevronRight" size={14} />
            </span>
          </button>
        ),
        tasks: <Card
          as="section"
          padding="sm"
          heading="오늘 할 일"
          actions={
            <span className={styles.count}>
              {completed.length} / {todos.length}
            </span>
          }
        >
          <div className={styles.list}>
            {[...pending, ...completed].map((t) => (
              <SwipeRow
                key={t.id}
                name={t.text}
                actions={[
                  {
                    label: "삭제",
                    color: "delete",
                    icon: "trash",
                    confirm: `이 할 일을 삭제할까요?\n${t.text}`,
                    onClick: () => removeTodo(t.id),
                  },
                ]}
              >
                <button
                  type="button"
                  id={`m-todo-${t.id}`}
                  className={cx(styles.todo, t.id === foundTodoId && styles.todoFound)}
                  aria-pressed={t.done}
                  onClick={() => toggleTodo(t)}
                >
                  <span
                    className={`${styles.check} ${t.done ? styles.checkOn : ""}`}
                    aria-hidden="true"
                  >
                    {t.done && <Icon name="check" size={14} />}
                  </span>
                  <span
                    className={`${styles.todoText} ${t.done ? styles.todoDone : ""}`}
                  >
                    {t.text}
                  </span>
                  {t.time && <span className={styles.todoTag}>{t.time}</span>}
                </button>
              </SwipeRow>
            ))}
            <form
              className={styles.todoAdd}
              onSubmit={(e) => {
                e.preventDefault();
                void addTodo();
              }}
            >
              <label htmlFor="m-todo-new" className={styles.srOnly}>
                새 할 일
              </label>
              <input
                id="m-todo-new"
                className={styles.todoInput}
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                placeholder="할 일 추가하기"
                enterKeyHint="done"
              />
              <IconButton
                aria-label="할 일 추가"
                type="submit"
                variant="ghost"
                disabled={addingTodo || !newTodo.trim()}
              >
                <Icon name="plus" />
              </IconButton>
            </form>
          </div>
        </Card>,
        log: <DailyLogCard />,
        pinned: <PinnedInfoCard />,
      }} />
    </div>
  );
};

interface UpcomingRowProps extends Pick<MobileHomeProps, "onOpenEvent" | "onOpenSub"> {
  item: UpcomingItem;
  /** "오늘" / "내일" / "12.11" */
  when: string;
}

/** 일정과 구독은 눌러서 열고, 월급일은 열 화면이 없어 보여 주기만 한다. */
function UpcomingRow({ item, when, onOpenEvent, onOpenSub }: UpcomingRowProps) {
  const content = (title: string, meta: string, amount?: ReactNode) => (
    <>
      <span className={styles.when}>{when}</span>
      <span className={styles.rowMain}>
        <span className={styles.rowTitle}>{title}</span>
        <span className={styles.rowMeta}>{meta}</span>
      </span>
      {amount}
    </>
  );
  if (item.kind === "event") {
    const { event } = item;
    return (
      <button type="button" className={styles.row} onClick={() => onOpenEvent(event)}>
        {content(event.title, event.allDay || !event.startTime ? "종일" : event.startTime)}
      </button>
    );
  }
  if (item.kind === "sub") {
    const { sub } = item;
    return (
      <button type="button" className={styles.row} onClick={() => onOpenSub(sub)}>
        {content(sub.name, "구독 결제", <Amount value={sub.price} className={styles.rowAmount} />)}
      </button>
    );
  }
  return (
    <div className={cx(styles.row, styles.rowStatic)}>
      {content("월급 (예상)", "입금",
        item.amount > 0 && <Amount value={item.amount} type="in" className={styles.rowAmount} />)}
    </div>
  );
}
