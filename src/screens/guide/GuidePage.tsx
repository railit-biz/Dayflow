import type { GuideBlock } from "@/lib/guide";
import { Diagram } from "./Diagram";
import styles from "./GuidePage.module.css";

export function GuidePage({ blocks }: { blocks: GuideBlock[] }) {
  return (
    <main className={styles.page}>
      <article className={styles.doc}>
        {blocks.map((block, index) =>
          block.kind === "diagram" ? (
            <Diagram key={index} id={`guide-diagram-${index}`} code={block.code} title={block.title} />
          ) : (
            // 저장소의 문서만 그리고, 문서 안의 HTML 은 markdown-it 이 글자로 바꾼다.
            <div key={index} dangerouslySetInnerHTML={{ __html: block.html }} />
          ),
        )}
      </article>
    </main>
  );
}
