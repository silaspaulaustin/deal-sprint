import Link from "next/link";
import { updateSaved } from "@/app/actions/investor";
import { ActionForm } from "@/components/form";
import { Empty, Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day, money, progress } from "@/lib/options";
import type { Card } from "@/lib/types";

export const metadata = { title: "My opportunities" };
export default async function Pipeline() {
  await requireUser("investor");
  const supabase = await db();
  const [{ data: saved }, { data: sessions }] = await Promise.all([
    supabase.from("saved_opportunities").select("*").order("created_at", { ascending: false }).order("listing_id"),
    supabase.from("weekly_sessions").select("id,week_start,submitted_at,listing_count").order("week_start", { ascending: false }),
  ]);
  const done = (sessions ?? []).filter((s) => s.submitted_at);
  const { data: picks } = await supabase.from("investor_selections").select("session_id,listing_id").in("session_id", done.map((s) => s.id));
  const { data } = await supabase.rpc("listing_cards", { p_ids: [...new Set([...(saved ?? []), ...(picks ?? [])].map((x) => x.listing_id))] });
  const cards = new Map(((data ?? []) as Card[]).map((c) => [c.id, c]));
  return (
    <Page title="My opportunities" intro="Everything you picked or saved. Keep track of where each one stands.">
      {saved?.length ? <ul className="divide-y divide-line border-y border-line">
        {saved.map((s) => { const c = cards.get(s.listing_id); return (
          <li key={s.listing_id} className="grid gap-4 py-5 md:grid-cols-2">
            <div>{c ? <><Link className="link text-lg" href={`/listing/${c.id}`}>{c.name}</Link><p className="text-soft">{c.category}, {c.city}. Raising {money(c.funding_amount)}.</p></> : <p className="text-soft">This listing isn&apos;t available right now. The owner may be editing it, or it was taken down.</p>}</div>
            <ActionForm action={updateSaved} hidden={{ listing_id: s.listing_id }} submit="Save" tone="btn-quiet" className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <select aria-label="Status" name="status" defaultValue={s.status} key={s.status} className="field">{Object.entries(progress).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <input aria-label="Private note" name="note" defaultValue={s.note} maxLength={2000} placeholder="Private note" className="field" />
              </div>
            </ActionForm>
          </li>); })}
      </ul> : <Empty>Nothing here yet. Your picks are added after each sprint.</Empty>}
      <h2 className="mb-3 mt-12">Past sprints</h2>
      {done.length ? <ul className="divide-y divide-line border-y border-line">{done.map((s) => { const mine = (picks ?? []).filter((p) => p.session_id === s.id); return <li key={s.id} className="flex flex-wrap justify-between gap-2 py-3"><Link className="link" href={`/sprint/${s.id}`}>Week of {day(s.week_start)}</Link><span className="text-soft">{mine.length ? mine.map((p) => cards.get(p.listing_id)?.name ?? "Unavailable").join(", ") : "No picks"}</span></li>; })}</ul> : <Empty>You haven&apos;t finished a sprint yet.</Empty>}
    </Page>
  );
}
