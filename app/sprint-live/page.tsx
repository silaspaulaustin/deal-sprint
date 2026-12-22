import { redirect } from "next/navigation";
import { SprintBoard } from "@/components/sprint-board";
import { db, requireUser } from "@/lib/supabase/server";
import type { Card, Overview } from "@/lib/types";

export const metadata = { title: "Sprint in progress" };
export default async function Live() {
  await requireUser("investor");
  const supabase = await db();
  const { data, error } = await supabase.rpc("sprint_overview");
  if (error) throw new Error(error.message);
  const { session } = data as Overview;
  if (!session || session.submitted_at) redirect("/sprint");
  const { data: rows } = await supabase.from("weekly_allocations").select("listing_id").eq("session_id", session.id).order("position");
  const { data: cards } = await supabase.rpc("listing_cards", { p_ids: (rows ?? []).map((r) => r.listing_id) });
  return <SprintBoard session={session} cards={(cards ?? []) as Card[]} />;
}
