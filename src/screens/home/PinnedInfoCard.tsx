"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { Button, EmptyState, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { usePinnedInfo, type PinnedInfo } from "@/data/pinned-info";
import { saveFailure } from "@/data/source/save-error";
import { DELETE_FAILED, SAVE_FAILED } from "@/hooks/useFormAction";
import { Panel, type PaperProps } from "./BoardPanel";
import { keepFocus, neighborRow } from "./keepFocus";
import styles from "./StickyNotes.module.css";

function usePinDraft() {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const run = async (work: () => Promise<unknown>, failure: string) => {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError("");
    try {
      await work();
      setDraft(null);
    } catch (reason) {
      setError(saveFailure(reason, failure));
    } finally {
      writing.current = false;
      setSaving(false);
    }
  };

  const cancel = () => {
    setDraft(null);
    setError("");
  };
  return { draft, setDraft, saving, error, cancel, run };
}

/** 마지막으로 지운 정보. 되돌리거나 다른 것을 지우거나 새로 추가할 때까지 되돌릴 수 있다. */
function usePinUndo(restore: (pin: Omit<Pin, "id">) => Promise<unknown>) {
  // 맨 뒤가 보이는 것. 되돌리는 중인 정보는 그 사이 다른 것을 지우거나 추가해도 남겨 둔다.
  const [removed, setRemoved] = useState<readonly Pin[]>([]);
  const restoring = useRef<Pin | null>(null);
  const { saving, error, cancel, run } = usePinDraft();
  return {
    removed, saving, error,
    remember: (pin: Pin) => {
      const kept = restoring.current;
      setRemoved((current) => [...current.filter((item) => item === kept), pin]);
      cancel();
    },
    /** 추가를 시작할 때 보이던 것만 비운다. 저장하는 사이 지운 것은 남긴다. */
    forget: (pins: readonly Pin[]) => {
      const kept = restoring.current;
      setRemoved((current) => current.filter((item) => item === kept || !pins.includes(item)));
    },
    /** 지운 id 는 다시 쓰지 않는다. 새 id 는 저장소가 정한다. */
    undo: (pin: Pin) => {
      const { id: _id, ...content } = pin;
      return run(async () => {
        restoring.current = pin;
        try {
          await restore(content);
          setRemoved((current) => current.filter((item) => item !== pin));
        } catch (reason) {
          // 까닭과 되돌리기 버튼이 같은 정보를 가리키게 맨 뒤로 옮긴다.
          setRemoved((current) => [...current.filter((item) => item !== pin), pin]);
          throw reason;
        } finally {
          restoring.current = null;
        }
      }, "되돌리지 못했어요. 잠시 후 다시 시도해 주세요.");
    },
  };
}

export type PinnedInfoCardProps = PaperProps;

type Pin = PinnedInfo;

/** 예전 데이터는 라벨과 내용이 따로 있다. 한 줄로 합쳐 보여 준다. */
function pinLine(pin: Pin): string {
  const label = pin.label?.trim();
  if (!label || label === "새 항목") return pin.value;
  return pin.value ? `${label} / ${pin.value}` : label;
}

/** 자주 쓰는 정보 — PC 홈 보드(onBoard)와 모바일 홈이 함께 쓴다. */
export function PinnedInfoCard(props: PinnedInfoCardProps) {
  const { data, upsert, remove } = usePinnedInfo();
  return <PinnedInfoView {...props} pins={data} upsert={upsert} remove={remove} />;
}

export interface PinnedInfoViewProps extends PaperProps {
  pins: readonly Pin[];
  upsert: (pin: Omit<Pin, "id"> & { id?: Pin["id"] }) => Promise<unknown>;
  remove: (id: Pin["id"]) => Promise<unknown>;
}

export function PinnedInfoView({ className, onBoard, pins, upsert, remove }: PinnedInfoViewProps) {
  const { draft, setDraft, saving, error, cancel, run } = usePinDraft();
  const addButton = useRef<HTMLButtonElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const undo = usePinUndo(upsert);
  const size = onBoard ? "sm" : "md";
  const addPin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = draft?.trim();
    if (value) void run(async () => {
      await upsert({ label: "", value });
      undo.forget(undo.removed);
    }, SAVE_FAILED);
  };

  return (
    <Panel
      onBoard={onBoard}
      className={cx(styles.pins, className)}
      heading="자주 쓰는 정보"
      actions={
        <Button ref={addButton} className={styles.pinAdd} size={size} variant="ghost" disabled={saving}
          onClick={() => (draft === null ? setDraft("") : cancel())}>
          {draft === null ? <><Icon name="plus" size={16} />추가</> : "취소"}
        </Button>
      }
    >
      {pins.length === 0 && draft === null && (
        <EmptyState
          compact
          title="꽂아 둔 정보가 없어요"
          description="계좌번호나 주소처럼 자주 꺼내 쓰는 걸 적어 두세요."
        />
      )}
      {pins.length > 0 && (
        <ul className={styles.pinList}>
          {pins.map((p) => (
            <PinRow
              key={p.id}
              pin={p}
              onRemove={async () => {
                await remove(p.id);
                undo.remember(p);
              }}
              onUpdate={(next) => upsert(next)}
              addButton={addButton}
              size={size}
            />
          ))}
        </ul>
      )}
      {draft !== null && (
        <form className={cx(styles.pin, size === "md" && styles.pinTouch)} onSubmit={addPin}>
          <PinMark />
          <input
            ref={addInput}
            className={styles.pinInput}
            autoFocus
            readOnly={saving}
            value={draft}
            aria-label="자주 쓰는 정보"
            placeholder="예: 배송 주소, 계좌번호"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || event.nativeEvent.isComposing || saving) return;
              cancel();
              addButton.current?.focus({ preventScroll: true });
            }}
          />
          <Button type="submit" size={size} variant="ghost" className={styles.pinSave}
            disabled={saving || !draft.trim()}>저장</Button>
          {error && <div className={styles.pinError}><p role="alert">{error}</p></div>}
        </form>
      )}
      {(pins.length > 0 || draft !== null) && <div className={styles.pinBlank} aria-hidden="true" />}
      <UndoLine pin={undo.removed[undo.removed.length - 1] ?? null} size={size} saving={undo.saving} error={undo.error}
        onUndo={(pin) => {
          void undo.undo(pin);
          // 추가 칸이 열려 있으면 추가 버튼은 꺼져 있다.
          (addInput.current ?? addButton.current)?.focus({ preventScroll: true });
        }} />
    </Panel>
  );
}

