import type { Card, Details } from "./types";
import { money } from "./options";

// Plain arithmetic, no AI. These always work, even without an OpenAI key.
export function automaticChecks(card: Card, d: Details | null) {
  const missing: string[] = [], flags: string[] = [], questions: string[] = [];
  const rev = card.annual_revenue;
  if (rev == null) { missing.push("Revenue"); questions.push("Has the business earned any revenue yet, and from whom?"); }
  if (!card.min_investment) missing.push("Minimum investment");
  if (card.document_count === 0) missing.push("Supporting documents");
  if (rev != null && !card.revenue_verified) questions.push("Can you share bank statements or filed accounts that support the revenue figure?");
  if (!card.owner_verified) flags.push("The owner's identity and company have not been verified.");
  if (d) {
    if (!d.valuation) { missing.push("Valuation"); questions.push("What valuation are you raising at, and how was it set?"); }
    if (!d.growth_plan) { missing.push("Growth plan"); questions.push("What has to happen for the business to grow over the next two years?"); }
    if (d.valuation && rev && d.valuation / rev >= 15) {
      flags.push(`The valuation is ${Math.round(d.valuation / rev)} times yearly revenue.`);
      questions.push("Which comparable businesses support this valuation?");
    }
    if (d.projected_revenue && rev && d.projected_revenue / rev >= 4) {
      flags.push(`Next year's revenue is projected at ${money(d.projected_revenue)}, ${Math.round(d.projected_revenue / rev)} times the current figure.`);
      questions.push("Which signed contracts or orders support next year's projection?");
    }
    if (d.valuation && card.funding_amount && card.funding_amount / d.valuation > 0.4) {
      flags.push(`The raise equals ${Math.round((card.funding_amount / d.valuation) * 100)}% of the stated valuation.`);
    }
  }
  questions.push("What would make this investment fail, and what would you do about it?");
  return { missing, flags, questions };
}
