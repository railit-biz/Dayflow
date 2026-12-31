import { Icon } from "@/components/Icon";
import { Amount, Button, Checkbox, Field, IconButton, Kbd } from "@/components/ui";
import { memoStats, type DemoTodo } from "./demo";
import { SAMPLE_CATEGORIES, SAMPLE_MONTH } from "./sample";
import { SampleCategories } from "./SamplePreview";
import s from "./InteractiveDemo.module.css";

export interface TodoDemoProps {
  items: readonly DemoTodo[];
  draft: string;
  onDraft: (text: string) => void;
  onAdd: () => void;
  onToggle: (id: number) => void;
  onRemove: (id: number) => void;
}

// 지운 줄과 함께 포커스가 사라지지 않게 이웃한 줄의 삭제 버튼으로, 없으면 입력칸으로 옮긴다.
function focusNeighbor(button: HTMLButtonElement) {
  const row = button.closest("li");
  const next = (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector("button");
  (next ?? row?.closest("[data-demo-todo]")?.querySelector<HTMLInputElement>("input"))?.focus();
}

export function TodoDemo({ items, draft, onDraft, onAdd, onToggle, onRemove }: TodoDemoProps) {
  return (
    <div className={s.panel} data-demo-todo>
      <div className={s.entry}>
        <Field label="할 일" hideLabel>
          <input
            type="text"
            placeholder="떠오른 일을 적어보세요…"
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) onAdd();
            }}
          />
        </Field>
        <Button onClick={onAdd}>추가</Button>
      </div>
      {items.length === 0 ? (
        <p className={s.text}>할 일을 모두 지웠어요. 위에 새로 적어 보세요.</p>
      ) : (
        <ul className={s.todos} aria-label="할 일 목록">
          {items.map((item) => (
            <li key={item.id} className={s.todo}>
              <Checkbox
                className={s.todoCheck}
                label={<span className={item.done ? s.done : undefined}>{item.text}</span>}
                checked={item.done}
                onChange={() => onToggle(item.id)}
              />
              <IconButton
                variant="ghost"
                aria-label={`${item.text} 삭제`}
                onClick={(event) => {
                  focusNeighbor(event.currentTarget);
                  onRemove(item.id);
                }}
              >
                <Icon name="x" size={16} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <p className={s.foot}>할 일을 적고 <Kbd>Enter</Kbd>로 추가</p>
    </div>
  );
}

export function SpendDemo() {
  return (
    <div className={s.panel}>
      <div className={s.total}>
        <p className={s.foot}>이번 달 지출 · 예시</p>
        <Amount value={SAMPLE_MONTH.expense} type="out" size="2xl" />
      </div>
      <SampleCategories />
      <p className={s.foot}>지출이 많은 분류 {SAMPLE_CATEGORIES.length}개예요</p>
    </div>
  );
}

export function MemoDemo({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const { chars, words } = memoStats(text);
  return (
    <div className={s.panel}>
      <Field label="메모" hideLabel className={s.memo}>
        <textarea rows={8} value={text} onChange={(event) => onChange(event.target.value)} spellCheck={false} />
      </Field>
      <div className={s.memoFoot}>
        <span>{chars}자 · {words}단어</span>
        <span>앱에서는 자동 저장</span>
      </div>
    </div>
  );
}
