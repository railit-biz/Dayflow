import { Brand } from "@/components/Brand";
import { Icon } from "@/components/Icon";
import { Desk, StickyPaper } from "@/components/Paper";
import { Badge, Card, Marker, ProgressBar } from "@/components/ui";
import type { AuthText } from "@/screens/auth/authText";
import styles from "./PcBrandPanel.module.css";

const NOTE_COLORS = ["yellow", "pink"] as const;

/** 로그인·가입 화면 왼쪽. 라이트 모드에서도 어둡다. 숫자와 메모는 예시라고 아래에 밝힌다. */
export const BrandPanel = ({ t }: { t: AuthText }) => (
  <section className={styles.panel} data-theme="dark" aria-label={t.introLabel}>
    <Brand href="/" />
    <div className={styles.body}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>{t.introEyebrow}</p>
        <h2 className={styles.title}>{t.introTitle}</h2>
        <p className={styles.sub}>{t.introSub}</p>
      </div>
      <figure className={styles.sample}>
        <Desk className={styles.desk}>
          <Card padding="sm" className={styles.budget}>
            <div className={styles.row}>
              <span className={styles.name}><Icon name="wallet" size={18} />{t.sampleLeft}</span>
              <Badge>{t.samplePayday}</Badge>
            </div>
            <p className={styles.amount}><Marker>₩2,048,900</Marker></p>
            <ProgressBar value={44} marker={42} label={t.sampleBar} />
            <div className={styles.row}><span>{t.sampleSpent}</span><span>{t.sampleBudget}</span></div>
          </Card>
          <ul className={styles.notes}>
            {t.sampleNotes.map(({ title, body }, i) => (
              <li key={title}>
                <StickyPaper color={NOTE_COLORS[i]} className={styles.note}><b>{title}</b><p>{body}</p></StickyPaper>
              </li>
            ))}
          </ul>
        </Desk>
        <figcaption className={styles.caption}>{t.sampleCaption}</figcaption>
      </figure>
    </div>
    {/* 가입 조건만 적는다. 실제 사용자 수 같은 수치는 넣지 않는다. */}
    <p className={styles.free}><Icon name="check" size={16} />{t.introFree}</p>
  </section>
);
