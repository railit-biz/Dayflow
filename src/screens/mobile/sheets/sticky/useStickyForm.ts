import { useState, type FormEvent } from "react";
import { useStickyNotes } from "@/data/sticky-notes";
import { SAVE_FAILED, useChanged, useSheetAction } from "@/screens/mobile/sheets/useSheetAction";
import type { StickyColor, StickyNote } from "@/types";

/** 스티커 시트의 상태와 저장. 새 스티커는 id 를 넘기지 않는다. */
export function useStickyForm(editing: StickyNote | undefined, onClose: () => void) {
  const { upsert, remove } = useStickyNotes();
  const [color, setColor] = useState<StickyColor>(editing?.color ?? "yellow");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [text, setText] = useState(editing?.text ?? "");
  const [error, setError] = useState("");
  const changed = useChanged([color, title, text]);
  const action = useSheetAction(onClose, changed && "저장하지 않은 스티커 내용을 지울까요?");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const note = { color, title: title.trim(), text: text.trim() };
    if (!note.title && !note.text) {
      setError("제목이나 내용 중 하나는 적어 주세요");
      return;
    }
    void action.run(
      () => upsert({
        ...editing,
        ...note,
        date: new Date().toISOString(),
        author: editing?.author ?? "나",
      }),
      editing ? "스티커를 고쳤어요" : "스티커를 붙였어요",
      SAVE_FAILED,
    );
  };

  const del = () => {
    if (!editing) return;
    void action.runDelete(
      () => remove(editing.id),
      "스티커를 뗐어요",
      "떼지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  };

  return {
    action, submit, del,
    fields: {
      color, setColor, title, text, error,
      setTitle: (value: string) => {
        setTitle(value);
        setError("");
      },
      setText: (value: string) => {
        setText(value);
        setError("");
      },
    },
  };
}
