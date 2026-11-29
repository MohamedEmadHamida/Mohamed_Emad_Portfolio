import { isAdmin } from "@/lib/server/auth";
import { getSavedContent } from "@/lib/server/content-store";

export const dynamic = "force-dynamic";

/** Downloads every section saved in the dashboard as content/saved.json, to commit to git. */
export async function GET() {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const body = JSON.stringify(await getSavedContent(), null, 2) + "\n";
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="saved.json"',
      "Cache-Control": "no-store",
    },
  });
}
