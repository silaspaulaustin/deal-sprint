import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@/lib/types";

// Talks to the database AS THE SIGNED-IN PERSON, so the database's own rules always apply.
export async function db() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); }
        catch { /* Pages can't set cookies; proxy.ts refreshes them instead. */ }
      },
    },
  });
}

export const currentUser = cache(async () => {
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("id,role,full_name,suspended").eq("id", user.id).maybeSingle();
  return data as { id: string; role: Role; full_name: string; suspended: boolean } | null;
});

export const homeFor = (role: Role) => ({ investor: "/dashboard", owner: "/owner", admin: "/admin" })[role];

// Call at the top of every page. Sends people to the right place if they shouldn't be here.
export async function requireUser(role?: Role) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.suspended) redirect("/suspended");
  if (role && user.role !== role) redirect(homeFor(user.role));
  return user;
}
