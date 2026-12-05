"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteVisits } from "@/app/admin/(panel)/sessions/actions";

/** Deletes this one visit from the analytics, then goes back to the overview. */
export function DeleteVisit({ sid }: { sid: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  function remove() {
    if (!window.confirm("Delete this visit from the analytics? This cannot be undone.")) return;
    setError("");
    start(async () => {
      const r = await deleteVisits([sid]);
      if (r.ok) router.push("/admin");
      else setError(r.error ?? "Could not delete.");
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
      <button type="button" className="adm-btn danger" onClick={remove} disabled={pending}>
        {pending ? "Deleting…" : "Delete this visit"}
      </button>
      {error && (
        <span className="adm-note" role="alert" style={{ color: "#ff6b6b" }}>
          {error}
        </span>
      )}
    </div>
  );
}
