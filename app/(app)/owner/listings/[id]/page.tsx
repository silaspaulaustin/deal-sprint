import { notFound } from "next/navigation";
import { submitListing } from "@/app/actions/listings";
import { DocumentList, UploadDocument } from "@/components/documents";
import { ActionForm } from "@/components/form";
import { ListingForm } from "@/components/listing-form";
import { Bullets } from "@/components/reports";
import { Page, Status } from "@/components/ui";
import { automaticChecks } from "@/lib/checks";
import { db, requireUser } from "@/lib/supabase/server";
import type { Card, Details, Doc, Listing } from "@/lib/types";

export default async function EditListing({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("owner"), { id } = await params, supabase = await db();
  const [{ data: l }, { data: d }, { data: docs }, { data: cards }, { data: contact }] = await Promise.all([
    supabase.from("listings").select("*").eq("id", id).maybeSingle(), supabase.from("listing_details").select("*").eq("listing_id", id).maybeSingle(),
    supabase.from("listing_documents").select("*").eq("listing_id", id).order("created_at"), supabase.rpc("listing_cards", { p_ids: [id] }), supabase.from("listing_contacts").select("*").eq("listing_id", id).maybeSingle(),
  ]);
  if (!l || !cards?.length) notFound();
  const listing = l as Listing, open = ["draft", "rejected"].includes(listing.status), editable = open || listing.status === "pending";
  const checks = automaticChecks(cards[0] as Card, d as Details);
  return (
    <Page title={listing.name} action={<Status value={listing.status} />}>
      {listing.review_note && <p className="mb-8 max-w-3xl rounded-md bg-red/10 p-4 text-red"><b>Note from our team:</b> {listing.review_note}</p>}
      <div className="grid gap-12 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 max-w-3xl">
          {listing.status !== "removed" && <ListingForm key={listing.updated_at} value={{ ...listing, ...(d as Details), ...contact }} />}
          <section className="mt-12"><h2>Documents</h2><p className="hint mb-3">Private. Our review team can open them, and so can investors you choose to share them with.</p>
            {docs?.length ? <DocumentList docs={docs as Doc[]} canDelete={editable} /> : <p className="text-soft">Add at least one document, such as a pitch deck, before you send this for review.</p>}
            {editable ? <UploadDocument listingId={id} ownerId={user.id} /> : listing.status === "approved" && <p className="hint mt-3">Save the listing as a draft to change its documents.</p>}</section>
          {open && <section className="mt-12 rounded-lg bg-mist p-6"><h2>Ready?</h2><p className="mb-4 mt-1">Save your changes first. Our team checks every listing before investors see it.</p><ActionForm action={submitListing} hidden={{ id }} submit="Send for review" pendingText="Sending" /></section>}
        </div>
        <aside className="h-fit space-y-5 rounded-lg border border-line p-5"><h2>What investors will question</h2><Bullets title="Look into" items={checks.flags} none="Nothing flagged." /><Bullets title="Missing" items={checks.missing} none="Nothing." /><Bullets title="Likely questions" items={checks.questions} /></aside>
      </div>
    </Page>
  );
}
