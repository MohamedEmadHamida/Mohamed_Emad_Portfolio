"use client";

import { useState, useTransition } from "react";
import { saveToGithub } from "@/app/admin/(panel)/content/actions";

/** Commits the dashboard content to content/saved.json on GitHub. */
export function SaveToGithub() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
      <button
        type="button"
        className="adm-btn primary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await saveToGithub();
            setMsg({ ok: r.ok, text: r.ok ? (r.message ?? "Saved.") : (r.errors?.[0] ?? "Failed.") });
          })
        }
      >
        {pending ? "Saving…" : "Save to GitHub"}
      </button>
      {msg && (
        <span className="adm-note" role="status" style={{ color: msg.ok ? undefined : "#ff6b5a" }}>
          {msg.text}
        </span>
      )}
    </div>
  );
}
