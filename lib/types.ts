export type Role = "investor" | "owner" | "admin";
export type ListingStatus = "draft" | "pending" | "approved" | "rejected" | "removed";

export type Listing = {
  id: string; owner_id: string; name: string; opportunity_type: string; category: string;
  summary: string; proposition: string; risks: string;
  funding_amount: number | null; min_investment: number | null;
  city: string; region: string; stage: string; risk_level: string;
  annual_revenue: number | null; revenue_verified: boolean;
  status: ListingStatus; distribution: string; review_note: string; is_demo: boolean;
  approved_at: string | null; expires_at: string | null; created_at: string; updated_at: string;
};
export type Card = Omit<Listing, "review_note" | "distribution"> & {
  company_name: string; owner_verified: boolean; document_count: number;
};
export type Details = {
  listing_id: string; description: string; use_of_funds: string; growth_plan: string; ownership: string;
  valuation: number | null; projected_revenue: number | null;
};
export type Contact = { contact_name: string; contact_email: string };
export type Doc = { id: string; listing_id: string; kind: string; file_name: string; path: string; size_bytes: number };
export type Session = {
  id: string; week_start: string; started_at: string; ends_at: string; submitted_at: string | null;
  submit_reason: "manual" | "timeout" | null; listing_count: number;
  server_now: string; picks: string[]; reviewed: string[];
};
export type Overview = { week_start: string; next_week_start: string; available: number; session: Session | null };
export type FormState = { error?: string; ok?: string };
