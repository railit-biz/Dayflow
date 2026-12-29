import type { Editor } from "@tiptap/react";

export interface FormatTool {
  key: string;
  label: string;
  icon: string;
  /** 켜고 끄는 서식만 있다. 이미지는 넣기만 해서 없다. */
  on?: boolean;
  run: () => void;
}

/** 서식 버튼 여덟 개를 세 묶음으로. 편집기가 준비되기 전에는 모두 꺼진 채 눌러도 아무 일이 없다. */
export function formatTools(editor: Editor | null, insert: { image: () => void; link: () => void }): FormatTool[][] {
  const on = (name: string, attrs?: Record<string, unknown>) => editor?.isActive(name, attrs) ?? false;
  const chain = () => editor?.chain().focus();
  return [
    [
      { key: "h", label: "제목", icon: "h1", on: on("heading", { level: 2 }), run: () => chain()?.toggleHeading({ level: 2 }).run() },
      { key: "b", label: "굵게", icon: "bold", on: on("bold"), run: () => chain()?.toggleBold().run() },
      { key: "i", label: "기울임", icon: "italic", on: on("italic"), run: () => chain()?.toggleItalic().run() },
    ],
    [
      { key: "ul", label: "목록", icon: "list", on: on("bulletList"), run: () => chain()?.toggleBulletList().run() },
      { key: "task", label: "체크리스트", icon: "check", on: on("taskList"), run: () => chain()?.toggleTaskList().run() },
      { key: "quote", label: "인용", icon: "quote", on: on("blockquote"), run: () => chain()?.toggleBlockquote().run() },
    ],
    [
      { key: "img", label: "이미지", icon: "image", run: insert.image },
      { key: "link", label: "링크", icon: "link", on: on("link"), run: insert.link },
    ],
  ];
}
