"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteVisits } from "@/app/admin/(panel)/sessions/actions";

export type VisitRow = {
  sid: string;
  when: string;
  from: string;
  city: string | null;
  device: string;
  agent: string;
  ref: string | null;
  landing: string;
  pages: number;
  time: string;
  events: { key: string; label: string; hot: boolean }[];
};

/** Recent visits, with checkboxes so mistaken visits (your own, tests) can be deleted from the analytics. */
export function VisitsTable({ rows }: { rows: VisitRow[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  const all = rows.length > 0 && picked.size === rows.length;
  const toggle = (sid: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(sid)) n.delete(sid);
      else n.add(sid);
      return n;
    });

  function remove() {
    const n = picked.size;
    if (!n || !window.confirm(`Delete ${n} visit${n > 1 ? "s" : ""} from the analytics? This cannot be undone.`)) return;
    setError("");
    start(async () => {
      const r = await deleteVisits([...picked]);
      if (r.ok) {
        setPicked(new Set());
        router.refresh();
      } else setError(r.error ?? "Could not delete.");
    });
  }

  return (
    <>
      {(picked.size > 0 || error) && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px", flexWrap: "wrap" }}>
          {picked.size > 0 && (
            <>
              <span className="adm-note">{picked.size} selected</span>
              <button type="button" className="adm-btn danger sm" onClick={remove} disabled={pending}>
                {pending ? "Deleting…" : "Delete selected"}
              </button>
              <button type="button" className="adm-btn ghost sm" onClick={() => setPicked(new Set())} disabled={pending}>
                Clear
              </button>
            </>
          )}
          {error && (
            <span className="adm-note" role="alert" style={{ color: "#ff6b6b" }}>
              {error}
            </span>
          )}
        </div>
      )}
      <div className="adm-scroll">
        <table className="adm-table">
          <thead>
            <tr>
              <th style={{ width: 28 }}>
                <input
                  type="checkbox"
                  aria-label="Select all visits"
                  checked={all}
                  onChange={() => setPicked(all ? new Set() : new Set(rows.map((r) => r.sid)))}
                />
              </th>
              <th>When</th>
              <th>From</th>
              <th>Device</th>
              <th>Came from</th>
              <th>Landed on</th>
              <th className="num">Pages</th>
              <th className="num">Time</th>
              <th>Did</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.sid} style={picked.has(s.sid) ? { background: "color-mix(in srgb, var(--accent) 8%, transparent)" } : undefined}>
                <td>
                  <input type="checkbox" aria-label={`Select the visit on ${s.when}`} checked={picked.has(s.sid)} onChange={() => toggle(s.sid)} />
                </td>
                <td>
                  <Link href={`/admin/sessions/${s.sid}`}>{s.when}</Link>
                </td>
                <td>
                  {s.from}
                  {s.city && <span className="adm-muted"> · {s.city}</span>}
                </td>
                <td>
                  {s.device}
                  <span className="adm-muted"> · {s.agent}</span>
                </td>
                <td>{s.ref ?? <span className="adm-muted">Direct</span>}</td>
                <td>{s.landing}</td>
                <td className="num">{s.pages}</td>
                <td className="num">{s.time}</td>
                <td>
                  {s.events.map((e) => (
                    <span key={e.key} className={e.hot ? "adm-chip hot" : "adm-chip"}>
                      {e.label}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
