"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { deleteMessage, patchMessage } from "@/lib/server/messages";

export async function messageAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  switch (formData.get("op")) {
    case "read": await patchMessage(id, { read: true }); break;
    case "unread": await patchMessage(id, { read: false }); break;
    case "archive": await patchMessage(id, { archived: true, read: true }); break;
    case "unarchive": await patchMessage(id, { archived: false }); break;
    case "delete": await deleteMessage(id); break;
  }
  revalidatePath("/admin/messages");
  revalidatePath("/admin", "layout");
}
