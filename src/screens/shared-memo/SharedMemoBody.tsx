"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { memoExtensions } from "@/screens/memo/memoExtensions";
import bodyStyles from "@/screens/memo/MemoBody.module.css";
import styles from "./SharedMemoPage.module.css";

/** 고칠 수 없는 본문. HTML 을 그대로 넣지 않고 편집기로 읽어, 허용한 서식만 그린다. */
export function SharedMemoBody({ body }: { body: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions: memoExtensions(),
    content: body,
    editorProps: { attributes: { class: bodyStyles.body, role: "document", "aria-label": "메모 본문" } },
  });
  if (!editor) return <p className={styles.date} role="status">본문을 불러오고 있어요…</p>;
  return <EditorContent editor={editor} className={styles.body} />;
}
