import { useSubscriptions } from "@/data/subscriptions";
import { useToday } from "@/hooks/useToday";
import type { Subscription } from "@/types";
import { SubFormDialog } from "./SubFormDialog";

export interface SubFormModalProps {
  /** 수정할 구독. 없으면 새로 추가한다. */
  sub?: Subscription | null;
  onClose: () => void;
}

/** 구독 입력창을 저장소에 잇는다. 저장·삭제는 upsert/remove 로 바로 반영한다. */
export function SubFormModal({ sub, onClose }: SubFormModalProps) {
  const { upsert, remove } = useSubscriptions();
  const today = useToday();
  return <SubFormDialog sub={sub} today={today} onSave={upsert} onDelete={remove} onClose={onClose} />;
}
