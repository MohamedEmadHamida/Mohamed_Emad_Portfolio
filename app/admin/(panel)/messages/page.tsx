import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { dbConfigured } from "@/lib/server/db";
import { listMessages, ensureMessageIndexes } from "@/lib/server/messages";
import { TZ } from "@/lib/server/analytics";
import { fmtTime } from "@/lib/format";
import { messageAction } from "./actions";

export const dynamic = "force-dynamic";

function Op({ id, op, label, danger }: { id: string; op: string; label: string; danger?: boolean }) {
  return (
    <form action={messageAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <button type="submit" className="adm-btn" style={danger ? { color: "#ff6b5a" } : undefined}>
        {label}
      </button>
    </form>
  );
}

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireAdmin();
  const view = (await searchParams).view === "archived" ? "archived" : "inbox";
  if (!dbConfigured()) {
    return (
      <>
        <div className="adm-head"><div><p className="adm-eyebrow">Messages</p><h1>Inbox</h1></div></div>
        <p className="adm-muted">MONGODB_URI is not set, so messages cannot be stored.</p>
      </>
    );
  }
  await ensureMessageIndexes().catch(() => {});
  const messages = await listMessages(view);

  return (
    <>
      <div className="adm-head">
        <div>
          <p className="adm-eyebrow">Messages</p>
          <h1>{view === "archived" ? "Archived" : "Inbox"}</h1>
          <p className="adm-muted">Sent from the contact form on the site. Reply with the email link, it goes to the sender.</p>
        </div>
        <Link className="adm-btn" href={view === "archived" ? "/admin/messages" : "/admin/messages?view=archived"}>
          {view === "archived" ? "Back to inbox" : "Archived"}
        </Link>
      </div>
      {messages.length === 0 ? (
        <p className="adm-empty">{view === "archived" ? "Nothing archived." : "No messages yet."}</p>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {messages.map((m) => (
            <article key={m.id} className="adm-card" style={m.read ? undefined : { borderColor: "var(--accent)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <b>{m.name}</b> {!m.read && <span className="adm-chip hot">New</span>}
                  <div className="adm-note">
                    <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message")}`}>{m.email}</a> · {fmtTime(m.t, TZ)}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <Op id={m.id} op={m.read ? "unread" : "read"} label={m.read ? "Mark unread" : "Mark read"} />
                  <Op id={m.id} op={m.archived ? "unarchive" : "archive"} label={m.archived ? "Restore" : "Archive"} />
                  <Op id={m.id} op="delete" label="Delete" danger />
                </div>
              </div>
              <p style={{ whiteSpace: "pre-wrap", margin: "12px 0 0" }}>{m.message}</p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
