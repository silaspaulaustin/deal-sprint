"use server";
import { revalidatePath } from "next/cache";
import { db, requireUser } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

// The database checks again that the caller is an admin, so these can't be misused.
async function run(fn: string, args: Record<string, unknown>, ok: string): Promise<FormState> {
  await requireUser("admin");
  const { error } = await (await db()).rpc(fn, args);
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  return { ok };
}
const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function reviewListing(_: FormState, f: FormData) {
  return run("admin_review_listing", { p_id: s(f, "id"), p_decision: s(f, "decision"), p_note: s(f, "note"), p_seen: s(f, "seen") }, "Decision saved. The owner has been notified.");
}
export async function verify(_: FormState, f: FormData) {
  return run("admin_verify", { p_subject: s(f, "subject"), p_id: s(f, "id"), p_verified: s(f, "verified") === "1", p_note: s(f, "note") }, "Verification updated.");
}
export async function setDistribution(_: FormState, f: FormData) {
  return run("admin_set_distribution", { p_id: s(f, "id"), p_mode: s(f, "mode") }, "Distribution updated.");
}
export async function setSuspended(_: FormState, f: FormData) {
  return run("admin_set_suspended", { p_user: s(f, "id"), p_suspended: s(f, "suspended") === "1" }, "Account updated.");
}
