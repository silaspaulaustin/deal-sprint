import Link from "next/link";
import { notFound } from "next/navigation";
import { replyInquiry, shareDocuments } from "@/app/actions/listings";
import { ActionForm } from "@/components/form";
import { Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day } from "@/lib/options";

const kinds: Record<string, string> = { documents: "Document request", call: "Call request" };
export default async function Inquiry({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(), { id } = await params, supabase = await db();
  const [{ data: list }, { data: messages }] = await Promise.all([supabase.rpc("my_inquiries"), supabase.from("inquiry_messages").select("*").eq("inquiry_id", id).order("id")]);
  const i = (list as { id: string; listing_id: string; listing_name: string; other_name: string; documents_shared: boolean }[] | null)?.find((x) => x.id === id);
  if (!i) notFound();
  const owner = user.role === "owner";
  return (
    <Page title={i.listing_name} intro={<>Conversation with {i.other_name}. <Link className="link" href={owner ? `/owner/listings/${i.listing_id}` : `/listing/${i.listing_id}`}>Open the listing</Link></>}>
      <div className="max-w-2xl">
        <ol className="space-y-4">{(messages ?? []).map((m) => { const mine = m.sender_id === user.id; return (
          <li key={m.id} className={`max-w-[85%] rounded-lg p-4 ${mine ? "ml-auto bg-emerald-tint" : "bg-mist"}`}>
            <p className="text-sm text-soft">{mine ? "You" : i.other_name}, {day(m.created_at)}{kinds[m.kind] && <b className="ml-2 text-navy">{kinds[m.kind]}</b>}</p><p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>
          </li>); })}</ol>
        {owner && <div className="mt-6 rounded-md border border-line p-4"><p className="mb-3">{i.documents_shared ? "This investor can open your documents for this listing." : "This investor can't open your documents. Share them only when you're comfortable."}</p>
          <ActionForm action={shareDocuments} hidden={{ id, shared: i.documents_shared ? "0" : "1" }} submit={i.documents_shared ? "Stop sharing documents" : "Share documents"} tone="btn-quiet" /></div>}
        <ActionForm key={messages?.length} action={replyInquiry} hidden={{ id }} submit="Send reply" pendingText="Sending" className="mt-6 space-y-3"><label className="block"><span className="label">Reply</span><textarea name="body" rows={4} maxLength={3000} required className="field" /></label></ActionForm>
        <p className="hint mt-6">Never send money or bank details because of a message here. Do your own checks and get professional advice first.</p>
      </div>
    </Page>
  );
}
