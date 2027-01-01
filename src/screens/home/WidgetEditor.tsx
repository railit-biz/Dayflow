"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Modal } from "@/components/Modal";
import { Badge, Button, IconButton, Notice, TextLink } from "@/components/ui";
import { hasVisibleWidget, type HomeLayout, type Widget } from "@/lib/home-widgets";
import { useWidgetBoard } from "./useWidgetBoard";
import { WidgetBoard } from "./WidgetBoard";
import { NoWidgets } from "./WidgetList";
import styles from "./WidgetEditor.module.css";

export interface WidgetEditorProps {
  pro: boolean;
  layout: HomeLayout;
  onSave: (layout: HomeLayout) => void;
  /** 지금 화면에 그릴 수 있는 위젯인지 */
  canShow: (id: Widget) => boolean;
  calendarOff: boolean;
  /** 가격과, 쓸 수 있을 때만 무료 체험 안내 */
  offer: string;
}

/** 홈 상단 줄의 "위젯 편집" 버튼과 모달. */
export function WidgetEditor({ pro, ...props }: WidgetEditorProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button
        className={styles.open}
        aria-haspopup="dialog"
        aria-label={pro ? "홈 위젯 편집" : "홈 위젯 편집, Pro 기능"}
        onClick={() => setOpen(true)}
      >
        <Icon name="board" size={16} />
        위젯 편집
        {!pro && <Badge>Pro</Badge>}
      </Button>
      {open && (pro
        ? <WidgetEditModal {...props} onClose={close} />
        : <WidgetProModal offer={props.offer} onClose={close} />)}
    </>
  );
}

function ModalHead({ pro = false, onClose }: { pro?: boolean; onClose: () => void }) {
  return (
    <div className="modal-head">
      <div className={styles.title}>
        <h2>홈 위젯 편집</h2>
        {pro && <Badge>Pro</Badge>}
      </div>
      <IconButton variant="ghost" className="modal-close" aria-label="닫기" onClick={onClose}>
        <Icon name="x" size={18} />
      </IconButton>
    </div>
  );
}

export function WidgetEditModal({ layout, onSave, canShow, calendarOff, onClose }:
  Omit<WidgetEditorProps, "pro" | "offer"> & { onClose: () => void }) {
  const { draft, dragging, announcement, boardRef, toggle, move, swap, reset, startDrag } = useWidgetBoard(layout, canShow);
  const empty = !hasVisibleWidget(draft, canShow);
  return (
    <Modal label="홈 위젯 편집" className={styles.wide} onClose={onClose}>
      <ModalHead onClose={onClose} />
      <div className={`modal-body ${styles.body}`}>
        <p className={styles.lead}>
          여기 놓인 자리 그대로 홈에 나와요. 카드를 끌거나 화살표로 옮겨 보세요.
        </p>
        <WidgetBoard layout={draft} canShow={canShow} dragging={dragging} announcement={announcement} boardRef={boardRef}
          onMove={move} onToggle={toggle} onSwap={swap} onDragStart={startDrag} />
        {empty && <NoWidgets />}
        {calendarOff && (
          <Notice icon={<Icon name="cal" size={18} />}
            action={<TextLink href="/dashboard/settings?tab=appearance">화면 설정</TextLink>}>
            미니 캘린더는 화면 설정에서 켜야 표시돼요.
          </Notice>
        )}
      </div>
      <div className={`modal-foot ${styles.foot}`}>
        <Button variant="ghost" className={styles.reset} onClick={reset}>
          <Icon name="reset" size={16} />
          기본 배치
        </Button>
        <Button variant="ghost" onClick={onClose}>취소</Button>
        <Button variant="primary" disabled={empty} onClick={() => { onSave(draft); onClose(); }}>배치 저장</Button>
      </div>
    </Modal>
  );
}

export function WidgetProModal({ offer, onClose }: { offer: string; onClose: () => void }) {
  return (
    <Modal label="홈 위젯 편집, Pro 안내" onClose={onClose}>
      <ModalHead pro onClose={onClose} />
      <div className={`modal-body ${styles.body}`}>
        <p className={styles.pitch}>Pro에서는 홈 위젯의 순서를 바꾸거나 숨길 수 있어요.</p>
        <p className={styles.lead}>
          PC와 모바일 배치는 따로 저장돼요.<br />
          {offer}
        </p>
      </div>
      <div className={`modal-foot ${styles.foot}`}>
        <Button variant="ghost" onClick={onClose}>닫기</Button>
        <Button variant="primary" href="/dashboard/settings?tab=account">Pro로 업그레이드</Button>
      </div>
    </Modal>
  );
}
