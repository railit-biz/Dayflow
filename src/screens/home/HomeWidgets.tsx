import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button } from "@/components/ui";
import { hasVisibleWidget, visibleWidgets, type HomeLayout, type Widget } from "@/lib/home-widgets";
import { useHomeLayout } from "./useHomeLayout";
import { useWidgetDraft } from "./useWidgetDraft";
import { WidgetList } from "./WidgetList";
import styles from "./WidgetEditor.module.css";

/**
 * 모바일 홈의 카드와 그 아래 위젯 편집. PC 는 HomeGrid + WidgetEditor 를 쓴다.
 * mobile 은 부르는 쪽과의 호환을 위해 남겨 둔 값이다.
 */
export function HomeWidgets({ cards }: { mobile?: true; cards: Partial<Record<Widget, ReactNode>> }) {
  const { pro, layout, save } = useHomeLayout(true);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const canShow = (id: Widget) => !!cards[id];
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return <>
    {visibleWidgets(layout, canShow).map((id) => <Fragment key={id}>{cards[id]}</Fragment>)}
    <div className={styles.inline}>
      {open && (pro
        ? <InlineEditor layout={layout} canShow={canShow} onClose={close}
            onSave={(next) => { save(next); close(); }} />
        : <InlinePanel><ProNote /></InlinePanel>)}
      <Button ref={button} variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}
        aria-label={pro ? "홈 위젯 편집" : "홈 위젯 편집, Pro 기능"}>
        홈 위젯 편집
        {!pro && <Badge>Pro</Badge>}
      </Button>
    </div>
  </>;
}

/** 버튼 바로 위에 열리므로 열릴 때 화면과 읽기 위치를 이쪽으로 옮긴다. */
function InlinePanel({ children }: { children: ReactNode }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  }, []);
  return <section ref={panel} tabIndex={-1} aria-label="홈 위젯 설정" className={styles.panel}>{children}</section>;
}

const ProNote = () => (
  <p className={styles.lead}>Pro에서는 홈 위젯의 순서를 바꾸거나 숨길 수 있어요. PC와 모바일 배치는 따로 저장돼요.</p>
);

function InlineEditor({ layout, canShow, onSave, onClose }: {
  layout: HomeLayout;
  canShow: (id: Widget) => boolean;
  onSave: (layout: HomeLayout) => void;
  onClose: () => void;
}) {
  const { draft, announcement, listRef, toggle, move, reset } = useWidgetDraft(layout, true);
  const empty = !hasVisibleWidget(draft, canShow);
  return (
    <InlinePanel>
      <p className={styles.lead}>모바일 홈에 표시할 위젯과 순서를 골라 주세요. 내용이 없는 위젯은 표시되지 않을 수 있어요.</p>
      <WidgetList layout={draft} onToggle={toggle} onMove={move} empty={empty} announcement={announcement} listRef={listRef} />
      <div className={styles.panelFoot}>
        <Button variant="ghost" onClick={reset}>기본 배치</Button>
        <Button variant="ghost" onClick={onClose}>취소</Button>
        <Button variant="primary" disabled={empty} onClick={() => onSave(draft)}>배치 저장</Button>
      </div>
    </InlinePanel>
  );
}
