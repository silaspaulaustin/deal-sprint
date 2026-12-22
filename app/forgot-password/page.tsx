import Link from "next/link";
import { requestReset } from "@/app/actions/account";
import { ActionForm } from "@/components/form";
import { Logo } from "@/components/ui";

export const metadata = { title: "Forgot password" };
export default async function ForgotPassword({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-10"><Logo />
      <h1 className="mb-3 mt-10">Forgot your password?</h1>
      <p className="mb-6 text-soft">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      {link && <p className="mb-5 rounded-md bg-amber-tint p-3 text-amber">That link has expired or was opened in a different browser. Ask for a new one and open it on this device, in this browser.</p>}
      <ActionForm action={requestReset} submit="Send link" pendingText="Sending" className="space-y-5">
        <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="email" required /></label>
      </ActionForm>
      <p className="mt-8"><Link className="link" href="/login">Back to sign in</Link></p>
    </main>
  );
}
