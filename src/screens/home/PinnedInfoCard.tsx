"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { Button, EmptyState, Field, IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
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
    undo: (pin: Pin, onDone?: () => void) => {
      const { id: _id, ...content } = pin;
      return run(async () => {
        restoring.current = pin;
        try {
          await restore(content);
          setRemoved((current) => current.filter((item) => item !== pin));
          onDone?.();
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

export function PinnedInfoCard({ className, onBoard }: PinnedInfoCardProps) {
  const { data: pins, upsert, remove } = usePinnedInfo();
  const { draft, setDraft, saving, error, cancel, run } = usePinDraft();
  const addButton = useRef<HTMLButtonElement>(null);
  const undoLine = useRef<HTMLDivElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const { removed, remember, forget, undo, ...undoing } = usePinUndo(upsert);
  const lastRemoved = removed[removed.length - 1];
  const addPin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = draft?.trim();
    if (value) void run(async () => {
      await upsert({ label: "", value });
      forget(removed);
    }, SAVE_FAILED);
  };

  return (
    <Panel
      onBoard={onBoard}
      className={className}
      heading="자주 쓰는 정보"
      actions={
        <Button ref={addButton} size="sm" variant="ghost" onClick={() => setDraft("")} disabled={draft !== null}>
          <Icon name="plus" size={16} />
          추가
        </Button>
      }
    >
      {draft !== null && (
        <form className={styles.pinForm} onSubmit={addPin}>
          <Field label="자주 쓰는 정보">
            <input ref={addInput} autoFocus readOnly={saving} value={draft} onChange={(event) => setDraft(event.target.value)} />
          </Field>
          <Button type="submit" variant="primary" size="sm" disabled={saving || !draft.trim()}>
            저장
          </Button>
          <Button size="sm" disabled={saving} onClick={cancel}>
            취소
          </Button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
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
                remember(p);
              }}
              onUpdate={(next) => upsert(next)}
              addButton={addButton}
            />
          ))}
        </ul>
      )}
      {/* 삭제는 확인 없이 바로 하고, 대신 여기서 되돌린다. 지웠다는 말이 읽히도록 영역은 늘 둔다. */}
      <div ref={undoLine} role="status" className={lastRemoved ? styles.pinUndo : undefined}>
        {lastRemoved && (
          <>
            <span>{undoing.error || `"${pinLine(lastRemoved)}" 지웠어요`}</span>
            <Button
              size={onBoard ? "sm" : "md"}
              variant="ghost"
              aria-disabled={undoing.saving || undefined}
              onClick={() => void undo(lastRemoved, keepFocus(undoLine.current, () => addInput.current ?? addButton.current))}
            >
              되돌리기
            </Button>
          </>
        )}
      </div>
    </Panel>
  );
}

interface PinRowProps {
  pin: Pin;
  onRemove: () => Promise<unknown>;
  onUpdate: (next: Pin) => Promise<unknown>;
  /** 마지막 정보를 지운 뒤 포커스를 받을 버튼 */
  addButton: RefObject<HTMLButtonElement | null>;
}

function PinRow({ pin, onRemove, onUpdate, addButton }: PinRowProps) {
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
    <li ref={rowRef} className={styles.pin}>
      {editing ? (
        <input
          className={cx(styles.pinInput, styles.pinValue)}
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
          className={cx(styles.pinText, styles.pinValue)}
          onClick={() => setDraft(line)}
          title="눌러서 고치기"
        >
          {line}
        </button>
      )}
      {!editing && (
        <div className={styles.pinActions}>
          <IconButton
            size="sm"
            variant="ghost"
            onClick={copy}
            aria-label={copied ? "복사했어요" : `"${line}" 복사`}
          >
            <Icon name={copied ? "check" : "copy"} size={16} />
          </IconButton>
          <IconButton
            size="sm"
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
      <span className={styles.srOnly} aria-live="polite">
        {copied ? "복사했어요" : ""}
      </span>
    </li>
  );
}
