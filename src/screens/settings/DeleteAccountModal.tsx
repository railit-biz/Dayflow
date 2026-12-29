import { Modal } from "@/components/Modal";
import { useAuth } from "@/data/auth";
import { useBillingSummary } from "@/data/plan/useUserPlan";
import { useAuthMethods } from "@/lib/auth/hasPassword";
import { deletionNotice } from "@/lib/billing/messages";
import { DeleteAccountForm } from "./DeleteAccountForm";
import { useDeleteAccount } from "./useDeleteAccount";

/**
 * 회원 탈퇴 확인 모달. 설정(PC)과 프로필(모바일)이 함께 쓴다.
 *
 * - 이메일/비밀번호 계정: "삭제" 입력 + 현재 비밀번호 재인증.
 * - 소셜 로그인만 쓰는 계정: 비밀번호가 없어 "삭제" 입력만. 로그인 세션이 본인 확인 역할을 한다.
 */
export const DeleteAccountModal = ({ onClose, onDeleted }: { onClose: () => void; onDeleted: () => void }) => {
  const auth = useAuth();
  const methods = useAuthMethods();
  // 안내에만 쓴다. 조회 중이거나 실패해도 탈퇴는 막지 않는다.
  const billingNotice = deletionNotice(useBillingSummary(auth));
  const state = useDeleteAccount(auth, methods, { onClose, onDeleted });
  return (
    <Modal label="계정 삭제" open onClose={state.close}>
      <DeleteAccountForm state={state} providers={methods.providers} billingNotice={billingNotice} />
    </Modal>
  );
};
