import Link from "next/link";
import { Empty, Page, Status } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";

export const metadata = { title: "My listings" };
export default async function Owner() {
  const user = await requireUser("owner"), supabase = await db();
  const [{ data: listings }, { data: stats }, { data: profile }] = await Promise.all([
    supabase.from("listings").select("*").order("updated_at", { ascending: false }), supabase.rpc("my_listing_stats"), supabase.from("owner_profiles").select("*").eq("user_id", user.id).single(),
  ]);
  const total = (k: string) => Object.values((stats ?? {}) as Record<string, Record<string, number>>).reduce((n, s) => n + s[k], 0);
  return (
    <Page title="My listings" action={<Link className="btn" href="/owner/listings/new">New listing</Link>}>
      {!profile?.company_name ? <p className="mb-6 rounded-md bg-amber-tint p-4 text-amber">Add your company name in your <Link className="underline" href="/owner/profile">company profile</Link> before you send a listing for review.</p>
        : !profile.verified && <p className="mb-6 rounded-md bg-amber-tint p-4 text-amber">Your company isn&apos;t verified yet. Investors can see your approved listings but can&apos;t message you until our team has checked your company.</p>}
      <p className="mb-6 text-lg"><b>{total("views")}</b> investor views, <b>{total("picks")}</b> shortlists, <b>{total("inquiries")}</b> conversations</p>
      {listings?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[36rem] text-left"><thead className="text-soft"><tr>{["Listing", "Status", "Views", "Shortlists", "Conversations"].map((h) => <th key={h} className="py-2 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>{(listings as Listing[]).map((l) => <tr key={l.id} className="border-t border-line"><td className="py-3 pr-4"><Link className="link" href={`/owner/listings/${l.id}`}>{l.name}</Link></td><td className="pr-4"><Status value={l.status} /></td>{["views", "picks", "inquiries"].map((k) => <td key={k} className="pr-4">{stats?.[l.id]?.[k] ?? 0}</td>)}</tr>)}</tbody></table></div>
        : <Empty>Create your first listing. You can save a draft and finish it later.</Empty>}
    </Page>
  );
}
