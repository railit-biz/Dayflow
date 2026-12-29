"use client";

import { useAuth } from "@/data/auth";
import { useAuthMethods } from "@/lib/auth/hasPassword";
import { ComingSoonCard } from "../ComingSoonCard";
import { SECURITY_SOON } from "../comingSoonItems";
import { PasswordCard } from "./PasswordCard";
import { usePasswordForm } from "./usePasswordForm";

export const SecuritySection = () => {
  const methods = useAuthMethods();
  const form = usePasswordForm(useAuth(), methods);
  return (
    <>
      <PasswordCard form={form} providers={methods.providers} />
      <ComingSoonCard groups={SECURITY_SOON} />
    </>
  );
};
