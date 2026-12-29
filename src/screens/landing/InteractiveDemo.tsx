"use client";

import { Icon } from "@/components/Icon";
import { Card, Segmented } from "@/components/ui";
import type { DemoTab } from "./demo";
import { MemoDemo, SpendDemo, TodoDemo } from "./DemoPanels";
import { SectionHead } from "./SectionHead";
import { useLandingDemo } from "./useLandingDemo";
import s from "./InteractiveDemo.module.css";

const TABS: ReadonlyArray<{ value: DemoTab; name: string; icon: string }> = [
  { value: "todo", name: "할 일", icon: "check" },
  { value: "spend", name: "지출", icon: "receipt" },
  { value: "memo", name: "메모", icon: "note" },
];
const OPTIONS = TABS.map(({ value, name, icon }) => ({ value, label: <><Icon name={icon} size={16} />{name}</> }));

export function InteractiveDemo() {
  const { tab, setTab, todo, memo } = useLandingDemo();
  return (
    <section id="demo" aria-labelledby="demo-title" className={s.demo}>
      <div className={s.side}>
        <SectionHead id="demo-title" title="직접 한 번 눌러보세요.">
          로그인 없이 여기서 바로 눌러 볼 수 있어요. 맛보기라 여기 적은 내용은 저장되지 않아요.
        </SectionHead>
        <div>
          <h3 className={s.subtitle}>적는 건 한 줄이면 충분해요.</h3>
          <p className={s.text}>
            할 일을 적고 체크하거나, 메모를 고치고 지출 예시를 둘러보세요. 앱에서는 일정을 &lsquo;내일 3시 회의&rsquo;처럼 적으면 날짜와 시간이 채워져요.
          </p>
        </div>
        <Segmented aria-label="데모 고르기" options={OPTIONS} value={tab} onChange={setTab} className={s.tabs} />
      </div>
      <Card className={s.stage} role="group" aria-label={`${TABS.find((item) => item.value === tab)?.name} 체험`}>
        {tab === "todo" && <TodoDemo {...todo} />}
        {tab === "spend" && <SpendDemo />}
        {tab === "memo" && <MemoDemo {...memo} />}
      </Card>
    </section>
  );
}