interface UndoLineProps {
  pin: Pin | null;
  size: "sm" | "md";
  saving: boolean;
  error: string;
  onUndo: (pin: Pin) => void;
}

/** 삭제는 확인 없이 바로 하고, 대신 여기서 되돌린다. 지웠다는 말이 읽히도록 영역은 늘 둔다. */
export function UndoLine({ pin, size, saving, error, onUndo }: UndoLineProps) {
  return (
    <div role="status" className={pin ? styles.pinUndo : undefined}>
      {pin && <>
        <span>{error || `"${pinLine(pin)}" 지웠어요`}</span>
        <Button size={size} variant="ghost" disabled={saving} onClick={() => onUndo(pin)}>되돌리기</Button>
      </>}
    </div>
  );
}

/** 줄 앞의 핀. 장식이라 읽어 주지 않는다. */
const PinMark = () => <span className={styles.pinMark} aria-hidden="true"><Icon name="pin" size={16} /></span>;

interface PinRowProps {
  pin: Pin;
  /** 누르는 곳의 크기. sm 36(PC) · md 44(모바일) */
  size: "sm" | "md";
  onRemove: () => Promise<unknown>;
  onUpdate: (next: Pin) => Promise<unknown>;
  /** 마지막 정보를 지운 뒤 포커스를 받을 버튼 */
  addButton: RefObject<HTMLButtonElement | null>;
}

function PinRow({ pin, size, onRemove, onUpdate, addButton }: PinRowProps) {
  const { draft, setDraft, saving, error, cancel, run } = usePinDraft();
  const editing = draft !== null;
  const textButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      if (document.activeElement === document.body) textButton.current?.focus({ preventScroll: true });
    }
  }, [editing]);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const line = pinLine(pin);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(line);
    } catch {
      window.prompt("아래 내용을 복사해 주세요", line);
      return;
    }
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1100);
  };

  const rowRef = useRef<HTMLLIElement>(null);
  const removePin = () => {
    const next = neighborRow(rowRef.current);
    const focusNext = keepFocus(rowRef.current, () =>
      next?.isConnected ? next.querySelector("button") : addButton.current);
    void run(async () => {
      await onRemove();
      focusNext?.();
    }, DELETE_FAILED);
  };

  const close = () => {
    const text = draft?.trim();
    if (text == null) return;
    if (text === line.trim()) {
      cancel();
    } else if (!text) {
      removePin();
    } else {
      void run(() => onUpdate({ ...pin, label: "", value: text }), SAVE_FAILED);
    }
  };

  const onEditKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      restoreFocus.current = true;
      close();
    } else if (e.key === "Escape" && !saving) {
      restoreFocus.current = true;
      cancel();
    }
  };

  return (
    <li ref={rowRef} className={cx(styles.pin, size === "md" && styles.pinTouch)}>
      <PinMark />
      {editing ? (
        <input
          className={styles.pinInput}
          value={draft}
          readOnly={saving}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={close}
          onKeyDown={onEditKey}
          placeholder="예: 배송 주소"
          aria-label="자주 쓰는 정보"
          autoFocus
        />
      ) : (
        <button
          type="button"
          ref={textButton}
          className={styles.pinText}
          onClick={() => setDraft(line)}
        >
          {line}
        </button>
      )}
      {!editing && (
        <div className={styles.pinActions}>
          <IconButton
            size={size}
            variant="ghost"
            onClick={copy}
            aria-label={copied ? "복사했어요" : `"${line}" 복사`}
          >
            <Icon name={copied ? "check" : "copy"} size={16} />
          </IconButton>
          <IconButton
            size={size}
            variant="ghost"
            className={styles.pinDel}
            aria-disabled={saving || undefined}
            onClick={removePin}
            aria-label={`"${line}" 삭제`}
          >
            <Icon name="trash" size={16} />
          </IconButton>
        </div>
      )}
      {error && (
        <div className={styles.pinError}>
          <p role="alert">{error}</p>
          {editing && <Button size="sm" disabled={saving} onClick={close}>다시 저장</Button>}
        </div>
      )}
      <span className={accessibility.visuallyHidden} aria-live="polite">
        {copied ? "복사했어요" : ""}
      </span>
    </li>
  );
}
