import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PaymentHistory } from "@/components/billing/PaymentHistory";
import { useAuth } from "@/data/auth";
import { useGoogleCalendar } from "@/data/useGoogleCalendar";
import { usePlanAccess, usePlanCheckout } from "@/data/plan/useUserPlan";
import { useTransactions } from "@/data/transactions";
import { useToday } from "@/hooks/useToday";
import { buildTransactionsCsv, exportFilename, triggerDownload } from "@/lib/exportData";
import { legalValue } from "@/lib/legal";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";
import { DeleteAccountModal } from "@/screens/settings/DeleteAccountModal";
import { GoogleCalendarCard } from "@/screens/settings/sections/GoogleCalendarCard";
import { useDataModeStore } from "@/store/dataMode";
import { AccountCard } from "./profile/AccountCard";
import { PlanSection } from "./profile/PlanSection";
import { AccountMenu, AppMenu, DataMenu, ExitMenus } from "./profile/ProfileMenus";
import { profileStats, syncState } from "./profile/profileStats";
import styles from "./Profile.module.css";

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

export interface ProfileScreenProps {
  onBack: () => void;
  onUpgrade: () => void;
  onEditProfile: () => void;
  onChangePassword: () => void;
}

/** 프로필 — 계정·플랜·데이터·앱 정보. 편집 시트는 MobileApp 이 띄운다. */
export const ProfileScreen = ({
  onBack,
  onUpgrade,
  onEditProfile,
  onChangePassword,
}: ProfileScreenProps) => {
  const auth = useAuth();
  const { user, signOut } = auth;
  const { liveAccount } = usePlanAccess(auth);
  const checkout = usePlanCheckout(auth);
  const google = useGoogleCalendar();
  const mode = useDataModeStore((s) => s.mode);
  const { all: txns } = useTransactions();
  const today = useToday();
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const stats = useMemo(() => profileStats(txns, today), [txns, today]);
  const name = user?.displayName || user?.email?.split("@")[0] || "나";

  const exportCsv = () =>
    triggerDownload(
      exportFilename("dayflow-transactions", "csv"),
      buildTransactionsCsv(txns),
      "text/csv",
    );

  return (
    <>
      <div className={styles.wrap}>
        <SubHeader title="프로필" onBack={onBack} />
        <AccountCard name={name} avatarUrl={user?.avatarUrl} access={checkout.access} stats={stats} />
        <PlanSection checkout={checkout} onUpgrade={onUpgrade} />
        <PaymentHistory {...checkout} heading="h2" />
        {user && (
          <AccountMenu
            name={name}
            email={user.email}
            liveAccount={liveAccount}
            onEditProfile={onEditProfile}
            onChangePassword={onChangePassword}
          />
        )}
        {user && <GoogleCalendarCard {...google} />}
        <DataMenu sync={syncState(mode, !!user)} txnCount={txns.length} onExport={exportCsv} />
        <AppMenu supportEmail={legalValue("email")} version={APP_VERSION} />
        {user && (
          <ExitMenus
            liveAccount={liveAccount}
            onSignOut={() => void signOut()}
            onDelete={() => setDeleteOpen(true)}
          />
        )}
      </div>
      {deleteOpen && (
        <DeleteAccountModal
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => router.replace("/")}
        />
      )}
    </>
  );
};
