import Link from "next/link";
import { notFound } from "next/navigation";
import { runAnalysis, sendInquiry, toggleSaved } from "@/app/actions/investor";
import { DocumentList } from "@/components/documents";
import { ActionForm } from "@/components/form";
import { AiOff, AiReport, Bullets } from "@/components/reports";
import { DemoTag, ListingFacts, Page } from "@/components/ui";
import { aiReady, type ListingReport } from "@/lib/ai";
import { automaticChecks } from "@/lib/checks";
import { db, requireUser } from "@/lib/supabase/server";
import { money } from "@/lib/options";
import type { Card, Details, Doc } from "@/lib/types";

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("investor");
  const { id } = await params, supabase = await db();
  const [{ data: cards }, { data: d }, { data: docs }, { data: saved }, { data: inquiry }, { data: reports }] = await Promise.all([
    supabase.rpc("listing_cards", { p_ids: [id] }),
    supabase.from("listing_details").select("*").eq("listing_id", id).maybeSingle(),
    supabase.from("listing_documents").select("*").eq("listing_id", id),
    supabase.from("saved_opportunities").select("listing_id").eq("listing_id", id).maybeSingle(),
    supabase.from("inquiries").select("id").eq("listing_id", id).maybeSingle(),
    supabase.from("ai_reports").select("content").eq("listing_id", id).order("created_at", { ascending: false }).limit(1),
  ]);
  const card = (cards as Card[] | null)?.[0];
  if (!card) notFound();
  const details = d as Details | null, checks = automaticChecks(card, details);
  const report = reports?.[0]?.content as ListingReport | undefined;
  return (
    <Page title={card.name} action={<div className="flex items-center gap-3"><DemoTag show={card.is_demo} /><form action={toggleSaved.bind(null, id, Boolean(saved))}><button className="btn-quiet">{saved ? "Remove from saved" : "Save"}</button></form></div>}>
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-9">
          {!details ? <p className="rounded-md bg-mist p-5">Full details, documents and messages open only for opportunities you shortlisted in a sprint. This one is a summary for your records.</p> : <>
            <section><h2 className="mb-2">About the opportunity</h2><p className="max-w-prose whitespace-pre-wrap">{details.description}</p></section>
            <section><h2 className="mb-2">Use of funds</h2><p className="max-w-prose whitespace-pre-wrap">{details.use_of_funds}</p></section>
            <section><h2 className="mb-2">Growth plan</h2><p className="max-w-prose whitespace-pre-wrap">{details.growth_plan || "The owner hasn't provided one."}</p></section>
            <section><h2 className="mb-2">Ownership and valuation</h2><p className="max-w-prose whitespace-pre-wrap">{details.ownership}</p>
              <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3"><div><dt className="text-soft">Stated valuation</dt><dd className="text-lg font-bold">{money(details.valuation)}</dd></div><div><dt className="text-soft">Projected revenue, next year</dt><dd className="text-lg font-bold">{money(details.projected_revenue)}</dd></div></dl>
              <p className="hint mt-2">These are the owner&apos;s estimates. Nobody has verified them, and projections often don&apos;t come true.</p></section>
            <section className="space-y-5 border-t border-line pt-7"><div><h2>Automatic checks</h2><p className="hint">Calculated from the listing&apos;s own numbers.</p></div>
              <Bullets title="Look into" items={checks.flags} none="Nothing flagged. That isn't a sign of quality." /><Bullets title="Missing" items={checks.missing} none="All the basics are filled in." /><Bullets title="Questions to ask" items={checks.questions} /></section>
            <section className="border-t border-line pt-7"><h2 className="mb-3">AI analysis</h2>
              {report && <AiReport report={report} />}
              {aiReady() ? <ActionForm action={runAnalysis} hidden={{ listing_id: id }} submit={report ? "Analyse again" : "Analyse with AI"} pendingText="Analysing" tone="btn-quiet" /> : <AiOff />}</section>
            <section className="border-t border-line pt-7"><h2 className="mb-3">Documents</h2>
              {docs?.length ? <DocumentList docs={docs as Doc[]} /> : <p className="text-soft">{card.document_count ? `The owner has ${card.document_count} private ${card.document_count === 1 ? "document" : "documents"}. Ask for access with a message.` : "The owner hasn't uploaded any documents."}</p>}</section>
            <section className="border-t border-line pt-7"><h2 className="mb-3">Contact the owner</h2>
              {inquiry ? <Link className="btn" href={`/inquiries/${inquiry.id}`}>Open your conversation</Link>
                : !card.owner_verified ? <p className="rounded-md bg-amber-tint p-4 text-amber">Messages open once our team has verified this owner.</p>
                : <ActionForm action={sendInquiry} hidden={{ listing_id: id }} submit="Send message" pendingText="Sending" className="max-w-prose space-y-4">
                    <label className="block"><span className="label">What do you need?</span><select name="kind" className="field"><option value="message">Ask a question</option><option value="documents">Request documents</option><option value="call">Arrange a call</option></select></label>
                    <label className="block"><span className="label">Message</span><textarea name="body" rows={5} maxLength={3000} required className="field" /><span className="hint">The owner sees your name, not your email address.</span></label>
                  </ActionForm>}</section>
          </>}
        </div>
        <aside className="h-fit rounded-lg border border-line p-5"><ListingFacts card={card} /></aside>
      </div>
    </Page>
  );
}
