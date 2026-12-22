import { LegalPage } from "@/components/legal";
import { legal } from "@/lib/legal";

export const metadata = { title: "Privacy" };
export default function Privacy() {
  return <LegalPage title="Privacy policy" sections={[
    ["Who is responsible", [`${legal.operator} is responsible for your data. For any question or request, write to ${legal.contact}.`]],
    ["What we store", ["Your name, email address and password (stored only in scrambled form).", "Investors: preferences, budget, profile, sprint activity, picks, saved listings, private notes and AI reports.", "Owners: company profile, listings, contact details, uploaded documents and the results of verification checks.", "Messages between investors and owners, notifications, and a log of important actions."]],
    ["Why we use it", ["To run your account, match listings, let investors and owners talk, review listings, prevent abuse and send you service emails."]],
    ["Who can see it", ["Owners see an investor's name once that investor writes to them. They don't see the investor's email address, budget or notes.", "Investors see an owner's company name and listing. Documents open only for investors the owner chose to share them with.", "Our administrators can see accounts, listings, documents, sprint activity, saved listings with their notes, and messages, so they can review listings and handle problems."]],
    ["Companies that help us", ["Supabase stores the data and handles sign-in. Vercel hosts the site. If email is turned on, Resend delivers it.", "If AI analysis is turned on and someone asks for it, the listing's text and figures are sent to OpenAI. Investor profiles, messages and documents are not sent."]],
    ["Cookies", ["We use only the cookies needed to keep you signed in. We don't use advertising or tracking cookies."]],
    ["Your choices", [`You can change your profile at any time. To get a copy of your data or have your account deleted, write to ${legal.contact}. Depending on where you live, you may have further rights, including complaining to your data protection authority.`]],
  ]} />;
}
