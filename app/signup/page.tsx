import Link from "next/link";
import { signUp } from "@/app/actions/account";
import { ActionForm } from "@/components/form";
import { Logo } from "@/components/ui";

export const metadata = { title: "Create account" };
export default async function Signup({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const owner = (await searchParams).role === "owner";
  return (
    <main className="mx-auto max-w-md px-5 py-10"><Logo />
      <h1 className="mb-6 mt-10">Create your account</h1>
      <ActionForm action={signUp} submit="Create account" pendingText="Creating account" className="space-y-5">
        <fieldset><legend className="label">I want to</legend><div className="grid gap-2 sm:grid-cols-2">
          <label className="choice"><input type="radio" name="role" value="investor" defaultChecked={!owner} /> Find deals</label>
          <label className="choice"><input type="radio" name="role" value="owner" defaultChecked={owner} /> Raise money</label>
        </div></fieldset>
        <label className="block"><span className="label">Full name</span><input className="field" name="full_name" autoComplete="name" required /></label>
        <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="email" required /></label>
        <label className="block"><span className="label">Password</span><input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required /><span className="hint">At least 8 characters</span></label>
        <label className="flex gap-3"><input type="checkbox" name="agree" required className="mt-1 size-4 shrink-0 accent-emerald" /><span>I accept the <Link className="link" href="/terms" target="_blank">terms</Link> and the <Link className="link" href="/privacy" target="_blank">privacy policy</Link>.</span></label>
      </ActionForm>
      <p className="mt-8">Already have an account? <Link className="link" href="/login">Sign in</Link></p>
    </main>
  );
}
