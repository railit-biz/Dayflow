import { useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Card, IconButton } from "@/components/ui";
import { fmtSize } from "./image-files";
import { pageSizeFor, type PaperId, type PdfItem } from "./pdf";
import { paperBadge, type Orientation, type PdfStatus } from "./pdfText";
import common from "./ImageTools.module.css";
import styles from "./PdfEditor.module.css";

export interface PdfPagesProps {
  items: readonly PdfItem[];
  paper: PaperId;
  orient: Orientation;
  status: PdfStatus;
  onMove: (from: number, to: number) => void;
  onRemove: (item: PdfItem) => void;
  onAdd: () => void;
  compact: boolean;
}

/** 실제 PDF 쪽 그대로의 미리보기이자 순서를 바꾸는 목록 */
export function PdfPages({ items, paper, orient, status, onMove, onRemove, onAdd, compact }: PdfPagesProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const generating = status === "generating";
  const busy = generating || status === "loading";
  const buttonSize = compact ? "md" : "sm";

  // 옮기거나 빼면 누른 버튼이 사라지거나 비활성이 된다. 포커스를 그 쪽(뺐으면 그 자리의 쪽)에 남긴다.
  const focusNext = useRef<{ index: number; button: "prev" | "next" | "remove" } | null>(null);
  useLayoutEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (!target) return;
    const buttons = [...(listRef.current?.children[target.index]?.querySelectorAll("button") ?? [])];
    const wanted = target.button === "remove" ? buttons.at(-1) : buttons[target.button === "prev" ? 0 : 1];
    (wanted?.disabled ? buttons.find((button) => !button.disabled) : wanted)?.focus();
  }, [items]);

  const step = (index: number, to: number) => {
    focusNext.current = { index: to, button: to < index ? "prev" : "next" };
    onMove(index, to);
  };

  return (
    <Card as="section" aria-labelledby="pdf-pages-title" padding={compact ? "sm" : "md"} className={compact ? styles.compact : undefined}>
      <div className={styles.head}>
        <h2 id="pdf-pages-title">미리보기</h2>
        <Badge>{paperBadge(paper, orient)}</Badge>
        <span className={styles.guide}>
          <span className={common.mouseOnly}>드래그로 순서 변경</span>
          <span className={common.touchOnly}>화살표로 순서 변경</span> · × 로 제거
        </span>
      </div>
      <ol className={styles.pages} ref={listRef}>
        {items.map((item, index) => {
          const [w, h] = pageSizeFor(paper, orient, item);
          return (
            <li
              key={item.id}
              className={styles.page}
              data-dragging={dragged === index || undefined}
              draggable={!generating}
              onDragStart={() => setDragged(index)}
              onDragEnd={() => setDragged(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                setDragged(null);
                if (dragged !== null) onMove(dragged, index);
              }}
            >
              <div className={styles.desk}>
                <img
                  src={item.url}
                  alt={`${item.file.name} 쪽 미리보기`}
                  className={styles.sheet}
                  style={{ aspectRatio: `${w} / ${h}`, maxWidth: `calc(320px * ${w / h})` }}
                />
              </div>
              <div className={styles.name}>
                <b>{index + 1}</b>
                <span title={item.file.name}>{item.file.name}</span>
              </div>
              <small className={styles.meta}>
                {fmtSize(item.file.size)} · {item.w}×{item.h}
              </small>
              <div className={styles.controls}>
                {items.length > 1 && (
                  <>
                    <IconButton size={buttonSize} disabled={generating || index === 0} aria-label={`${index + 1}페이지 앞으로`} onClick={() => step(index, index - 1)}>
                      <Icon name="chevronLeft" size={16} />
                    </IconButton>
                    <IconButton size={buttonSize} disabled={generating || index === items.length - 1} aria-label={`${index + 1}페이지 뒤로`} onClick={() => step(index, index + 1)}>
                      <Icon name="chevronRight" size={16} />
                    </IconButton>
                  </>
                )}
                <IconButton
                  size={buttonSize}
                  variant="ghost"
                  className={styles.remove}
                  disabled={generating}
                  aria-label={`${item.file.name} 빼기`}
                  title="빼기"
                  onClick={() => {
                    focusNext.current = { index, button: "remove" };
                    onRemove(item);
                  }}
                >
                  <Icon name="x" size={16} />
                </IconButton>
              </div>
            </li>
          );
        })}
        <li>
          <button type="button" className={styles.add} disabled={busy} onClick={onAdd}>
            <Icon name="plus" size={20} />
            이미지 추가
          </button>
        </li>
      </ol>
    </Card>
  );
}
