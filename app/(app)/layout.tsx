import { Header } from "@/components/header";
import { Logo } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { data } = await (await db()).from("notifications").select("id").is("read_at", null).limit(100);
  return <><Header role={user.role} unread={data?.length ?? 0} logo={<Logo />} />{children}</>;
}
