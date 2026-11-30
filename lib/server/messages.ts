import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "./db";

export type Message = {
  id: string;
  name: string;
  email: string;
  message: string;
  t: Date;
  read: boolean;
  archived: boolean;
};

type Doc = Omit<Message, "id"> & { _id: ObjectId; vid?: string; country?: string | null };

const col = async () => {
  const db = await getDb();
  if (!db) throw new Error("MONGODB_URI is not set.");
  return db.collection<Doc>("messages");
};

export async function ensureMessageIndexes() {
  const c = await col();
  await Promise.all([c.createIndex({ t: -1 }), c.createIndex({ vid: 1, t: -1 })]);
}

/** How many messages this anonymous visitor (daily hash) sent in the last hour. */
export async function recentCount(vid: string) {
  const c = await col();
  return c.countDocuments({ vid, t: { $gt: new Date(Date.now() - 60 * 60 * 1000) } });
}

export async function addMessage(m: { name: string; email: string; message: string; vid: string; country: string | null }) {
  const c = await col();
  await c.insertOne({ ...m, t: new Date(), read: false, archived: false } as Doc);
}

export async function listMessages(view: "inbox" | "archived"): Promise<Message[]> {
  const c = await col();
  const docs = await c
    .find(view === "archived" ? { archived: true } : { archived: { $ne: true } })
    .sort({ t: -1 })
    .limit(200)
    .toArray();
  return docs.map((d) => ({ id: d._id.toHexString(), name: d.name, email: d.email, message: d.message, t: d.t, read: !!d.read, archived: !!d.archived }));
}

export async function unreadCount() {
  try {
    const db = await getDb();
    if (!db) return 0;
    return await db.collection("messages").countDocuments({ read: false, archived: { $ne: true } });
  } catch {
    return 0;
  }
}

export async function patchMessage(id: string, set: Partial<Pick<Message, "read" | "archived">>) {
  if (!ObjectId.isValid(id)) return;
  await (await col()).updateOne({ _id: new ObjectId(id) }, { $set: set });
}

export async function deleteMessage(id: string) {
  if (!ObjectId.isValid(id)) return;
  await (await col()).deleteOne({ _id: new ObjectId(id) });
}
