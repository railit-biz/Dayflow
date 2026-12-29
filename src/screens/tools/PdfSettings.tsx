import { Card, Field, Segmented } from "@/components/ui";
import { OptionCard } from "./OptionCard";
import { PAPERS, type PaperId } from "./pdf";
import { PDF_STATUS_TEXT, type Orientation, type PdfStatus } from "./pdfText";
import styles from "./PdfEditor.module.css";

const ORIENT_OPTIONS = [
  { value: "portrait", label: "세로" },
  { value: "landscape", label: "가로" },
] as const;

/** "210/297" → 0.707 */
const ratioOf = (ratio: string) => {
  const [w, h] = ratio.split("/").map(Number);
  return w / h;
};

/** 총 쪽수와 지금 상태 */
export function PdfTotal({ count, status }: { count: number; status: PdfStatus }) {
  return (
    <p className={styles.total}>
      <b>총 {count}쪽</b>
      <span role="status">{PDF_STATUS_TEXT[status]}</span>
    </p>
  );
}

export interface PdfSettingsProps {
  paper: PaperId;
  onPaper: (paper: PaperId) => void;
  orient: Orientation;
  onOrient: (orient: Orientation) => void;
  filename: string;
  onFilename: (name: string) => void;
  count: number;
  status: PdfStatus;
  compact: boolean;
}

export function PdfSettings({ paper, onPaper, orient, onOrient, filename, onFilename, count, status, compact }: PdfSettingsProps) {
  return (
    <Card as="section" aria-label="PDF 설정" heading="PDF 설정" padding={compact ? "sm" : "md"} className={compact ? styles.compact : undefined}>
      <div className={styles.settings}>
        <div className={styles.choice}>
          <span className={styles.label} id="pdf-paper-label">용지 크기</span>
          <div className={styles.papers} role="group" aria-labelledby="pdf-paper-label">
            {PAPERS.map((option) => (
              <OptionCard
                key={option.id}
                label={option.label}
                sub={option.sub}
                aspect={ratioOf(option.ratio)}
                layout={compact ? "tile" : "row"}
                selected={paper === option.id}
                onClick={() => onPaper(option.id)}
              />
            ))}
          </div>
        </div>
        <div className={styles.choice}>
          <span className={styles.label} id="pdf-orient-label">방향</span>
          <Segmented
            aria-labelledby="pdf-orient-label"
            block
            size={compact ? "lg" : "md"}
            disabled={paper === "or"}
            value={orient}
            onChange={onOrient}
            options={ORIENT_OPTIONS}
          />
        </div>
        <Field label="파일명">
          <input id="pdf-filename" className={styles.filename} value={filename} onChange={(event) => onFilename(event.target.value)} />
        </Field>
        {!compact && <PdfTotal count={count} status={status} />}
      </div>
    </Card>
  );
}
