import { ListingForm } from "@/components/listing-form";
import { Page } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
export const metadata = { title: "New listing" };
export default async function New() {
  await requireUser("owner");
  return <Page title="New listing" intro="Save a draft, add your documents, then send it for review."><div className="max-w-3xl"><ListingForm value={{ risk_level: "medium" }} /></div></Page>;
}
