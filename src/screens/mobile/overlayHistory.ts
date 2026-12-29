/** 시트가 넣은 방문 기록의 표시. Next 와 dayflowMobileVisit 값은 그대로 함께 둔다. */
export const OVERLAY_MARK = "dayflowMobileOverlay";

interface OverlayHistoryOptions {
  history: () => Pick<History, "state" | "pushState" | "back">;
  /** 맨 위 화면의 닫기. 닫혔으면 돌아오기 전에 sync(false) 가 불려야 한다. */
  closeTop: () => void;
  /** Next 의 popstate 처리가 끝난 다음에 실행한다. */
  defer: (run: () => void) => void;
  /** popstate 가 오지 않을 때를 위한 제한 시간. 취소 함수를 돌려준다. */
  startTimeout: (run: () => void) => () => void;
}

/**
 * 시트·새 메모처럼 주소가 없는 화면을 뒤로가기로 닫게 한다.
 * 열려 있는 동안 같은 주소의 기록을 하나만 두고, 닫는 방법과 관계없이 그 기록을 없앤다.
 */
export class OverlayHistory {
  private open = false;
  /** 지금 기록이 시트가 넣은 것인지 */
  private active = false;
  /** 넣은 기록을 되돌리는 중인지. history.back() 은 나중에 처리된다. */
  private popping = false;
  private stopped = false;
  private cancelTimeout = () => {};
  private queue: Array<() => void> = [];

  constructor(private readonly options: OverlayHistoryOptions) {}

  /** 시트를 연 채 새로고침하거나 외부 화면에서 돌아오면 주인 없는 기록이 남는다. */
  start() {
    this.stopped = false;
    if (!this.open && !this.popping && this.marked()) this.pop();
  }

  /** 시트를 연 채 PC 화면으로 바뀌면 남은 기록을 없앤다. StrictMode 처럼 바로 다시 시작하면 그대로 둔다. */
  stop() {
    this.stopped = true;
    this.options.defer(() => {
      if (!this.stopped || !this.active || !this.marked()) return;
      this.active = false;
      this.options.history().back();
    });
  }

  sync(open: boolean) {
    this.open = open;
    if (this.popping || open === this.active) return;
    if (open) this.push();
    else {
      this.active = false;
      // 시트 밖에서 이미 다른 화면으로 옮겼으면 그 화면의 기록을 건드리지 않는다.
      if (this.marked()) this.pop();
    }
  }

  handlePop() {
    if (this.popping) {
      this.settle();
      return;
    }
    if (this.active) {
      this.active = false;
      this.options.closeTop();
      // 저장 중이거나 확인을 취소하면 다음 뒤로가기도 시트가 받게 한다.
      if (this.open) {
        this.push();
        return;
      }
    }
    // 앞으로 가기로 닫힌 시트의 기록에 닿으면 원래 화면으로 돌려보낸다.
    if (!this.open && this.marked()) this.pop();
  }

  /** 되돌리기가 끝난 뒤 실행한다. 겹치면 Next 가 먼저 시작한 이동을 버린다. */
  whenSettled(run: () => void) {
    if (this.popping) this.queue.push(run);
    else run();
  }

  /** 시트에서 다른 화면으로 옮길 때는 시트의 기록을 그 화면으로 바꾼다(replace). */
  leave(navigate: (replace: boolean) => void) {
    this.whenSettled(() => {
      const replace = this.active && this.marked();
      if (replace) this.active = false;
      navigate(replace);
    });
  }

  private marked() {
    return this.options.history().state?.[OVERLAY_MARK] === true;
  }

  private push() {
    const history = this.options.history();
    if (!this.marked()) history.pushState({ ...history.state, [OVERLAY_MARK]: true }, "");
    this.active = true;
  }

  private pop() {
    this.popping = true;
    this.cancelTimeout = this.options.startTimeout(() => this.settle());
    this.options.history().back();
  }

  private settle() {
    this.cancelTimeout();
    this.popping = false;
    if (this.open) this.push();
    const queue = this.queue;
    this.queue = [];
    if (queue.length) this.options.defer(() => queue.forEach((run) => run()));
  }
}
