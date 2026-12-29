"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/data/auth";
import { ComingSoonCard } from "../ComingSoonCard";
import { DATA_SOON } from "../comingSoonItems";
import { DeleteAccountModal } from "../DeleteAccountModal";
import { DangerCard, ExportCard } from "./DataCards";
import { useDataExport } from "./useDataExport";

export const DataSection = () => {
  const router = useRouter();
  const { status } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  return (
    <>
      <ExportCard {...useDataExport()} />
      <DangerCard authed={status === "authed"} onDelete={() => setDeleteOpen(true)} />
      <ComingSoonCard groups={DATA_SOON} />
      {deleteOpen && (
        <DeleteAccountModal onClose={() => setDeleteOpen(false)} onDeleted={() => router.replace("/")} />
      )}
    </>
  );
};
