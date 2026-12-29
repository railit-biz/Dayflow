"use client";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Button, EmptyState } from "@/components/ui";
import { ToolDropzone } from "./ToolDropzone";
import { ToolError, ToolPage } from "./ToolPage";

// ============================================================
// IMAGE TOOLS — Crop & PDF 진입점 (드롭존 → Editor)
// 실작동: react-easy-crop (Crop), pdf-lib (PDF). 100% client-side.
// 편집기와 두 라이브러리는 이미지를 고른 뒤에 내려받는다.
// ============================================================

const CropEditor = lazy(() => import("./CropEditor").then((m) => ({ default: m.CropEditor })));
const PdfEditor = lazy(() => import("./PdfEditor").then((m) => ({ default: m.PdfEditor })));

function ImageToolPage({ pdf }: { pdf: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [invalid, setInvalid] = useState(false);
  const pick = useCallback((selection: FileList) => {
    if (!selection.length) return;
    const images = Array.from(selection).filter((file) => file.type.startsWith("image/"));
    setInvalid(!images.length);
    if (images.length) setFiles(pdf ? images : images.slice(0, 1));
  }, [pdf]);

  useEffect(() => {
    if (files.length) return;
    const onPaste = (event: ClipboardEvent) => {
      if (event.clipboardData) pick(event.clipboardData.files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [files, pick]);

  const tool = pdf ? "pdf" : "crop";
  const clear = () => setFiles([]);
  if (files.length) {
    return (
      <Suspense fallback={
        <ToolPage tool={tool}>
          <EmptyState
            role="status"
            title="편집기를 불러오고 있어요"
            action={<Button onClick={clear}>선택 취소</Button>}
          />
        </ToolPage>
      }>
        {pdf
          ? <PdfEditor initialFiles={files} onClear={clear} />
          : <CropEditor file={files[0]} onClear={clear} />}
      </Suspense>
    );
  }

  const support = `JPG · PNG · WebP · GIF 지원 · ${pdf ? "여러 장 한꺼번에" : "한 번에 한 장씩"}`;
  return (
    <ToolPage tool={tool} sub={support} subOnCompact>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={pdf}
        hidden
        onChange={({ currentTarget }) => {
          if (currentTarget.files) pick(currentTarget.files);
          currentTarget.value = "";
        }}
      />
      <ToolError message={invalid ? "이미지 파일을 선택해 주세요." : null} />
      <ToolDropzone tool={tool} onPick={() => inputRef.current?.click()} onFiles={pick} />
    </ToolPage>
  );
}

export function CropCanvasPage() {
  return <ImageToolPage pdf={false} />;
}

export function PdfCanvasPage() {
  return <ImageToolPage pdf />;
}
