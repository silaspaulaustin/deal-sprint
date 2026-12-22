import Link from "next/link";
import { Empty, Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day } from "@/lib/options";

export const metadata = { title: "Messages" };
type Row = { id: string; listing_name: string; other_name: string; last_message: string; last_message_at: string };
export default async function Inquiries() {
  const user = await requireUser();
  const { data } = await (await db()).rpc("my_inquiries");
  return (
    <Page title="Messages">
      {data?.length ? <ul className="divide-y divide-line border-y border-line">{(data as Row[]).map((i) => <li key={i.id} className="py-4"><div className="flex justify-between gap-3"><Link className="link" href={`/inquiries/${i.id}`}>{i.listing_name}</Link><span className="shrink-0 text-soft">{day(i.last_message_at)}</span></div><p className="truncate"><b>{i.other_name}</b> <span className="text-soft">{i.last_message}</span></p></li>)}</ul>
        : <Empty>{user.role === "owner" ? "When an investor shortlists your listing and writes to you, it appears here." : "Shortlist an opportunity in a sprint, then open it to message the owner."}</Empty>}
    </Page>
  );
}
