import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Markdown } from "tiptap-markdown";

/** 본문을 읽는 확장. 편집기와 공유 화면이 같은 것을 써야 저장된 본문이 똑같이 보인다. 여기 없는 태그와 속성은 버려진다. */
export const memoExtensions = () => [
  StarterKit.configure({ link: { openOnClick: false } }),
  Image,
  TaskList,
  TaskItem.configure({ nested: true }),
  // html:true → 예전에 markdown 으로 저장된 본문도 그대로 읽고, 첫 저장 때 HTML 로 바뀐다.
  // breaks:true → 레거시 markdown 의 단일 개행을 <br> 로 보여 준다.
  Markdown.configure({ html: true, breaks: true }),
];
