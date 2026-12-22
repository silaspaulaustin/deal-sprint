import { savePreferences } from "@/app/actions/account";
import { ActionForm } from "@/components/form";
import { Page } from "@/components/ui";
import { db, requireUser } from "@/lib/supabase/server";
import { categories, regions, riskLevels, stages, types } from "@/lib/options";

export const metadata = { title: "Preferences" };
function Choices({ name, title, options, value }: { name: string; title: string; options: [string, string][]; value: string[] }) {
  return <fieldset><legend className="label">{title}</legend><div className="flex flex-wrap gap-2">{options.map(([v, l]) => <label key={v} className="choice"><input type="checkbox" name={name} value={v} defaultChecked={value.includes(v)} />{l}</label>)}</div></fieldset>;
}
export default async function Preferences() {
  const user = await requireUser("investor"), supabase = await db();
  const [{ data: p }, { data: profile }] = await Promise.all([
    supabase.from("investor_preferences").select("*").eq("user_id", user.id).single(), supabase.from("investor_profiles").select("*").eq("user_id", user.id).single(),
  ]);
  const same = (l: string[]) => l.map((x) => [x, x] as [string, string]);
  return (
    <Page title="Preferences" intro="These decide which listings reach you first. Leave a group empty if you have no preference.">
      <ActionForm action={savePreferences} submit="Save preferences" className="max-w-3xl space-y-8">
        <Choices name="opportunity_types" title="Kind of opportunity" options={Object.entries(types)} value={p.opportunity_types} />
        <Choices name="categories" title="Industries" options={same(categories)} value={p.categories} />
        <Choices name="regions" title="Regions" options={same(regions)} value={p.regions} />
        <Choices name="stages" title="Stages" options={Object.entries(stages)} value={p.stages} />
        <div className="grid gap-6 sm:grid-cols-2">
          <label><span className="label">Risk level</span><select name="risk" defaultValue={p.risk ?? ""} className="field"><option value="">No preference</option>{Object.entries(riskLevels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label><span className="label">Most you would invest in one deal (USD)</span><input name="budget_max" inputMode="numeric" defaultValue={p.budget_max ?? ""} className="field" /><span className="hint">Listings with a higher minimum are left out.</span></label>
        </div>
        <label className="block"><span className="label">Anything else you look for</span><textarea name="interests" rows={3} maxLength={500} defaultValue={p.interests} className="field" /><span className="hint">For your own notes. It doesn&apos;t affect matching yet.</span></label>
        <h2>Your profile</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <label><span className="label">Full name</span><input name="full_name" required defaultValue={user.full_name} className="field" /><span className="hint">Owners see this when you message them.</span></label>
          <label><span className="label">Location</span><input name="location" defaultValue={profile.location} maxLength={120} className="field" /></label>
        </div>
        <label className="block"><span className="label">About you</span><textarea name="bio" rows={3} maxLength={1000} defaultValue={profile.bio} className="field" /></label>
      </ActionForm>
    </Page>
  );
}
