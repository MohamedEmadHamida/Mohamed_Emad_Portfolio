import "server-only";
import { unstable_cache } from "next/cache";
import { defaultContent as codeDefaults, type ContentKey, type SiteContent } from "@/lib/content";
import savedSnapshot from "@/content/saved.json";
import { getDb } from "./db";

/**
 * Defaults = lib/content.ts overlaid with content/saved.json, the dashboard content exported into git
 * (`npm run content:export`). So whatever was edited in the dashboard survives a fresh deploy or a new database.
 * The live database still wins over both.
 */
const defaultContent = { ...codeDefaults, ...(savedSnapshot as Partial<SiteContent>) } as SiteContent;

export const CONTENT_TAG = "content";

type ContentDoc = { _id: ContentKey; data: unknown; updatedAt: Date };

async function load(): Promise<SiteContent> {
  try {
    const db = await getDb();
    if (!db) return defaultContent;
    const docs = await db.collection<ContentDoc>("content").find().toArray();
    const merged: Record<string, unknown> = { ...defaultContent };
    for (const d of docs) if (d._id in defaultContent) merged[d._id] = d.data;
    return merged as SiteContent;
  } catch (err) {
    console.error("[content] falling back to defaults:", err);
    return defaultContent;
  }
}

/** Short fingerprint of the defaults. Part of the cache key, so a deploy that changes lib/content.ts starts a fresh cache. */
function fingerprint(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/**
 * Site content: saved CMS sections from MongoDB, defaults from lib/content.ts for the rest.
 * Cached across requests (and deployments, on Vercel); a save in the dashboard invalidates the
 * "content" tag, and new defaults change the key.
 */
export const getContent = unstable_cache(load, ["site-content", fingerprint(JSON.stringify(defaultContent))], {
  tags: [CONTENT_TAG],
  revalidate: 3600,
});

export async function getProjectBySlug(slug: string) {
  return (await getContent()).projects.find((p) => p.slug === slug);
}

/** Which sections have been saved in the dashboard (the rest still use the defaults). */
export async function getSavedSections() {
  const db = await getDb();
  if (!db) return {} as Partial<Record<ContentKey, Date>>;
  const docs = await db.collection<ContentDoc>("content").find({}, { projection: { updatedAt: 1 } }).toArray();
  return Object.fromEntries(docs.map((d) => [d._id, d.updatedAt])) as Partial<Record<ContentKey, Date>>;
}

export async function saveSection(key: ContentKey, data: unknown) {
  const db = await getDb();
  if (!db) throw new Error("MONGODB_URI is not set, so content cannot be saved.");
  await db.collection<ContentDoc>("content").updateOne({ _id: key }, { $set: { data, updatedAt: new Date() } }, { upsert: true });
}

export async function resetSection(key: ContentKey) {
  const db = await getDb();
  if (!db) throw new Error("MONGODB_URI is not set.");
  await db.collection<ContentDoc>("content").deleteOne({ _id: key });
}

/** Only the sections saved in the dashboard (no defaults), sorted by key. This is what content/saved.json holds. */
export async function getSavedContent() {
  const db = await getDb();
  if (!db) return {} as Record<string, unknown>;
  const docs = await db.collection<ContentDoc>("content").find().toArray();
  docs.sort((a, b) => String(a._id).localeCompare(String(b._id)));
  return Object.fromEntries(docs.filter((d) => d._id in codeDefaults).map((d) => [d._id, d.data]));
}
