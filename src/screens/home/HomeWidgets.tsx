import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui";
import { usePreferences } from "@/data/preferences";
import { useLedgerRules } from "@/data/LedgerProvider";
import { homeLayout, moveWidget, widgetNames, type HomeLayout, type Widget } from "@/lib/home-widgets";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { cx } from "@/components/ui/cx";
import { homeRows } from "./homeRows";
import styles from "./HomePage.module.css";

export function HomeWidgets({ mobile = false, cards }: { mobile?: boolean; cards: Partial<Record<Widget, ReactNode>> }) {
  const { pro } = useLedgerRules();
  const [prefs, setPref] = usePreferences();
  const key = mobile ? "mobileWidgets" : "desktopWidgets";
  const layout = homeLayout(mobile, pro ? prefs[key] : undefined);
  const [draft, setDraft] = useState<HomeLayout>();
  const visible = layout.order.filter((id) => !layout.hidden.includes(id) && cards[id]);
  return <>
    <div className={styles.controls}>
      <Button size="sm" variant="ghost" aria-expanded={!!draft} onClick={() => setDraft(draft ? undefined : layout)}>
        홈 위젯 편집{!pro && " · Pro"}
      </Button>
      {draft && <section aria-label="홈 위젯 설정" className={styles.editor}>
        {!pro ? <p>Pro에서는 홈 위젯의 순서를 바꾸거나 숨길 수 있어요. PC와 모바일 배치는 따로 저장돼요.</p> : <>
          <p>{mobile ? "모바일" : "PC"} 홈에 표시할 위젯과 순서를 골라 주세요. 내용이 없는 위젯은 표시되지 않을 수 있어요.</p>
          {!mobile && <p>넓은 창에서는 두 칸으로 나뉘어요. 예산, 내 보드, 최근 거래는 왼쪽에, 나머지는 오른쪽에 놓이고 순서는 같은 칸 안에서만 바뀌어요. 좁은 창에서는 아래 순서대로 한 줄로 놓여요.</p>}
          {draft.order.map((id, i) => (
            <div key={id} className={styles.widget}>
              <label><input type="checkbox" checked={!draft.hidden.includes(id)}
                onChange={(e) => setDraft({ ...draft, hidden: e.target.checked ?
                  draft.hidden.filter((item) => item !== id) : [...draft.hidden, id] })} /> {widgetNames[id]}</label>
              <Button size="sm" aria-label={widgetNames[id] + " 위로"} disabled={!i}
                onClick={() => setDraft(moveWidget(draft, id, -1))}>↑</Button>
              <Button size="sm" aria-label={widgetNames[id] + " 아래로"} disabled={i === draft.order.length - 1}
                onClick={() => setDraft(moveWidget(draft, id, 1))}>↓</Button>
            </div>
          ))}
          {!draft.order.some((id) => !draft.hidden.includes(id) && cards[id]) &&
            <p role="alert">표시할 수 있는 위젯을 하나 이상 선택해 주세요.</p>}
          {!mobile && !prefs.showCalendar && <p>미니 캘린더는 화면 설정에서 켜야 표시돼요.</p>}
          <div className={styles.widget}>
            <Button size="sm" onClick={() => setDraft(homeLayout(mobile))}>기본 배치</Button>
            <Button size="sm" onClick={() => setDraft(undefined)}>취소</Button>
            <Button size="sm" variant="primary" disabled={!draft.order.some((id) => !draft.hidden.includes(id) && cards[id])}
              onClick={() => { setPref(key, draft); setDraft(undefined); }}>배치 저장</Button>
          </div>
        </>}
      </section>}
    </div>
    {mobile
      ? visible.map((id) => <Fragment key={id}>{cards[id]}</Fragment>)
      : <DesktopWidgets ids={visible} cards={cards} />}
  </>;
}

/** 위젯을 담은 상자를 이 자리에 붙인다. */
function Slot({ host, className }: { host: HTMLElement; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // 이미 붙어 있는데 다시 붙이면 상자 안의 포커스가 사라진다(StrictMode 는 effect 를 두 번 실행한다).
    if (host.parentElement !== ref.current) ref.current?.append(host);
  }, [host]);
  return <div ref={ref} className={className ?? styles.host} />;
}

/**
 * 창 폭에 따라 위젯의 부모와 순서가 달라진다. 위젯을 그대로 다시 그리면 적던 할 일이나 메모가
 * 사라지므로, 위젯마다 상자를 하나씩 두고 상자만 옮긴다.
 */
function DesktopWidgets({ ids, cards }: { ids: Widget[]; cards: Partial<Record<Widget, ReactNode>> }) {
  const narrow = useMediaQuery("(max-width: 1100px)");
  const [hosts] = useState(() => new Map<Widget, HTMLElement>());
  const hostOf = (id: Widget) => {
    let host = hosts.get(id);
    if (!host) {
      host = document.createElement("div");
      host.className = styles.host;
      hosts.set(id, host);
    }
    return host;
  };
  const slots = (list: Widget[], className?: string) =>
    list.map((id) => <Slot key={id} host={hostOf(id)} className={className} />);

  // 상자를 옮기면 브라우저가 포커스를 놓으므로 되돌려 준다.
  const focused = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = focused.current;
    if (el?.isConnected && document.activeElement === document.body) el.focus({ preventScroll: true });
  }, [narrow]);

  return (
    <div
      className={styles.page}
      onFocus={(event) => { focused.current = event.target; }}
      onBlur={() => { focused.current = null; }}
    >
      {homeRows(ids, narrow).map((row) => {
        if (row.kind === "stack") return <div key="stack" className={styles.side}>{slots(row.ids)}</div>;
        if (row.kind === "fill") return <div key="fill" className={styles.custom}>{slots(row.ids, styles.slot)}</div>;
        return row.stretch ? (
          <div key="top" className={cx(styles.row, styles.rowStretch)}>{slots([...row.left, ...row.right])}</div>
        ) : (
          <div key="split" className={styles.row}>
            <div className={styles.side}>{slots(row.left)}</div>
            <div className={styles.side}>{slots(row.right)}</div>
          </div>
        );
      })}
      {/* 카드가 높이를 재기 전에 상자가 화면에 붙어 있도록 자리보다 뒤에 둔다. */}
      {ids.map((id) => createPortal(cards[id], hostOf(id), id))}
    </div>
  );
}
