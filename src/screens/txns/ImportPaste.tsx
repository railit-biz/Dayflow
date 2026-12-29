import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Field } from "@/components/ui";
import { TRANSACTION_IMPORT_LIMIT } from "@/data/source/types";
import styles from "./TransactionImport.module.css";

interface ImportPasteProps {
  text: string;
  busy: boolean;
  onText: (text: string) => void;
  onFiles: (files: FileList | null) => void;
}

/** 1단계 본문: 붙여넣기 또는 파일 선택 */
export function ImportPaste({ text, busy, onText, onFiles }: ImportPasteProps) {
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <>
      <Field label="거래내역 붙여넣기" hint="열 제목을 포함해 복사해 주세요. 세로줄(|), 탭, 쉼표로 구분된 표를 읽어요.">
        <textarea
          className={styles.text}
          rows={5}
          spellCheck={false}
          autoComplete="off"
          disabled={busy}
          placeholder={"거래일시 | 적요 | 기재내용 | 찾으신금액 | 맡기신금액\n2026.12.16 08:30 | 카드 | 아침 커피 | 4,500 | 0"}
          value={text}
          onChange={(e) => onText(e.target.value)}
        />
      </Field>
      <input
        ref={fileInput}
        type="file"
        hidden
        aria-label="은행 거래 파일"
        accept=".txt,.csv,.tsv"
        onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }}
      />
      <button
        type="button"
        className={styles.drop}
        data-active={dragging}
        disabled={busy}
        onClick={() => fileInput.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); onFiles(event.dataTransfer.files); }}
      >
        <Icon name="upload" size={22} />
        <strong>파일 선택 또는 여기에 놓기</strong>
        <span>TXT · CSV · TSV · 최대 1MB · {TRANSACTION_IMPORT_LIMIT}건</span>
      </button>
      <p className={styles.hint}>원본은 이 기기에서만 읽어요. 잔액과 취급기관은 저장하지 않아요.</p>
    </>
  );
}

export function ImportPasteActions({ busy, empty, onCancel, onAnalyze }: {
  busy: boolean; empty: boolean; onCancel: () => void; onAnalyze: () => void;
}) {
  return (
    <>
      <Button variant="ghost" disabled={busy} onClick={onCancel}>취소</Button>
      <Button variant="primary" disabled={busy || empty} onClick={onAnalyze}>{busy ? "읽는 중…" : "거래 분석하기"}</Button>
    </>
  );
}
