import { useToday } from "@/hooks/useToday";
import { SubFormModal } from "./SubFormModal";
import { SubsView } from "./SubsView";
import { useSubsPage } from "./useSubsPage";

/** 정기구독 — 매달·매년 나가는 결제 목록 */
export function SubsPage() {
  const { view, editing, closeForm } = useSubsPage(useToday());
  return (
    <>
      <SubsView {...view} />
      {editing !== undefined && <SubFormModal sub={editing} onClose={closeForm} />}
    </>
  );
}
