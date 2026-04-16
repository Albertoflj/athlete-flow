"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconPlus } from "@tabler/icons-react";
import CreateSessionModal from "./CreateSessionModal";

export default function NewSessionButton({ groupId }: { groupId: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 px-4 py-2 bg-af-accent text-af-base font-display font-bold text-xs tracking-widest uppercase rounded-xl hover:bg-af-accent/90 transition-colors"
      >
        <IconPlus size={14} />
        New Session
      </button>
      <CreateSessionModal
        open={open}
        groupId={groupId}
        onClose={() => setOpen(false)}
        onCreated={() => { setOpen(false); router.refresh(); }}
      />
    </>
  );
}
