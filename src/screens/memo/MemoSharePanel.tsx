import { useId } from "react";
import { Button, Switch } from "@/components/ui";
import type { MemoShare } from "./useMemoShare";
import styles from "./MemoEditor.module.css";

/** 공유 창 내용. 켜고 끄기와 주소 복사. */
export function MemoSharePanel({ available, url, busy, error, copied, load, toggle, copy }: MemoShare) {
  const id = useId();
  if (!available) return <p className={styles.shareText}>데모에서는 메모를 공유할 수 없어요. 로그인하면 쓸 수 있어요.</p>;
  if (url === undefined) {
    return error ? (
      <>
        <p className={styles.shareError} role="alert">{error}</p>
        <Button size="sm" disabled={busy} onClick={() => void load()}>다시 확인</Button>
      </>
    ) : <p className={styles.shareText} role="status">공유 상태를 확인하고 있어요…</p>;
  }
  const on = url !== null;
  return (
    <>
      <div className={styles.shareRow}>
        <label htmlFor={id}>링크로 공유</label>
        <Switch id={id} checked={on} disabled={busy} onChange={(next) => void toggle(next)} />
      </div>
      <p className={styles.shareText}>
        {on
          ? "링크를 아는 사람은 누구나 볼 수 있어요. 수정은 못 해요. 공유를 끄면 이 링크는 다시 열리지 않아요."
          : "켜면 로그인하지 않은 사람도 링크로 볼 수 있어요. 수정은 못 해요."}
      </p>
      {on && (
        <div className={styles.shareLink}>
          <input readOnly value={url} aria-label="공유 링크" onFocus={(event) => event.currentTarget.select()} />
          <Button size="sm" onClick={() => void copy()}>{copied ? "복사했어요" : "복사"}</Button>
        </div>
      )}
      {error && <p className={styles.shareError} role="alert">{error}</p>}
    </>
  );
}
