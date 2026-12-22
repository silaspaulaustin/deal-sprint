import Link from "next/link";
import { markNotificationsRead } from "@/app/actions/account";
import { Empty, Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { day } from "@/lib/options";

export const metadata = { title: "Notifications" };
export default async function Notifications() {
  await requireUser();
  const { data } = await (await db()).from("notifications").select("*").order("id", { ascending: false }).limit(50);
  return (
    <Page title="Notifications" action={data?.some((n) => !n.read_at) && <form action={markNotificationsRead}><button className="btn-quiet">Mark all as read</button></form>}>
      {data?.length ? <ul className="divide-y divide-line border-y border-line">{data.map((n) => <li key={n.id} className="flex justify-between gap-4 py-3"><Link href={n.link || "#"} className={n.read_at ? "text-soft underline" : "link"}>{n.title}</Link><span className="shrink-0 text-soft">{day(n.created_at)}</span></li>)}</ul> : <Empty>You have no notifications.</Empty>}
    </Page>
  );
}
