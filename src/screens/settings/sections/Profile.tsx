import { useAuth } from "@/data/auth";
import { useUserPlan } from "@/data/plan/useUserPlan";
import { profilePlanLabel } from "./planLabel";
import { ProfileCard } from "./ProfileCard";
import { useProfileForm } from "./useProfileForm";

export const ProfileSection = () => {
  const auth = useAuth();
  const { isLoading, isPro, isError } = useUserPlan();
  const form = useProfileForm(auth);
  const planLabel = profilePlanLabel({ signedIn: !!auth.user, isLoading, isPro, isError });
  return <ProfileCard user={auth.user} planLabel={planLabel} form={form} />;
};
