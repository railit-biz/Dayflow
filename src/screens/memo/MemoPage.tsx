"use client";

import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, Kbd, Notice, PageHeader } from "@/components/ui";
import { memoUpdatedLabel } from "@/data/memos";
import { useShortcutLabel } from "@/lib/useShortcutLabel";
import { MemoEditor } from "./MemoEditor";
import { MemoFolders } from "./MemoFolders";
import { memoFolderItems, memoListSummary } from "./memoList";
import { MemoListPane } from "./MemoListPane";
import { MemoQuickSearch } from "./MemoQuickSearch";
import { useMemoPage } from "./useMemoPage";
import styles from "./MemoPage.module.css";

export function MemoPage() {
  const page = useMemoPage();
  const shortcut = useShortcutLabel("K");
  const { active, filtered, search } = page;
  const newButton = (
    <Button variant="primary" onClick={page.newMemo} disabled={page.busy}>
      <Icon name="plus" size={16} />새 메모
    </Button>
  );

  return (
    <div className={styles.page} data-screen-label="05 메모">
      <PageHeader
        title="메모"
        sub={`메모 ${page.memos.length}개 · 마지막 편집 ${active ? memoUpdatedLabel(active) : "—"}`}
        subPlacement="inline"
        actions={
          <>
            <Button onClick={() => page.setQuickOpen(true)} aria-keyshortcuts="Meta+K Control+K" title={`빠른 검색 (${shortcut})`}>
              <Icon name="search" size={16} />
              빠른 검색
              <Kbd aria-hidden="true">{shortcut}</Kbd>
            </Button>
            {newButton}
          </>
        }
      />
      {page.error && <Notice tone="alert" role="alert" className={styles.error}>{page.error}</Notice>}

      <div className={styles.layout}>
        <MemoFolders
          folders={memoFolderItems(page.facets)}
          folder={page.folder}
          tags={page.facets.tags}
          search={search}
          onFolder={(id) => void page.selectFolder(id)}
          onSearch={page.setSearch}
        />
        <Card padding="none" className={styles.board}>
          <MemoListPane
            filtered={filtered}
            summary={memoListSummary(page.folder, search, filtered.length)}
            selectedId={active?.id}
            search={search}
            setSearch={page.setSearch}
            sort={page.sort}
            setSort={page.setSort}
            busy={page.busy}
            deletedRow={page.deletedRow}
            onSelect={(id) => void page.selectFromList(id)}
            onToggleStar={page.toggleStar}
            onDelete={page.removeMemo}
          />
          <section className={styles.editorCol} aria-label="메모 편집">
            {active ? (
              <MemoEditor
                memo={active}
                onDeleted={page.onDeleted}
                flushBeforeLeave={page.flushEditor}
                onPendingChange={page.setPendingId}
              />
            ) : (
              <EmptyState
                className={styles.editorEmpty}
                title={page.missing ? "메모를 찾을 수 없어요" : "새 메모를 작성해 보세요"}
                description={
                  filtered.length > 0
                    ? "목록에서 메모를 고르거나 새로 만들어요."
                    : search.trim() ? "검색어를 지우거나 새 메모를 만들어요." : undefined
                }
                action={newButton}
              />
            )}
          </section>
        </Card>
      </div>

      {page.quickOpen && (
        <MemoQuickSearch
          memos={page.memos}
          onClose={() => page.setQuickOpen(false)}
          onPick={(id) => void page.openMemoFromQuick(id)}
        />
      )}
    </div>
  );
}
