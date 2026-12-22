import Link from "next/link";
import { redirect } from "next/navigation";
import { startSprint } from "@/app/actions/investor";
import { ActionForm } from "@/components/form";
import { Empty, Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day, money } from "@/lib/options";
import type { Card, Overview } from "@/lib/types";

export const metadata = { title: "Weekly sprint" };
export default async function Sprint() {
  await requireUser("investor");
  const supabase = await db();
  const { data, error } = await supabase.rpc("sprint_overview");
  if (error) throw new Error(error.message);
  const { session, available, next_week_start } = data as Overview;

  if (session && !session.submitted_at) redirect("/sprint-live");
  if (session) {
    const { data: cards } = await supabase.rpc("listing_cards", { p_ids: session.picks });
    const n = session.picks.length;
    return (
      <Page title={n ? `${n} ${n === 1 ? "pick" : "picks"} submitted` : "Sprint finished without picks"}
        intro={`${session.submit_reason === "timeout" ? "Time ran out, so your saved picks were submitted for you. " : ""}You reviewed ${session.reviewed.length} of ${session.listing_count}. Your next set opens ${day(next_week_start)}.`}>
        {n > 0 && <>
          <ol className="divide-y divide-line border-y border-line">
            {(cards as Card[]).map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><h2>{c.name}</h2><p className="text-soft">{c.category}, {c.city}. Raising {money(c.funding_amount)}.</p></div><Link className="btn-quiet" href={`/listing/${c.id}`}>Open details</Link></li>)}
          </ol>
          <p className="my-6 max-w-prose text-soft">Full details are now open, and there&apos;s no timer. A pick isn&apos;t a commitment to invest.</p>
          <Link className="btn" href={`/sprint/${session.id}`}>Compare your picks</Link>
        </>}
      </Page>
    );
  }
  return (
    <Page title="This week's sprint" intro="The clock starts when you press the button, and it can't be paused.">
      {available === 0 ? <Empty>There are no new opportunities for you this week. Try a wider budget in <Link className="link" href="/preferences">Preferences</Link>, or come back {day(next_week_start)}.</Empty> : (
        <div className="max-w-2xl">
          {available < 40 && <p className="mb-6 rounded-md bg-amber-tint p-4 text-amber">Only {available} new approved {available === 1 ? "listing fits" : "listings fit"} you this week, not the usual 40. We never repeat or invent listings to fill the gap. You get one sprint a week, so you can also wait for more to be approved before {day(next_week_start)}.</p>}
          <dl className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line text-center">
            {[[available, "to review"], ["10", "minutes"], ["3", "to pick"]].map(([n, l]) => <div key={l} className="flex flex-col-reverse py-6"><dt className="text-soft">{l}</dt><dd className="text-5xl font-extrabold tracking-tight text-navy">{n}</dd></div>)}
          </dl>
          <ul className="my-6 list-disc space-y-1 pl-5">
            <li>Picks save as you make them. You can swap them until you submit.</li>
            <li>When time runs out, your saved picks are submitted, even if you have fewer than 3.</li>
            <li>If your browser closes, sign in again. The clock keeps running, but your picks are kept.</li>
          </ul>
          <ActionForm action={startSprint} submit="Start the 10 minutes" pendingText="Getting your set ready" />
        </div>
      )}
    </Page>
  );
}
