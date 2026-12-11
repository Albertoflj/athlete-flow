"use client";

import { useState } from "react";
import { IconMessageChatbot } from "@tabler/icons-react";
import ChatPanel from "./ChatPanel";

export default function CoachChatbot() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && <ChatPanel onClose={() => setOpen(false)} />}

      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-40 p-3.5 rounded-full bg-violet-600 text-white shadow-lg hover:bg-violet-700 hover:scale-105 transition-all"
          title="AI Assistant"
        >
          <IconMessageChatbot size={24} />
        </button>
      )}
    </>
  );
}
