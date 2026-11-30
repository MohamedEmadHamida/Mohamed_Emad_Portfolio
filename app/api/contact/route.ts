import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/server/db";
import { visitorHash } from "@/lib/server/session";
import { getContent } from "@/lib/server/content-store";
import { addMessage, recentCount } from "@/lib/server/messages";

export const runtime = "nodejs";

const MAX_BODY = 16 * 1024;
const MAX_PER_HOUR = 3;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Optional notification email through Resend. Never makes the request fail: the message is already saved. */
async function notify(m: { name: string; email: string; message: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  try {
    const to = process.env.CONTACT_TO || (await getContent()).site.email;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || "Portfolio <onboarding@resend.dev>",
        to: [to],
        reply_to: m.email,
        subject: `New message from ${m.name}`,
        text: `${m.name} <${m.email}>\n\n${m.message}`,
        html: `<p><b>${esc(m.name)}</b> &lt;${esc(m.email)}&gt;</p><p style="white-space:pre-wrap">${esc(m.message)}</p>`,
      }),
    });
    if (!res.ok) console.error("[contact] email failed:", res.status, await res.text());
  } catch (err) {
    console.error("[contact] email failed:", err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ ok: false, error: "That message is too long." }, 413);
    let r: Record<string, unknown>;
    try {
      r = JSON.parse(text);
    } catch {
      return json({ ok: false, error: "Could not read the form." }, 400);
    }

    // Honeypot: real visitors never see or fill this field. Pretend it worked.
    if (typeof r.website === "string" && r.website.trim()) return json({ ok: true });

    const name = String(r.name ?? "").trim();
    const email = String(r.email ?? "").trim();
    const message = String(r.message ?? "").trim();
    if (name.length < 2 || name.length > 100) return json({ ok: false, error: "Add your name." }, 400);
    if (!EMAIL.test(email) || email.length > 200) return json({ ok: false, error: "Add a valid email address." }, 400);
    if (message.length < 20 || message.length > 5000) return json({ ok: false, error: "Write between 20 and 5000 characters." }, 400);

    if (!(await getDb())) return json({ ok: false, error: "unavailable" }, 503);

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
    const vid = await visitorHash(ip, req.headers.get("user-agent") ?? "");
    if ((await recentCount(vid)) >= MAX_PER_HOUR) return json({ ok: false, error: "You sent a few messages already. Try again in an hour." }, 429);

    let country: string | null = req.headers.get("x-vercel-ip-country");
    country = country || null;
    await addMessage({ name, email, message, vid, country });
    await notify({ name, email, message });
    return json({ ok: true });
  } catch (err) {
    console.error("[contact]", err);
    return json({ ok: false, error: "unavailable" }, 503);
  }
}
