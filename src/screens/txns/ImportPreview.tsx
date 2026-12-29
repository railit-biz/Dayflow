import { Icon } from "@/components/Icon";
import type { ImportRow, reviewStatement } from "@/lib/transaction-import";
import { ImportRegularList } from "./ImportRegularList";
import { ImportReviewList } from "./ImportReviewList";
import type { ImportRowProps } from "./ImportRowParts";
import { useImportPreview } from "./useImportPreview";
import styles from "./ImportPreview.module.css";

interface Props extends Pick<ImportRowProps, "busy" | "learned" | "onRemember"> {
  review: ReturnType<typeof reviewStatement>;
  changeRows: (update: (row: ImportRow) => ImportRow) => void;
  /** 올해. 다른 해의 거래에만 연도를 적는다. */
  year: number;
}

export function ImportPreview({ review: { rows, errors }, changeRows, year, busy, learned, onRemember }: Props) {
  const { categories, update, selectAll, alreadySaved, review, regular } = useImportPreview(rows, changeRows, year);
  const { total: regularTotal, ...regularList } = regular;
  const row = { busy, update, categories, learned, onRemember };

  return (
    <>
      {errors.length > 0 && (
        <details className={styles.issues}>
          <summary>읽지 못한 {errors.length}행이 있어요</summary>
          {errors.map(({ line, message }) => <p key={line}>{line}행 · {message}</p>)}
        </details>
      )}
      {!rows.length && <p className={styles.empty}>등록할 거래가 없어요. 이전 단계에서 원본을 확인해 주세요.</p>}
      {alreadySaved > 0 && (
        <div className={styles.notice} role="status">
          <Icon name="check" size={16} />
          <p>
            <strong>{alreadySaved === rows.length ? `${alreadySaved}건 모두` : `${alreadySaved}건은`} 이미 저장된 거래와 겹쳐요.</strong>{" "}
            같은 내역을 다시 붙여넣었다면 창을 닫아도 돼요.
          </p>
        </div>
      )}
      <div className={styles.columns}>
        {review.total > 0 && <ImportReviewList {...review} {...row} year={year} selectAll={selectAll} />}
        {regularTotal > 0 && <ImportRegularList {...regularList} {...row} selectAll={selectAll} />}
      </div>
    </>
  );
}
