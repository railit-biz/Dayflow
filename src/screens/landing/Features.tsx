import { Icon } from "@/components/Icon";
import { CheckList } from "./CheckList";
import { SectionHead } from "./SectionHead";
import s from "./Features.module.css";

// 앱에 실제로 있는 기능만 적는다. 메모 휴지통은 앱에서 숨겨 둔 기능이라 적지 않는다.
const FEATURES = [
  {
    icon: "receipt",
    title: "가계부",
    description: "카드도, 현금도, 상상의 비상금까지. 적어 두면 분류별로 모아서 보여 줘요.",
    points: ["수입·지출 빠른 기록", "분류별 지출 모아 보기", "최근 12개월 월별 추이"],
  },
  {
    icon: "cal",
    title: "일정",
    description: "캘린더는 약속을 위한 게 아니에요. 하루의 리듬을 그리는 거죠.",
    points: ["“내일 3시 회의”처럼 한 줄로 등록", "매일·매주·매월 반복 일정", "다가오는 일정 한눈에 보기"],
  },
  {
    icon: "note",
    title: "메모",
    description: "머리에 떠오른 그 순간, 그대로. 마크다운도 지원하지만 안 써도 돼요.",
    points: ["폴더·태그로 정리", "쓰는 대로 자동 저장", "즐겨찾기와 고정"],
  },
  {
    icon: "repeat",
    title: "구독 관리",
    description: "잊고 있던 구독료. 이제는 미리 보고, 미리 정리하세요.",
    points: ["다가오는 결제일 한눈에", "월·연 환산 합계", "일시정지한 구독 따로 보기"],
  },
] as const;

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title">
      <SectionHead id="features-title" title={<>하루의 모든 조각을 <br />한 책상 위에.</>}>
        돈, 시간, 생각. 각각 다른 앱 4개를 오갈 필요가 없어요. Dayflow 한 곳에서 자연스럽게 흐르게 두세요.
      </SectionHead>
      <ul className={s.grid}>
        {FEATURES.map((feature) => (
          <li key={feature.title} className={s.item}>
            <h3 className={s.name}><Icon name={feature.icon} size={22} />{feature.title}</h3>
            <p className={s.description}>{feature.description}</p>
            <CheckList items={feature.points} />
          </li>
        ))}
      </ul>
    </section>
  );
}
