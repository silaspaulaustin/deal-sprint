import { saveListing } from "@/app/actions/listings";
import { categories, regions, riskLevels, stages, types } from "@/lib/options";
import type { Contact, Details, Listing } from "@/lib/types";
import { ActionForm } from "./form";

type Values = Partial<Listing & Details & Contact>;
export function ListingForm({ value = {} }: { value?: Values }) {
  const live = value.status === "approved";
  const input = (name: keyof Values, label: string, hint?: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="block"><span className="label">{label}</span><input name={name} defaultValue={String(value[name] ?? "")} className="field" {...more} />{hint && <span className="hint">{hint}</span>}</label>;
  const area = (name: keyof Values, label: string, max: number, hint?: string, rows = 3) => <label className="block"><span className="label">{label}</span><textarea name={name} rows={rows} maxLength={max} defaultValue={String(value[name] ?? "")} className="field" /><span className="hint">{hint ? `${hint} ` : ""}Up to {max.toLocaleString("en-US")} characters.</span></label>;
  const select = (name: keyof Values, label: string, options: [string, string][], empty?: string) => <label className="block"><span className="label">{label}</span><select name={name} defaultValue={String(value[name] ?? "")} className="field">{empty && <option value="">{empty}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const same = (l: string[]) => l.map((x) => [x, x] as [string, string]);
  const number = { inputMode: "numeric" as const, pattern: "[0-9]*\\.?[0-9]*" };
  return (
    <ActionForm action={saveListing} hidden={value.id ? { id: value.id } : undefined} submit="Save draft" className="space-y-10"
      confirmText={live ? "This listing is live. Saving takes it out of the marketplace until our team approves it again." : undefined}>
      <section className="space-y-5"><div><h2>What investors see first</h2><p className="hint">This is the card shown during the 10-minute sprint, so keep it clear.</p></div>
        <div className="grid gap-5 sm:grid-cols-2">
          {input("name", "Business or opportunity name", undefined, { required: true, minLength: 2, maxLength: 120 })}{select("opportunity_type", "Kind of opportunity", Object.entries(types))}
          {select("category", "Industry", same(categories))}{select("stage", "Stage", Object.entries(stages), "Choose a stage")}
          {input("city", "City", undefined, { maxLength: 120 })}{select("region", "Region", same(regions), "Choose a region")}
          {input("funding_amount", "Amount you are raising (USD)", undefined, number)}{input("min_investment", "Minimum investment (USD)", "Optional", number)}
          {input("annual_revenue", "Revenue in the last 12 months (USD)", "Leave empty if none. Shown as your claim until we verify it.", number)}{select("risk_level", "Risk level", Object.entries(riskLevels))}
        </div>
        {area("summary", "Short description", 280)}{area("proposition", "What you offer investors", 400, "For example equity, a loan or a revenue share. Don't promise returns.", 2)}{area("risks", "What could go wrong", 400, "Every listing needs this. Investors trust owners who are open about risk.")}
      </section>
      <section className="space-y-5"><div><h2>Full details</h2><p className="hint">Only investors who shortlist you can read this part.</p></div>
        {area("description", "Full description", 8000, "Your business model, customers, team and results so far.", 8)}{area("use_of_funds", "How you will use the money", 3000)}{area("growth_plan", "Growth plan", 3000)}{area("ownership", "Who owns the business", 2000)}
        <div className="grid gap-5 sm:grid-cols-2">{input("valuation", "Valuation (USD)", "Optional", number)}{input("projected_revenue", "Projected revenue, next 12 months (USD)", "Optional. Always labeled as an estimate.", number)}{input("contact_name", "Contact name", "Only our review team sees your contact details.")}{input("contact_email", "Contact email", undefined, { type: "email" })}</div>
      </section>
    </ActionForm>
  );
}
