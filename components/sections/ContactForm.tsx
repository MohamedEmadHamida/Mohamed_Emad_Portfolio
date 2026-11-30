"use client";

import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { track } from "@/lib/track";

type Field = "name" | "email" | "message";

const checks: Record<Field, (v: string) => boolean> = {
  name: (v) => v.trim().length > 1,
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  message: (v) => v.trim().length >= 20,
};

/** Validates in the browser, then posts to /api/contact (saved in the dashboard inbox, emailed if RESEND_API_KEY is set). */
export function ContactForm({ className, style, email }: { className?: string; style?: CSSProperties; email?: string }) {
  const [bad, setBad] = useState<Partial<Record<Field, boolean>>>({});
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const next: Partial<Record<Field, boolean>> = {};
    let first: Field | null = null;
    for (const f of Object.keys(checks) as Field[]) {
      const ok = checks[f](String(data.get(f) ?? ""));
      next[f] = !ok;
      if (!ok && !first) first = f;
    }
    setBad(next);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      setNote("");
      return;
    }
    setSending(true);
    setNote("Sending…");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && out.ok) {
        track("form_submit");
        form.reset();
        setNote("Sent. Thank you, I reply within two working days.");
      } else if (res.status === 503 || out.error === "unavailable") {
        setNote(`Could not send right now. Please email me${email ? ` at ${email}` : ""}.`);
      } else {
        setNote(out.error || "Something went wrong. Please try again.");
      }
    } catch {
      setNote(`No connection. Please try again${email ? ` or email ${email}` : ""}.`);
    } finally {
      setSending(false);
    }
  }

  const field = (f: Field) => (bad[f] ? "field bad" : "field");

  return (
    <form ref={formRef} className={className} style={style} noValidate data-reveal onSubmit={onSubmit}>
      <div className={field("name")}>
        <label className="label" htmlFor="f-name">Name</label>
        <input id="f-name" name="name" autoComplete="name" required />
        <p className="err">Add your name.</p>
      </div>
      <div className={field("email")}>
        <label className="label" htmlFor="f-email">Email</label>
        <input id="f-email" name="email" type="email" autoComplete="email" required />
        <p className="err">Add a valid email address.</p>
      </div>
      <div className={field("message")}>
        <label className="label" htmlFor="f-msg">Project brief</label>
        <textarea id="f-msg" name="message" required />
        <p className="err">Write at least 20 characters about the project.</p>
      </div>
      {/* Honeypot: hidden from people, bots fill it in. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="f-web">Website</label>
        <input id="f-web" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="cta">
        <button className="btn primary" type="submit" disabled={sending}>{sending ? "Sending…" : "Send message"}</button>
      </div>
      <p className="note" role="status">{note}</p>
    </form>
  );
}
