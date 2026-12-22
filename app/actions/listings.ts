"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, requireUser } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

const numbers = ["funding_amount", "min_investment", "annual_revenue", "valuation", "projected_revenue"];

export async function saveListing(_: FormState, f: FormData): Promise<FormState> {
  await requireUser("owner");
  const id = String(f.get("id") ?? "") || null;
  const data: Record<string, unknown> = {};
  for (const [k, v] of f) if (typeof v === "string" && !k.startsWith("$") && k !== "id") data[k] = v.trim();
  for (const k of numbers) {
    const n = data[k] === "" || data[k] == null ? null : Number(data[k]);
    if (n !== null && !(n >= 0 && n < 1e12)) return { error: "Enter amounts as plain numbers, such as 250000." };
    data[k] = n;
  }
  const { data: saved, error } = await (await db()).rpc("save_listing", { p_id: id, p_data: data });
  if (error) return { error: error.message.includes("check constraint") ? "One of the fields is too long or has a value that isn't allowed." : error.message };
  revalidatePath("/owner", "layout");
  if (!id) redirect(`/owner/listings/${saved}`);
  return { ok: "Draft saved." };
}

export async function submitListing(_: FormState, f: FormData): Promise<FormState> {
  await requireUser("owner");
  const { error } = await (await db()).rpc("submit_listing", { p_id: String(f.get("id")) });
  if (error) return { error: error.message };
  revalidatePath("/owner", "layout");
  return { ok: "Sent for review." };
}

export async function deleteDocument(_: FormState, f: FormData): Promise<FormState> {
  await requireUser("owner");
  const supabase = await db();
  const { data, error } = await supabase.from("listing_documents").delete().eq("id", String(f.get("id"))).select("path").maybeSingle();
  if (error || !data) return { error: "This document can't be deleted while the listing is live." };
  await supabase.storage.from("listing-documents").remove([data.path]);
  revalidatePath("/owner", "layout");
  return {};
}

// Creates a private download link that stops working after one minute.
export async function openDocument(id: string): Promise<{ url?: string; error?: string }> {
  await requireUser();
  const supabase = await db();
  const { data: doc } = await supabase.from("listing_documents").select("path,file_name").eq("id", id).maybeSingle();
  if (!doc) return { error: "You don't have access to this document." };
  const { data, error } = await supabase.storage.from("listing-documents").createSignedUrl(doc.path, 60, { download: doc.file_name });
  return error ? { error: "This document couldn't be opened. Try again." } : { url: data.signedUrl };
}

export async function replyInquiry(_: FormState, f: FormData): Promise<FormState> {
  await requireUser();
  const id = String(f.get("id")), body = String(f.get("body") ?? "").trim();
  if (!body) return { error: "Write a message first." };
  const { error } = await (await db()).rpc("reply_inquiry", { p_inquiry: id, p_body: body.slice(0, 3000) });
  if (error) return { error: error.message };
  revalidatePath(`/inquiries/${id}`);
  return { ok: "Sent." };
}

export async function shareDocuments(_: FormState, f: FormData): Promise<FormState> {
  await requireUser("owner");
  const id = String(f.get("id")), shared = f.get("shared") === "1";
  const { error } = await (await db()).rpc("share_documents", { p_inquiry: id, p_shared: shared });
  if (error) return { error: error.message };
  revalidatePath(`/inquiries/${id}`);
  return { ok: shared ? "Documents shared with this investor." : "Access removed." };
}
