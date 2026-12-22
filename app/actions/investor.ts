"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, requireUser } from "@/lib/supabase/server";
import { aiReady, analyseListing, compareListings } from "@/lib/ai";
import { progress } from "@/lib/options";
import type { Card, Details, FormState } from "@/lib/types";

export async function startSprint(_: FormState): Promise<FormState> {
  await requireUser("investor");
  const { error } = await (await db()).rpc("start_sprint");
  if (error) return { error: error.message };
  redirect("/sprint-live");
}

export async function toggleSaved(listingId: string, saved: boolean) {
  const user = await requireUser("investor");
  const table = (await db()).from("saved_opportunities");
  if (saved) await table.delete().eq("investor_id", user.id).eq("listing_id", listingId);
  else await table.insert({ investor_id: user.id, listing_id: listingId });
  revalidatePath("/", "layout");
}

export async function updateSaved(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireUser("investor");
  const status = String(f.get("status"));
  if (!(status in progress)) return { error: "Choose a status." };
  const { error } = await (await db()).from("saved_opportunities")
    .update({ status, note: String(f.get("note") ?? "").slice(0, 2000) })
    .eq("investor_id", user.id).eq("listing_id", String(f.get("listing_id")));
  if (error) return { error: error.message };
  revalidatePath("/pipeline");
  return { ok: "Saved." };
}

export async function sendInquiry(_: FormState, f: FormData): Promise<FormState> {
  await requireUser("investor");
  const body = String(f.get("body") ?? "").trim();
  if (!body) return { error: "Write a message first." };
  const { data, error } = await (await db()).rpc("open_inquiry", { p_listing: String(f.get("listing_id")), p_kind: String(f.get("kind")), p_body: body.slice(0, 3000) });
  if (error) return { error: error.message };
  redirect(`/inquiries/${data}`);
}

const aiOff = { error: "AI analysis is switched off. Add OPENAI_API_KEY and OPENAI_MODEL to turn it on." };
const aiFailed = (e: unknown) => { console.error("AI analysis failed:", e); return { error: "The AI service didn't return an analysis. Nothing was saved. Try again in a minute." }; };

export async function runAnalysis(_: FormState, f: FormData): Promise<FormState> {
  await requireUser();
  if (!aiReady()) return aiOff;
  const id = String(f.get("listing_id")), supabase = await db();
  const [{ data: cards }, { data: details }] = await Promise.all([
    supabase.rpc("listing_cards", { p_ids: [id] }), supabase.from("listing_details").select("*").eq("listing_id", id).maybeSingle(),
  ]);
  if (!cards?.length || !details) return { error: "Shortlist this opportunity to analyse it." };
  const claim = await supabase.rpc("claim_ai_run");
  if (claim.error) return { error: claim.error.message };
  try {
    const content = await analyseListing(cards[0] as Card, details as Details);
    const { error } = await supabase.from("ai_reports").insert({ listing_id: id, model: process.env.OPENAI_MODEL, content });
    if (error) throw error;
  } catch (e) { return aiFailed(e); }
  revalidatePath("/", "layout");
  return { ok: "Analysis ready." };
}

export async function runComparison(_: FormState, f: FormData): Promise<FormState> {
  await requireUser("investor");
  if (!aiReady()) return aiOff;
  const id = String(f.get("session_id")), supabase = await db();
  const { data: picks } = await supabase.from("investor_selections").select("listing_id").eq("session_id", id).order("slot");
  const ids = (picks ?? []).map((p) => p.listing_id);
  const [{ data: cards }, { data: details }] = await Promise.all([
    supabase.rpc("listing_cards", { p_ids: ids }), supabase.from("listing_details").select("*").in("listing_id", ids),
  ]);
  if ((cards?.length ?? 0) < 2) return { error: "There need to be at least two available picks to compare." };
  const claim = await supabase.rpc("claim_ai_run");
  if (claim.error) return { error: claim.error.message };
  try {
    const content = await compareListings((cards as Card[]).map((card) => ({ card, details: ((details ?? []) as Details[]).find((d) => d.listing_id === card.id) ?? null })));
    const { error } = await supabase.from("ai_reports").insert({ session_id: id, model: process.env.OPENAI_MODEL, content });
    if (error) throw error;
  } catch (e) { return aiFailed(e); }
  revalidatePath("/", "layout");
  return { ok: "Comparison ready." };
}
