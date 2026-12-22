import { notFound } from "next/navigation";
import { reviewListing, verify } from "@/app/actions/admin";
import { DocumentList } from "@/components/documents";
import { ActionForm } from "@/components/form";
import { Bullets } from "@/components/reports";
import { ListingFacts, Page, Status } from "@/components/ui";
import { automaticChecks } from "@/lib/checks";
import { db, requireUser } from "@/lib/supabase/server";
import { money } from "@/lib/options";
import type { Card, Details, Doc, Listing } from "@/lib/types";

export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("admin");
  const { id } = await params, supabase = await db();
  const [{ data: l }, { data: det }, { data: docs }, { data: cards }, { data: contact }] = await Promise.all([
    supabase.from("listings").select("*").eq("id", id).maybeSingle(), supabase.from("listing_details").select("*").eq("listing_id", id).maybeSingle(),
    supabase.from("listing_documents").select("*").eq("listing_id", id), supabase.rpc("listing_cards", { p_ids: [id] }), supabase.from("listing_contacts").select("*").eq("listing_id", id).maybeSingle(),
  ]);
  if (!l || !cards?.length) notFound();
  const listing = l as Listing, card = cards[0] as Card, d = det as Details, checks = automaticChecks(card, d);
  const { data: owner } = await supabase.from("owner_profiles").select("website,bio").eq("user_id", listing.owner_id).single();
  const decide = (decision: string) => ({ id, decision, seen: listing.updated_at });
  const note = (label: string) => <label className="mb-3 block"><span className="label">{label}</span><textarea name="note" rows={2} required className="field" /></label>;
  return (
    <Page title={listing.name} action={<Status value={listing.status} />}>
      <div className="grid gap-10 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-7">
          {([["Full description", d.description], ["Use of funds", d.use_of_funds], ["Growth plan", d.growth_plan], ["Ownership", d.ownership], ["Contact", `${contact?.contact_name}, ${contact?.contact_email}`], ["Valuation and projection", `${money(d.valuation)} valuation. ${money(d.projected_revenue)} projected revenue next year.`], ["Company", `${card.company_name}. ${owner?.website || "No website given."} ${owner?.bio ?? ""}`]] as const).map(([t, v]) => <section key={t}><h2 className="mb-1">{t}</h2><p className="max-w-prose whitespace-pre-wrap break-words">{v || "Not provided"}</p></section>)}
          <section><h2 className="mb-2">Documents</h2>{docs?.length ? <DocumentList docs={docs as Doc[]} /> : <p className="text-soft">None uploaded.</p>}</section>
          <section className="space-y-4"><h2>Automatic checks</h2><Bullets title="Look into" items={checks.flags} none="Nothing flagged." /><Bullets title="Missing" items={checks.missing} none="Nothing." /></section>
        </div>
        <div className="space-y-6">
          <aside className="rounded-lg border border-line p-5"><h2 className="mb-2">Investor card</h2><ListingFacts card={card} /></aside>
          <section className="rounded-lg border border-line p-5"><h2 className="mb-1">Verification</h2><p className="hint mb-4">Only mark something verified after you have checked it yourself, for example against a company register or filed accounts.</p>
            <ActionForm action={verify} hidden={{ subject: "owner", id: listing.owner_id, verified: card.owner_verified ? "0" : "1" }} submit={card.owner_verified ? "Remove owner verification" : "Mark owner as verified"} tone="btn-quiet" className="mb-4 space-y-2"><input name="note" aria-label="How you checked the owner" placeholder="How you checked the owner" className="field" /></ActionForm>
            {listing.annual_revenue != null && <ActionForm action={verify} hidden={{ subject: "revenue", id, verified: listing.revenue_verified ? "0" : "1" }} submit={listing.revenue_verified ? "Remove revenue verification" : "Mark revenue as verified"} tone="btn-quiet" className="space-y-2"><input name="note" aria-label="How you checked the revenue" placeholder="How you checked the revenue" className="field" /></ActionForm>}</section>
          <section className="space-y-6 rounded-lg border border-line p-5"><h2>Decision</h2>
            {listing.status === "pending" && <><ActionForm action={reviewListing} hidden={decide("approved")} submit="Approve listing" pendingText="Approving" /><ActionForm action={reviewListing} hidden={decide("rejected")} submit="Ask for changes" tone="btn-quiet">{note("What the owner should change")}</ActionForm></>}
            {listing.status !== "removed" ? <ActionForm action={reviewListing} hidden={decide("removed")} submit="Remove listing" tone="btn-danger" confirmText="Removing is permanent. The owner can't edit or resubmit it.">{note("Reason for removing it")}</ActionForm> : <p>Removed: {listing.review_note}</p>}</section>
        </div>
      </div>
    </Page>
  );
}
