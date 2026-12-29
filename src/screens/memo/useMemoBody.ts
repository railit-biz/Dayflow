import { useEffect, useState } from "react";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Markdown } from "tiptap-markdown";
import CharacterCount from "@tiptap/extension-character-count";
import Placeholder from "@tiptap/extension-placeholder";
import { formatTools } from "./formatTools";
import { IMAGE_URL_ONLY, memoImageUrl } from "./memoImage";
import { memoStats } from "./memoStatus";
import styles from "./MemoBody.module.css";

// 모바일은 바닥에 통계와 서식 줄(안전 영역까지 약 110px)이 붙어 있다. 그 위로 커서를 올린다.
// 위쪽은 저장 실패 안내가 붙는 자리다. MemoDetail.module.css 의 scroll-padding 과 같은 값.
const COMPACT_CARET = { top: 68, right: 0, bottom: 120, left: 0 };

interface MemoBodyOptions {
  body: string;
  compact: boolean;
  onChange: (html: string) => void;
}

/** 본문 편집기(TipTap)와 서식 버튼. 한국어 IME 는 ProseMirror 가 자체 처리한다. */
export function useMemoBody({ body, compact, onChange }: MemoBodyOptions) {
  // 본문은 HTML 로 저장한다(getHTML). markdown 은 빈 문단을 표현하지 못해 자동저장 왕복에서 빈 줄이 사라졌었다.
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Image,
      TaskList,
      TaskItem.configure({ nested: true }),
      // html:true → 예전에 markdown 으로 저장된 본문도 그대로 읽고, 첫 저장 때 HTML 로 바뀐다.
      // breaks:true → 레거시 markdown 의 단일 개행을 <br> 로 보여 준다.
      Markdown.configure({ html: true, breaks: true }),
      CharacterCount,
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === "heading"
            ? "제목을 입력하세요…"
            : "여기에 적어보세요. 떠오르는 대로, 부담없이.",
        showOnlyWhenEditable: true,
        showOnlyCurrent: false,
      }),
    ],
    content: body,
    editorProps: {
      ...(compact && { scrollThreshold: COMPACT_CARET, scrollMargin: COMPACT_CARET }),
      attributes: {
        class: styles.body,
        spellcheck: "false",
        "aria-label": "메모 본문",
      },
    },
    onUpdate: ({ editor: ed }) => onChange(ed.getHTML()),
  });

  // 서식 버튼의 눌림 상태를 위해 선택·트랜잭션마다 다시 그린다.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const rerender = () => setTick((n) => n + 1);
    editor.on("selectionUpdate", rerender);
    editor.on("transaction", rerender);
    return () => {
      editor.off("selectionUpdate", rerender);
      editor.off("transaction", rerender);
    };
  }, [editor]);

  const [imageError, setImageError] = useState("");
  const image = () => {
    if (!editor) return;
    setImageError("");
    const input = window.prompt("이미지 URL을 입력하세요");
    if (!input?.trim()) return;
    const src = memoImageUrl(input);
    if (!src) {
      setImageError(IMAGE_URL_ONLY);
      return;
    }
    editor.chain().focus().setImage({ src }).run();
  };
  const link = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("링크 URL을 입력하세요", previous ?? "https://");
    if (href === null) return;
    if (href === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  // 통계는 보이는 글자 기준(마크업 제외).
  const count = (editor?.storage as
    | { characterCount?: { characters: () => number; words: () => number } }
    | undefined)?.characterCount;

  return {
    editor,
    tools: formatTools(editor, { image, link }),
    stats: memoStats(count?.characters() ?? 0, count?.words() ?? 0),
    imageError,
  };
}
