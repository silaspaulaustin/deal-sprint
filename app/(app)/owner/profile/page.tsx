import { saveOwnerProfile } from "@/app/actions/account";
import { ActionForm } from "@/components/form";
import { Page, Trust } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Company profile" };
export default async function OwnerProfile() {
  const user = await requireUser("owner");
  const { data: p } = await (await db()).from("owner_profiles").select("*").eq("user_id", user.id).single();
  return (
    <Page title="Company profile" action={<Trust ok={p.verified} yes="Verified" no="Not verified yet" />}>
      <ActionForm action={saveOwnerProfile} submit="Save profile" className="max-w-xl space-y-5">
        <label className="block"><span className="label">Company name</span><input name="company_name" required maxLength={160} defaultValue={p.company_name} className="field" />{p.verified && <span className="hint">Changing the name removes your verified badge until we check it again.</span>}</label>
        <label className="block"><span className="label">Website</span><input name="website" type="url" placeholder="https://" defaultValue={p.website} className="field" /></label>
        <label className="block"><span className="label">About the company</span><textarea name="bio" rows={5} maxLength={2000} defaultValue={p.bio} className="field" /></label>
      </ActionForm>
    </Page>
  );
}
