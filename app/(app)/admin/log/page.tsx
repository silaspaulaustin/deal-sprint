import { Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Activity log" };
export default async function Log() {
  await requireUser("admin");
  const supabase = await db();
  const { data } = await supabase.from("audit_logs").select("*").order("id", { ascending: false }).limit(100);
  const { data: people } = await supabase.from("profiles").select("id,full_name").in("id", [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))]);
  const names = new Map(people?.map((p) => [p.id, p.full_name]));
  return (
    <Page title="Activity log" intro="The last 100 important actions. Entries can't be edited in the app.">
      <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-left"><thead className="text-soft"><tr>{["When (UTC)", "Who", "Action", "Details"].map((h) => <th key={h} className="py-2 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>{(data ?? []).map((r) => <tr key={r.id} className="border-t border-line align-top"><td className="whitespace-nowrap py-2 pr-4">{new Date(r.created_at).toISOString().slice(0, 16).replace("T", " ")}</td><td className="pr-4">{r.actor_id ? names.get(r.actor_id) ?? "Deleted account" : "System"}</td><td className="pr-4 font-semibold">{r.action.replace(".", " ")}</td><td className="break-words text-soft">{Object.entries(r.detail).filter(([, v]) => v !== "").map(([k, v]) => `${k}: ${v}`).join(", ")}</td></tr>)}</tbody></table></div>
    </Page>
  );
}
