import { LegalPage } from "@/components/legal";
import { legal } from "@/lib/legal";

export const metadata = { title: "Terms" };
export default function Terms() {
  return <LegalPage title="Terms of use" sections={[
    ["Who runs Deal Sprint", [`Deal Sprint is run by ${legal.operator}. You can reach us at ${legal.contact}.`]],
    ["What Deal Sprint does", ["Business owners describe opportunities. Investors look through a weekly set and can write to the owners of the ones they shortlist.", "We don't handle investments or hold money. Any agreement is made directly between the investor and the owner."]],
    ["This is not investment advice", ["Listings, matching, automatic checks and AI analysis are information only. They aren't a recommendation to invest. You can lose all the money you invest, so do your own checks and get independent professional advice.", "A “verified” label means our team checked that one fact at the time. It doesn't mean the opportunity is safe or good."]],
    ["If you list an opportunity", ["You must be allowed to offer it, and everything you write must be true, complete and up to date. Describe the risks honestly and never promise returns.", "We review listings and can refuse or remove them. You are responsible for following the laws on offering investments wherever you operate."]],
    ["If you invest", ["Use listing details, documents and messages only to assess the opportunity. Don't share them with others without the owner's permission."]],
    ["Your account", ["Give accurate information and keep your password to yourself. We can suspend accounts that break these terms, mislead people or put others at risk."]],
    ["Law", [`These terms are governed by the law of ${legal.country}. Nothing here removes rights the law gives you.`]],
  ]} />;
}
