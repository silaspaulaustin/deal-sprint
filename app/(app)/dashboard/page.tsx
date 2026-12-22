import Link from "next/link";
import { Empty, Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day, progress, stages, types } from "@/lib/options";
import type { Card, Overview } from "@/lib/types";

export const metadata = { title: "Dashboard" };
export default async function Dashboard() {
  const user = await requireUser("investor");
  const supabase = await db();
  const { data: o, error } = await supabase.rpc("sprint_overview");
  if (error) throw new Error(error.message);
  const { week_start, next_week_start, available, session } = o as Overview;
  const [{ data: sessions }, { data: saved }, { data: inquiries }, { data: recent }, { data: prefs }] = await Promise.all([
    supabase.from("weekly_sessions").select("id,week_start,submitted_at,listing_count").order("week_start", { ascending: false }).limit(8),
    supabase.from("saved_opportunities").select("listing_id,status").order("created_at", { ascending: false }).order("listing_id").limit(5),
    supabase.rpc("my_inquiries"), supabase.rpc("recent_listings"),
    supabase.from("investor_preferences").select("*").eq("user_id", user.id).single(),
  ]);
  const sessionIds = (sessions ?? []).map((s) => s.id);
  const [{ data: cards }, { data: picks }, { data: seen }] = await Promise.all([
    supabase.rpc("listing_cards", { p_ids: (saved ?? []).map((s) => s.listing_id) }),
    supabase.from("investor_selections").select("session_id").in("session_id", sessionIds),
    supabase.from("weekly_allocations").select("session_id,reviewed_at").in("session_id", sessionIds),
  ]);
  const name = new Map(((cards ?? []) as Card[]).map((c) => [c.id, c.name]));
  const active = session && !session.submitted_at;
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = new Date(Date.parse(week_start) - (7 - i) * 7 * 864e5).toISOString().slice(0, 10);
    const s = sessions?.find((x) => x.week_start === start);
    return { start, s, picks: picks?.filter((p) => p.session_id === s?.id).length ?? 0, seen: seen?.filter((a) => a.session_id === s?.id && a.reviewed_at).length ?? 0 };
  });
  const chosen = [...(prefs?.categories ?? []), ...(prefs?.opportunity_types ?? []).map((t: string) => types[t]), ...(prefs?.regions ?? []), ...(prefs?.stages ?? []).map((s: string) => `${stages[s]} stage`)];

  return (
    <Page title={user.full_name ? `Welcome, ${user.full_name}` : "Dashboard"}>
      <section className="rounded-lg bg-navy p-6 text-white sm:p-8">
        {active ? <><h2 className="text-2xl text-white">Your sprint is running</h2><p className="mt-2 text-[#c5d2e3]">{session.picks.length} of 3 picked, {session.reviewed.length} of {session.listing_count} reviewed. It ends at <Clock at={session.ends_at} /> UTC.</p><Link href="/sprint-live" className="btn mt-5">Go back to your sprint</Link></>
          : session ? <><h2 className="text-2xl text-white">This week&apos;s sprint is done</h2><p className="mt-2 text-[#c5d2e3]">You picked {session.picks.length} of {session.listing_count}. The next set opens {day(next_week_start)}.</p><Link href={`/sprint/${session.id}`} className="btn mt-5">Compare your picks</Link></>
          : available ? <><h2 className="text-2xl text-white">{available} {available === 1 ? "opportunity is" : "opportunities are"} ready for you</h2><p className="mt-2 text-[#c5d2e3]">Set aside 10 minutes and choose the 3 worth a closer look. This set closes {day(next_week_start)}.</p><Link href="/sprint" className="btn mt-5">Go to this week&apos;s sprint</Link></>
          : <><h2 className="text-2xl text-white">No new opportunities this week</h2><p className="mt-2 text-[#c5d2e3]">Nothing approved fits your budget yet, or you have seen everything available. A wider budget in Preferences may help.</p></>}
      </section>

      <section className="mt-10"><h2>Your last 8 weeks</h2>
        <ol className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {weeks.map((w) => (
            <li key={w.start} className={`rounded-md border p-3 ${w.s ? "border-emerald/40 bg-emerald-tint" : "border-line"}`}>
              <p className="text-sm text-soft">{day(w.start).replace(/, \d+$/, "")}</p>
              <p className="mt-2 text-sm">{w.s ? <><b className="text-navy">{w.picks} picked</b><br />{w.seen} of {w.s.listing_count} seen</> : <span className="text-soft">No sprint</span>}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section><h2 className="mb-3">Saved opportunities</h2>
          {saved?.length ? <ul className="divide-y divide-line border-y border-line">{saved.map((s) => <li key={s.listing_id} className="flex justify-between gap-3 py-3"><Link className="link" href={`/listing/${s.listing_id}`}>{name.get(s.listing_id) ?? "Not available right now"}</Link><span className="text-soft">{progress[s.status]}</span></li>)}</ul> : <Empty>Your picks and anything you save will appear here.</Empty>}
        </section>
        <section><h2 className="mb-3">Messages</h2>
          {inquiries?.length ? <ul className="divide-y divide-line border-y border-line">{(inquiries as { id: string; listing_name: string; last_message: string }[]).slice(0, 5).map((i) => <li key={i.id} className="py-3"><Link className="link" href={`/inquiries/${i.id}`}>{i.listing_name}</Link><p className="truncate text-soft">{i.last_message}</p></li>)}</ul> : <Empty>Once you shortlist an opportunity, you can message its owner.</Empty>}
        </section>
        <section><h2 className="mb-3">Recently approved</h2>
          {recent?.length ? <ul className="divide-y divide-line border-y border-line">{(recent as { name: string; category: string; region: string }[]).map((r, i) => <li key={i} className="flex justify-between gap-3 py-3"><span className="font-semibold">{r.name}</span><span className="text-right text-soft">{r.category}, {r.region}</span></li>)}</ul> : <Empty>No listings have been approved yet.</Empty>}
        </section>
        <section><h2 className="mb-3">Your preferences</h2>
          {chosen.length ? <p>{chosen.join(", ")}</p> : <Empty>You have no preferences yet, so your set is drawn from every category.</Empty>}
          <Link className="link mt-3 inline-block" href="/preferences">Change preferences</Link>
        </section>
      </div>
    </Page>
  );
}
function Clock({ at }: { at: string }) { return <time dateTime={at}>{new Date(at).toISOString().slice(11, 16)}</time>; }
