import { useCallback, useEffect, useRef, useState } from "react";
import { downloadBlob } from "@/lib/download";
import { buildPdf, type PaperId, type PdfItem } from "./pdf";
import { defaultPdfName, failedMessage, moveItem, pdfFileName, type Orientation, type PdfStatus } from "./pdfText";

/** 파일 하나를 미리보기 URL + 원본 크기로. 이미지로 읽지 못하면 reject */
function loadItem(file: File): Promise<PdfItem> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () =>
      resolve({
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url,
        w: img.naturalWidth,
        h: img.naturalHeight,
      });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(file.name));
    };
    img.src = url;
  });
}

/** 읽은 것과 읽지 못한 파일 이름을 나눠 돌려준다 (하나가 깨져도 나머지는 쓴다) */
async function loadItems(files: File[]): Promise<{ items: PdfItem[]; failed: string[] }> {
  const results = await Promise.allSettled(files.map(loadItem));
  const items: PdfItem[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") items.push(r.value);
    else failed.push(files[i].name);
  });
  return { items, failed };
}

/** 여러 이미지를 PDF 로 묶는 상태와 저장. today 는 처음 파일명에만 쓴다. */
export function usePdfEditor(initialFiles: File[], today: Date) {
  const [items, setItems] = useState<readonly PdfItem[]>([]);
  const [paper, setPaper] = useState<PaperId>("a4");
  const [orient, setOrient] = useState<Orientation>("portrait");
  const [filename, setFilename] = useState(() => defaultPdfName(today));
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // 만든 미리보기 URL — 지우거나 화면을 떠날 때 정리한다
  const urlsRef = useRef(new Set<string>());

  // 초기 선택과 추가 선택을 직렬화하고, 화면을 떠난 뒤 완료된 URL도 해제한다.
  const pending = useRef<AbortController | null>(null);
  const add = useCallback(async (files: File[]) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    const { items: loaded, failed } = await loadItems(files);
    if (controller.signal.aborted) {
      loaded.forEach((it) => URL.revokeObjectURL(it.url));
      return;
    }
    pending.current = null;
    loaded.forEach((it) => urlsRef.current.add(it.url));
    setItems((prev) => [...prev, ...loaded]);
    setError(failedMessage(failed));
    setLoading(false);
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    void add(initialFiles);
    return () => {
      pending.current?.abort();
      pending.current = null;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, [initialFiles, add]);

  const remove = (item: PdfItem) => {
    URL.revokeObjectURL(item.url);
    urlsRef.current.delete(item.url);
    setItems((prev) => prev.filter((entry) => entry.id !== item.id));
  };

  const move = (from: number, to: number) => {
    if (!generating) setItems(moveItem(items, from, to));
  };

  const generate = async () => {
    if (loading || generating || items.length === 0) return;
    setGenerating(true);
    setError(null);
    try {
      downloadBlob(await buildPdf([...items], paper, orient), pdfFileName(filename));
    } catch (e) {
      console.error("[PdfEditor] generate failed", e);
      setError("PDF 를 만들지 못했어요. 깨진 이미지가 없는지 확인하고 다시 해 보세요.");
    } finally {
      setGenerating(false);
    }
  };

  const status: PdfStatus = loading ? "loading" : generating ? "generating" : items.length === 0 ? "empty" : "ready";
  return {
    items, paper, setPaper, orient, setOrient, filename, setFilename, error, status,
    totalBytes: items.reduce((sum, it) => sum + it.file.size, 0),
    add, remove, move, generate,
  };
}
