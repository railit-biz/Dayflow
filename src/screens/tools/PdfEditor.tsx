"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import { fmtSize } from "./image-files";
import { PdfPages } from "./PdfPages";
import { PdfSettings, PdfTotal } from "./PdfSettings";
import { PDF_STATUS_TEXT } from "./pdfText";
import { ActionBar, FileRow, ToolError, ToolPage } from "./ToolPage";
import { useToolShell } from "./toolShell";
import { usePdfEditor } from "./usePdfEditor";
import styles from "./PdfEditor.module.css";

interface Props {
  /** 빈 화면에서 고른 첫 이미지들. 이후 추가·삭제·순서는 편집기 안에서 관리한다 */
  initialFiles: File[];
  /** 전체 삭제 — 빈 화면으로 돌아간다 */
  onClear: () => void;
}

export function PdfEditor({ initialFiles, onClear }: Props) {
  const { compact } = useToolShell();
  const [today] = useState(() => new Date());
  const editor = usePdfEditor(initialFiles, today);
  const { items, status } = editor;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickMore = () => fileInputRef.current?.click();
  const generating = status === "generating";
  const busy = generating || status === "loading";
  const meta = `${items.length}장 · 원본 ${fmtSize(editor.totalBytes)}`;

  const manage = (
    <>
      <Button variant="ghost" disabled={generating} onClick={onClear}>전체 삭제</Button>
      <Button disabled={busy} onClick={pickMore}>
        <Icon name="plus" size={16} />더 추가
      </Button>
    </>
  );
  const generate = (
    <Button variant="primary" size={compact ? "lg" : "md"} onClick={() => void editor.generate()} disabled={status !== "ready"}>
      <Icon name="download" size={16} />
      {busy ? PDF_STATUS_TEXT[status] : "PDF 만들기"}
    </Button>
  );

  return (
    <ToolPage tool="pdf" sub={meta} actions={<>{manage}{generate}</>}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length) void editor.add(files);
          event.currentTarget.value = "";
        }}
      />
      {compact && <FileRow meta={meta} actions={manage} />}
      <ToolError message={editor.error} />
      <div className={compact ? styles.stack : styles.workspace}>
        <PdfPages
          items={items}
          paper={editor.paper}
          orient={editor.orient}
          status={status}
          onMove={editor.move}
          onRemove={editor.remove}
          onAdd={pickMore}
          compact={compact}
        />
        <PdfSettings
          paper={editor.paper}
          onPaper={editor.setPaper}
          orient={editor.orient}
          onOrient={editor.setOrient}
          filename={editor.filename}
          onFilename={editor.setFilename}
          count={items.length}
          status={status}
          compact={compact}
        />
      </div>
      {compact && (
        <ActionBar>
          <PdfTotal count={items.length} status={status} />
          {generate}
        </ActionBar>
      )}
    </ToolPage>
  );
}
