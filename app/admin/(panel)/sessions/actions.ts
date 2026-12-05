"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { deleteSessions } from "@/lib/server/analytics";

export type DeleteResult = { ok: boolean; deleted?: number; error?: string };

/** Removes whole visits (all their page views, time and clicks) from the analytics. */
export async function deleteVisits(sids: string[]): Promise<DeleteResult> {
  await requireAdmin();
  if (!Array.isArray(sids) || sids.length === 0) return { ok: false, error: "Nothing selected." };
  try {
    const deleted = await deleteSessions(sids);
    revalidatePath("/admin");
    return { ok: true, deleted };
  } catch {
    return { ok: false, error: "Could not delete. Try again." };
  }
}
