"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, homeFor, requireUser } from "@/lib/supabase/server";
import type { FormState, Role } from "@/lib/types";
import { categories, regions, stages, types } from "@/lib/options";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const parsed = z.object({
    full_name: z.string().min(2, "Enter your name.").max(120),
    email: z.email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters for your password."),
    role: z.enum(["investor", "owner"], "Choose how you will use Deal Sprint."),
    agree: z.literal("on", "Accept the terms and privacy policy to continue."),
  }).safeParse(Object.fromEntries(f));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, role, full_name } = parsed.data;
  const { data, error } = await (await db()).auth.signUp({
    email, password,
    options: { data: { role, full_name }, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
  });
  if (error) return { error: error.message };
  if (!data.session) return { ok: "Check your email and open the link to finish signing up." };
  redirect(role === "owner" ? "/owner/profile" : "/preferences");
}

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.auth.signInWithPassword({ email: text(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: error.code === "email_not_confirmed" ? "Open the link in your confirmation email first." : "That email and password don't match." };
  const { data: p } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
  redirect(homeFor((p?.role ?? "investor") as Role));
}

export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const email = z.email().safeParse(text(f, "email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const { error } = await (await db()).auth.resetPasswordForEmail(email.data, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/reset` });
  // Same answer either way, so nobody can use this form to find out who has an account.
  if (error) console.error("Password reset email failed:", error.code, error.message);
  return { ok: "If that address has an account, a link is on its way. Nothing after a few minutes? Check your spam folder, then try again." };
}

export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireUser();
  const password = String(f.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters for your password." };
  if (password !== f.get("repeat")) return { error: "The two passwords don't match." };
  const { auth } = await db();
  const { error } = await auth.updateUser({ password });
  if (error) return { error: error.message };
  await auth.signOut({ scope: "others" });
  redirect(homeFor(user.role));
}

export async function signOut() {
  await (await db()).auth.signOut();
  redirect("/");
}

export async function savePreferences(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireUser("investor");
  const only = (k: string, allowed: string[]) => f.getAll(k).map(String).filter((v) => allowed.includes(v));
  const budget = text(f, "budget_max");
  if (budget && !(Number(budget) > 0)) return { error: "Enter your budget as a number above 0, or leave it empty." };
  const supabase = await db();
  const results = await Promise.all([
    supabase.from("investor_preferences").update({
      opportunity_types: only("opportunity_types", Object.keys(types)), categories: only("categories", categories),
      regions: only("regions", regions), stages: only("stages", Object.keys(stages)),
      risk: ["low", "medium", "high"].includes(text(f, "risk")) ? text(f, "risk") : null,
      budget_max: budget ? Number(budget) : null, interests: text(f, "interests").slice(0, 500), updated_at: new Date().toISOString(),
    }).eq("user_id", user.id),
    supabase.from("profiles").update({ full_name: text(f, "full_name").slice(0, 120) }).eq("id", user.id),
    supabase.from("investor_profiles").update({ bio: text(f, "bio").slice(0, 1000), location: text(f, "location").slice(0, 120) }).eq("user_id", user.id),
  ]);
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: failed.error.message };
  revalidatePath("/", "layout");
  return { ok: "Preferences saved. They apply to your next sprint." };
}

export async function saveOwnerProfile(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireUser("owner");
  const website = text(f, "website");
  if (!text(f, "company_name")) return { error: "Enter your company name." };
  if (website && !/^https?:\/\//i.test(website)) return { error: "Start your website address with https://" };
  const supabase = await db();
  const { error } = await supabase.from("owner_profiles").update({ company_name: text(f, "company_name").slice(0, 160), bio: text(f, "bio").slice(0, 2000), website }).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/owner", "layout");
  return { ok: "Profile saved." };
}

export async function markNotificationsRead() {
  const user = await requireUser();
  await (await db()).from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
}
