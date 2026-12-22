import Link from "next/link";
import { notFound } from "next/navigation";
import { runComparison } from "@/app/actions/investor";
import { ActionForm } from "@/components/form";
import { AiNote, AiOff } from "@/components/reports";
import { Empty, Page, Revenue, Trust } from "@/components/ui";
import { aiReady, type ComparisonReport } from "@/lib/ai";
import { automaticChecks } from "@/lib/checks";
import { db, requireUser } from "@/lib/supabase/server";
import { day, money, riskLevels, stages, types } from "@/lib/options";
import type { Card, Details } from "@/lib/types";

export const metadata = { title: "Compare picks" };
export default async function Compare({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("investor");
  const { id } = await params, supabase = await db();
  const { data: s } = await supabase.from("weekly_sessions").select("*").eq("id", id).maybeSingle();
  if (!s?.submitted_at) notFound();
  const { data: picks } = await supabase.from("investor_selections").select("listing_id").eq("session_id", id).order("slot");
  const ids = (picks ?? []).map((p) => p.listing_id);
  const [{ data: c }, { data: d }, { data: reports }] = await Promise.all([
    supabase.rpc("listing_cards", { p_ids: ids }), supabase.from("listing_details").select("*").in("listing_id", ids),
    supabase.from("ai_reports").select("content,created_at").eq("session_id", id).order("created_at", { ascending: false }).limit(1),
  ]);
  const items = ((c ?? []) as Card[]).map((card) => { const det = ((d ?? []) as Details[]).find((x) => x.listing_id === card.id) ?? null; return { card, d: det, checks: automaticChecks(card, det) }; });
  const report = reports?.[0]?.content as ComparisonReport | undefined;
  type Item = (typeof items)[number];
  const rows: [string, (i: Item) => React.ReactNode][] = [
    ["Type", (i) => `${types[i.card.opportunity_type]}, ${i.card.category.toLowerCase()}`],
    ["Location", (i) => `${i.card.city}, ${i.card.region}`],
    ["Raising", (i) => <b className="text-lg">{money(i.card.funding_amount)}</b>],
    ["Minimum", (i) => money(i.card.min_investment)],
    ["Revenue", (i) => <Revenue card={i.card} />],
    ["Valuation", (i) => <>{money(i.d?.valuation)} {i.d?.valuation && <Trust ok={false} yes="" no="Owner's claim" />}</>],
    ["Stage", (i) => stages[i.card.stage]], ["Risk", (i) => riskLevels[i.card.risk_level]],
    ["Owner", (i) => <>{i.card.company_name} <Trust ok={i.card.owner_verified} yes="Verified" no="Not verified" /></>],
    ["Look into", (i) => i.checks.flags.length ? <ul className="list-disc space-y-1 pl-4">{i.checks.flags.map((f) => <li key={f}>{f}</li>)}</ul> : "Nothing flagged by our checks"],
    ["Missing", (i) => i.checks.missing.join(", ") || "Nothing"],
  ];
  return (
    <Page title="Compare your picks" intro={`From the week of ${day(s.week_start)}. Figures are the owner's own unless marked verified.`}>
      {items.length < ids.length && <p className="mb-5 rounded-md bg-amber-tint p-4 text-amber">{ids.length - items.length} of your picks can&apos;t be shown right now. The owner may be editing it, or it was taken down.</p>}
      {items.length === 0 ? <Empty>There&apos;s nothing to compare for this week.</Empty> : <>
        <div tabIndex={0} role="region" aria-label="Comparison table" className="overflow-x-auto"><table className="w-full min-w-[44rem] table-fixed text-left align-top">
          <thead><tr><td className="w-28" />{items.map((i) => <th key={i.card.id} scope="col" className="p-3 align-bottom text-lg"><Link className="link" href={`/listing/${i.card.id}`}>{i.card.name}</Link></th>)}</tr></thead>
          <tbody>{rows.map(([label, cell]) => <tr key={label} className="border-t border-line align-top"><th scope="row" className="py-3 font-normal text-soft">{label}</th>{items.map((i) => <td key={i.card.id} className="p-3">{cell(i)}</td>)}</tr>)}</tbody>
        </table></div>
        <section className="mt-10 max-w-3xl"><h2 className="mb-3">AI comparison</h2>
          {report && <div className="mb-5"><AiNote /><p className="mb-4">{report.overview}</p>{report.listings.map((l) => <div key={l.name} className="border-t border-line py-4"><h3>{l.name}</h3><p>{l.stands_out}</p><p className="mt-1"><b>Main concern:</b> {l.main_concern}</p><p className="mt-1"><b>Ask first:</b> {l.first_question}</p></div>)}</div>}
          {aiReady() ? <ActionForm action={runComparison} hidden={{ session_id: id }} submit={report ? "Compare again" : "Compare with AI"} pendingText="Comparing" tone="btn-quiet" /> : <AiOff />}
        </section>
      </>}
    </Page>
  );
}
