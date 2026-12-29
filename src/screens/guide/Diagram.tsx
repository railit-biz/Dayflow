"use client";
import { useEffect, useState } from "react";
import styles from "./GuidePage.module.css";

// 그림 하나가 id 를 쓰는 동안 다른 그림을 그리면 섞일 수 있어 차례로 그린다.
let queue: Promise<unknown> = Promise.resolve();

async function draw(id: string, code: string): Promise<string> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false, securityLevel: "strict", theme: "neutral", fontFamily: "inherit",
    // 문서가 <br/> 로 줄을 나눠 두었으므로 그림이 임의로 줄을 바꾸지 않게 넉넉히 둔다.
    flowchart: { wrappingWidth: 400 },
  });
  return (await mermaid.render(id, code)).svg;
}

export function Diagram({ id, code, title }: { id: string; code: string; title: string }) {
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const job = queue.then(() => draw(id, code));
    queue = job.catch(() => undefined);
    job.then((result) => { if (active) setSvg(result); }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, code]);

  if (failed) return <pre className={styles.source}>{code}</pre>;
  return (
    <figure className={styles.diagram} aria-label={`${title} 그림`}>
      {svg ? <div className={styles.canvas} dangerouslySetInnerHTML={{ __html: svg }} /> : <p role="status">그림을 그리고 있어요…</p>}
    </figure>
  );
}
