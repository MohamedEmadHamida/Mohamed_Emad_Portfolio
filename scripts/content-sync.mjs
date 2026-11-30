// Moves dashboard content between MongoDB and git.
//   npm run content:export   MongoDB -> content/saved.json   (commit this file)
//   npm run content:import   content/saved.json -> MongoDB   (new machine, new database, or after a reset)
// Uses MONGODB_URI / MONGODB_DB from .env.local, so point it at the database you want to read or fill
// (local: mongodb://127.0.0.1:27017 with `npm run db` running, or the Atlas string for the live site).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { MongoClient } from "mongodb";

const mode = process.argv[2];
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "portfolio";
const file = new URL("../content/saved.json", import.meta.url);

if (!["export", "import"].includes(mode)) {
  console.error("Usage: node scripts/content-sync.mjs export|import");
  process.exit(1);
}
if (!uri) {
  console.error("MONGODB_URI is not set (put it in .env.local).");
  process.exit(1);
}

const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 8000 }).connect();
try {
  const col = client.db(dbName).collection("content");

  if (mode === "export") {
    const docs = (await col.find().toArray()).sort((a, b) => String(a._id).localeCompare(String(b._id)));
    const out = Object.fromEntries(docs.map((d) => [d._id, d.data]));
    mkdirSync(new URL("../content/", import.meta.url), { recursive: true });
    writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
    console.log(`Exported ${docs.length} section(s) from "${dbName}" to content/saved.json:`);
    for (const d of docs) console.log("  -", d._id, d.updatedAt ? `(saved ${new Date(d.updatedAt).toISOString().slice(0, 16).replace("T", " ")} UTC)` : "");
    const local = JSON.stringify(out).match(/"\/uploads\/[^"]+"/g);
    if (local) {
      console.warn(`\nWarning: ${new Set(local).size} file(s) point to /uploads/... (saved on this machine only, not in git, not on Vercel):`);
      for (const u of new Set(local)) console.warn("  ", u);
      console.warn("Re-upload them while BLOB_READ_WRITE_TOKEN is set, or move them into public/ and change the path.");
    }
    console.log("\nNext: git add content/saved.json && git commit && git push");
  } else {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    const keys = Object.keys(saved);
    for (const k of keys) await col.updateOne({ _id: k }, { $set: { data: saved[k], updatedAt: new Date() } }, { upsert: true });
    console.log(`Imported ${keys.length} section(s) into "${dbName}": ${keys.join(", ") || "(none)"}`);
  }
} finally {
  await client.close();
}
