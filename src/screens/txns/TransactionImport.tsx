"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icon";
import { Modal } from "@/components/Modal";
import { IconButton } from "@/components/ui";
import { useToday } from "@/hooks/useToday";
import { useTransactionImport } from "@/hooks/useTransactionImport";
import { ImportPaste, ImportPasteActions } from "./ImportPaste";
import { ImportPreview } from "./ImportPreview";
import { ImportPreviewActions, type Leave } from "./ImportPreviewActions";
import { ImportResult, ImportResultActions } from "./ImportResult";
import styles from "./TransactionImport.module.css";

interface Props {
  onClose: () => void;
  onImported: (month: string) => void;
}

export function TransactionImport({ onClose, onImported }: Props) {
  const flow = useTransactionImport();
  const { saved, review, busy, error } = flow;
  const year = useToday().getFullYear();
  const [confirmUndo, setConfirmUndo] = useState(false);
  // 미리보기에서 고친 내용이 있으면 닫거나 다시 붙여넣기 전에 한 번 묻는다.
  const [leaving, setLeaving] = useState<Leave | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const step = saved ? "result" : review ? "preview" : "paste";
  const title = { paste: "은행 거래 가져오기", preview: "거래 미리보기", result: "가져오기 결과" }[step];
  const subtitle = review ? `거래 ${review.rows.length}건을 읽었어요.` : "출금·입금 두 열 또는 부호가 있는 거래금액 한 열을 지원해요.";

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  function finish() {
    if (saved?.length) {
      const newest = saved.reduce((a, b) => a.date > b.date ? a : b);
      onImported(newest.date.slice(0, 7));
    }
    onClose();
  }

  function go(action: Leave | null) {
    if (action === "back") flow.back();
    else finish();
  }

  function leave(action: Leave) {
    if (busy) return;
    // 확인 문구가 떠 있을 때 Esc 나 닫기를 다시 누르면 확인만 거둔다.
    if (leaving) return setLeaving(null);
    if (review && flow.dirty) return setLeaving(action);
    go(action);
  }

  function showInvalid() {
    const target = body.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    target?.scrollIntoView({ block: "center" });
    target?.focus({ preventScroll: true });
  }

  function read(files: FileList | null) {
    if (!files?.length || busy) return;
    if (files.length > 1) return flow.setError("한 번에 파일 하나만 선택해 주세요.");
    void flow.analyze(files[0]);
  }

  return createPortal(
    <Modal label="거래 가져오기" className={`${styles.panel} ${styles[step]}`} overlayClassName={styles.overlay} onClose={() => leave("close")}>
      <div className="modal-head">
        <div>
          <h3 ref={heading} tabIndex={-1} aria-live="polite">{title}</h3>
          {!saved && <small>{subtitle}</small>}
        </div>
        <IconButton variant="ghost" className="modal-close" aria-label="가져오기 닫기" onClick={() => leave("close")} disabled={busy}>
          <Icon name="close" size={18} />
        </IconButton>
      </div>

      <div className={styles.body} key={step} ref={body}>
        {saved ? (
          <ImportResult count={saved.length} confirmUndo={confirmUndo} />
        ) : review ? (
          <ImportPreview review={review} changeRows={flow.changeRows} busy={busy} year={year} learned={flow.learned} onRemember={flow.remember} />
        ) : (
          <ImportPaste text={flow.text} busy={busy} onText={(text) => { flow.setText(text); flow.setError(""); }} onFiles={read} />
        )}
      </div>

      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={`modal-foot ${styles.footer}`}>
        {saved ? (
          <ImportResultActions count={saved.length} confirmUndo={confirmUndo} busy={busy}
            onConfirmUndo={setConfirmUndo} onUndo={() => void flow.undo()} onFinish={finish} />
        ) : review ? (
          <ImportPreviewActions summary={flow.summary} busy={busy} leaving={leaving}
            onStay={() => setLeaving(null)} onLeave={() => { setLeaving(null); go(leaving); }}
            onBack={() => leave("back")} onSave={() => void flow.save()} onShowInvalid={showInvalid} />
        ) : (
          <ImportPasteActions busy={busy} empty={!flow.text.trim()} onCancel={() => leave("close")} onAnalyze={() => void flow.analyze()} />
        )}
      </div>
    </Modal>, document.body,
  );
}
