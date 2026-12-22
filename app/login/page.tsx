import Link from "next/link";
import { signIn } from "@/app/actions/account";
import { ActionForm } from "@/components/form";
import { Logo } from "@/components/ui";

export const metadata = { title: "Sign in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ confirm?: string }> }) {
  const { confirm } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-10"><Logo />
      <h1 className="mb-6 mt-10">Sign in</h1>
      {confirm && <p className="mb-5 rounded-md bg-amber-tint p-3 text-amber">That confirmation link has expired or was opened in a different browser. If you already confirmed, sign in below.</p>}
      <ActionForm action={signIn} submit="Sign in" pendingText="Signing in" className="space-y-5">
        <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="email" required /></label>
        <label className="block"><span className="label">Password</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
      </ActionForm>
      <p className="mt-6"><Link className="link" href="/forgot-password">Forgot your password?</Link></p>
      <p className="mt-3">New here? <Link className="link" href="/signup">Create an account</Link></p>
    </main>
  );
}
