import { resetPassword } from "@/app/actions/account";
import { ActionForm } from "@/components/form";
import { Logo } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Choose a new password" };
export default async function ResetPassword() {
  await requireUser();
  return (
    <main className="mx-auto max-w-md px-5 py-10"><Logo />
      <h1 className="mb-3 mt-10">Choose a new password</h1>
      <p className="mb-6 text-soft">This signs you out on your other devices.</p>
      <ActionForm action={resetPassword} submit="Save password" className="space-y-5">
        <label className="block"><span className="label">New password</span><input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required /><span className="hint">At least 8 characters</span></label>
        <label className="block"><span className="label">Repeat the new password</span><input className="field" name="repeat" type="password" autoComplete="new-password" minLength={8} required /></label>
      </ActionForm>
    </main>
  );
}
