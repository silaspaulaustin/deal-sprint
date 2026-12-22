export const types: Record<string, string> = { startup: "Startup", business: "Established business", real_estate: "Real estate", other: "Other" };
export const stages: Record<string, string> = { idea: "Idea", early: "Early", growth: "Growth", established: "Established" };
export const riskLevels: Record<string, string> = { low: "Lower risk", medium: "Medium risk", high: "Higher risk" };
export const categories = ["Climate and energy", "Commercial property", "Consumer goods", "Education", "Fintech", "Food and drink", "Health", "Hospitality", "Manufacturing", "Residential property", "Software", "Transport", "Other"];
export const regions = ["Africa", "Asia", "Europe", "Latin America", "Middle East", "North America", "Oceania"];
export const statuses: Record<string, string> = { draft: "Draft", pending: "In review", approved: "Live", rejected: "Needs changes", removed: "Removed" };
export const progress: Record<string, string> = { to_review: "To review", in_contact: "In contact", due_diligence: "Due diligence", passed: "Passed" };
export const docKinds: Record<string, string> = { pitch_deck: "Pitch deck", proposal: "Business proposal", financials: "Financials", other: "Other" };

// Written out by hand because browsers and servers shorten large amounts slightly differently.
export function money(n: number | null | undefined) {
  if (n == null) return "Not provided";
  const v = Number(n);
  const [size, unit] = v >= 1e9 ? [1e9, "B"] : v >= 1e6 ? [1e6, "M"] : [1, ""];
  return unit ? `$${+(v / size).toFixed(2)}${unit}` : `$${Math.round(v).toLocaleString("en-US")}`;
}
export const day = (s: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(s));
