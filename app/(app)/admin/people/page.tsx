import { setSuspended } from "@/app/actions/admin";
import { ActionForm } from "@/components/form";
import { Page, Trust } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day } from "@/lib/options";

export const metadata = { title: "People" };
const roles: Record<string, string> = { investor: "Investor", owner: "Listing owner", admin: "Administrator" };
export default async function People() {
  const me = await requireUser("admin"), supabase = await db();
  const [{ data: people }, { data: owners }] = await Promise.all([supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(200), supabase.from("owner_profiles").select("user_id,company_name,verified")]);
  return (
    <Page title="People" intro="The 200 newest accounts. Suspending someone cuts off their access at once and keeps their listings out of new weekly sets.">
      <ul className="divide-y divide-line border-y border-line">{(people ?? []).map((p) => { const o = owners?.find((x) => x.user_id === p.id); return (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div><p className="font-semibold">{p.full_name || "No name"} {p.suspended && <span className="tag bg-red/10 text-red">Suspended</span>}</p><p className="text-soft">{roles[p.role]}, {p.email}, joined {day(p.created_at)}</p>{o && <p>{o.company_name || "No company name"} <Trust ok={o.verified} yes="Verified" no="Not verified" /></p>}</div>
          {p.id !== me.id && <ActionForm action={setSuspended} hidden={{ id: p.id, suspended: p.suspended ? "0" : "1" }} submit={p.suspended ? "Restore access" : "Suspend"} tone={p.suspended ? "btn-quiet" : "btn-danger"} confirmText={p.suspended ? undefined : `Suspend ${p.full_name || p.email}?`} />}
        </li>); })}</ul>
    </Page>
  );
}
