import Link from "next/link";
import { setDistribution } from "@/app/actions/admin";
import { ActionForm } from "@/components/form";
import { DemoTag, Empty, Page, Status } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { statuses } from "@/lib/options";
import type { Listing } from "@/lib/types";

export const metadata = { title: "Listings" };
export default async function AdminListings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser("admin");
  const { status } = await searchParams, picked = status && status in statuses ? status : null;
  const q = (await db()).from("listings").select("*");
  const { data } = await (picked ? q.eq("status", picked) : q).order("updated_at", { ascending: false }).limit(200);
  return (
    <Page title="Listings" intro="Priority listings are dealt first. Paused listings stay out of new weekly sets.">
      <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-4">{[["", "All"], ...Object.entries(statuses)].map(([v, l]) => <Link key={v} href={v ? `?status=${v}` : "?"} className={(picked ?? "") === v ? "font-bold text-navy" : "link"}>{l}</Link>)}</nav>
      {data?.length ? <ul className="divide-y divide-line border-y border-line">{(data as Listing[]).map((l) => (
        <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="space-x-2"><Link className="link" href={`/admin/listings/${l.id}`}>{l.name}</Link><Status value={l.status} /><DemoTag show={l.is_demo} /></div>
          {l.status === "approved" && <ActionForm action={setDistribution} hidden={{ id: l.id }} submit="Set" tone="btn-quiet" className="flex flex-wrap items-center gap-2"><select key={l.distribution} name="mode" aria-label={`Distribution for ${l.name}`} defaultValue={l.distribution} className="field !w-auto"><option value="normal">Normal</option><option value="priority">Priority</option><option value="paused">Paused</option></select></ActionForm>}
        </li>))}</ul> : <Empty>No listings with this status.</Empty>}
    </Page>
  );
}
