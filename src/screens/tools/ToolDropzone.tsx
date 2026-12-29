import { useState } from "react";
import { Button, Card } from "@/components/ui";
import styles from "./ImageTools.module.css";

const TIPS = {
  crop: ["드래그로 자를 영역을 선택해요", "원하는 비율을 골라 정렬해요", "원하는 포맷·크기로 내보내요"],
  pdf: ["여러 이미지를 한꺼번에 골라요", "페이지 순서를 바꿀 수 있어요", "용지 크기를 선택한 후 내보내요"],
} as const;

const FORMATS = ["JPG", "PNG", "WebP", "GIF"];

/** 그림 견본. 고른 이미지가 아니라 꾸밈이다. */
function SamplePhoto({ portrait, turn }: { portrait: boolean; turn: number }) {
  const [w, h] = portrait ? [120, 160] : [160, 120];
  return (
    <svg className={styles.sample} width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" style={{ transform: `rotate(${turn}deg)` }}>
      <rect width={w} height={h} fill="var(--blue)" />
      <circle cx={w * 0.7} cy={h * 0.28} r={11} fill="var(--highlight)" />
      <g transform={`scale(${w / 100} ${h / 100})`}>
        <path d="M0 70L22 46L40 62L62 38L82 60L100 48V100H0z" fill="var(--cat-body)" />
        <path d="M0 82C24 64 46 76 64 80S88 76 100 68V100H0z" fill="var(--cat-money)" />
      </g>
    </svg>
  );
}

export interface ToolDropzoneProps {
  tool: keyof typeof TIPS;
  /** 파일 고르기 창 열기 */
  onPick: () => void;
  onFiles: (files: FileList) => void;
}

/** 이미지를 고르기 전 화면 */
export function ToolDropzone({ tool, onPick, onFiles }: ToolDropzoneProps) {
  const [over, setOver] = useState(false);
  return (
    <Card
      className={styles.dropzone}
      data-dragover={over || undefined}
      // 영역 클릭은 마우스 편의 — 키보드 접근은 내부 '파일 선택' 버튼이 담당
      onClick={onPick}
      onDragOver={(event) => {
        event.preventDefault();
        if (!over) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        onFiles(event.dataTransfer.files);
      }}
    >
      <div className={styles.pile}>
        {tool === "pdf"
          ? [-7, 3, -2].map((turn) => <SamplePhoto key={turn} portrait turn={turn} />)
          : <SamplePhoto portrait={false} turn={-3} />}
      </div>
      {/* 화면 종류는 CSS 로 나눈다. 첫 렌더에서 기기를 읽으면 서버 화면과 달라진다. */}
      <h2>
        <span className={styles.mouseOnly}>여기로 이미지를 끌어다 놓으세요</span>
        <span className={styles.touchOnly}>이미지를 골라 주세요</span>
      </h2>
      <div className={styles.pickRow}>
        <span className={styles.mouseOnly}>또는</span>
        <Button
          variant="primary"
          onClick={(event) => {
            event.stopPropagation();
            onPick();
          }}
        >
          파일 선택
        </Button>
        <span className={styles.mouseOnly}>클립보드 붙여넣기 (Ctrl/⌘ + V)도 지원해요</span>
      </div>
      <ul className={styles.formats} aria-label="지원하는 형식">
        {FORMATS.map((format) => <li key={format}>{format}</li>)}
      </ul>
      <ol className={styles.tips}>
        {TIPS[tool].map((tip, index) => (
          <li key={tip}>
            <b aria-hidden="true">{index + 1}</b>
            {tip}
          </li>
        ))}
      </ol>
    </Card>
  );
}
