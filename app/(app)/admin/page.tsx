import Link from "next/link";
import { Empty, Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day, types } from "@/lib/options";
import type { Listing } from "@/lib/types";

export const metadata = { title: "Admin" };
export default async function Admin() {
  await requireUser("admin");
  const supabase = await db();
  const [{ data: s, error }, { data: queue }] = await Promise.all([supabase.rpc("admin_stats"), supabase.from("listings").select("*").eq("status", "pending").order("updated_at")]);
  if (error) throw new Error(error.message);
  return (
    <Page title="Overview">
      {s.live < 40 && <p className="mb-6 rounded-md bg-amber-tint p-4 text-amber">Only {s.live} listings are live. Investors need 40 new ones each week for a full set, so the shortfall will be shown to them.</p>}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
        {[["Live listings", s.live], ["Waiting for review", s.pending], ["Sprints this week", s.sprints], ["Investors", s.investors], ["Listing owners", s.owners], ["New conversations this week", s.inquiries]].map(([l, n]) => <div key={l} className="flex flex-col-reverse justify-end bg-white p-4"><dt className="text-soft">{l}</dt><dd className="text-3xl font-bold text-navy">{n}</dd></div>)}
      </dl>
      <h2 className="mb-3 mt-10">Waiting for review</h2>
      {queue?.length ? <ul className="divide-y divide-line border-y border-line">{(queue as Listing[]).map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-3 py-3"><Link className="link" href={`/admin/listings/${l.id}`}>{l.name}</Link><span className="text-soft">{types[l.opportunity_type]}, sent {day(l.updated_at)}</span></li>)}</ul> : <Empty>The queue is empty.</Empty>}
    </Page>
  );
}
