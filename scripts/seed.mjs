// Fills a project with demo accounts and listings. Used by `npm run demo` and `npm run seed`.
import { demoListings } from "./demo-data.mjs";

export const demoAccounts = [
  { email: "investor@demo.test", role: "investor", full_name: "Demo Investor" },
  { email: "owner@demo.test", role: "owner", full_name: "Demo Owner", company: "Demo Ventures", verified: true },
  { email: "owner2@demo.test", role: "owner", full_name: "Second Owner", company: "Second Demo Company", verified: false },
  { email: "admin@demo.test", role: "admin", full_name: "Demo Admin" },
];
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

export async function seedDemo(admin, password) {
  const ids = {};
  for (const a of demoAccounts) {
    const { user } = must(await admin.auth.admin.createUser({ email: a.email, password, email_confirm: true, user_metadata: { role: a.role, full_name: a.full_name } }));
    ids[a.email] = user.id;
    if (a.role === "admin") must(await admin.from("profiles").update({ role: "admin" }).eq("id", user.id));
    if (a.role === "owner") must(await admin.from("owner_profiles").update({ company_name: a.company, bio: "An invented company for trying out the app.", verified: a.verified }).eq("user_id", user.id));
  }
  const detailKeys = ["description", "use_of_funds", "growth_plan", "ownership", "valuation", "projected_revenue"];
  const listings = [], details = [], contacts = [];
  demoListings.forEach((item, i) => {
    const id = crypto.randomUUID(), pending = i >= demoListings.length - 2;
    const at = (days) => new Date(Date.now() + days * 864e5).toISOString();
    const main = Object.fromEntries(Object.entries(item).filter(([k]) => !detailKeys.includes(k) && !k.startsWith("contact_")));
    listings.push({ ...main, id, is_demo: true, owner_id: ids[i % 7 === 6 ? "owner2@demo.test" : "owner@demo.test"], status: pending ? "pending" : "approved", approved_at: pending ? null : at(-(i % 9)), expires_at: pending ? null : at(90), revenue_verified: !pending && item.revenue_verified });
    contacts.push({ listing_id: id, contact_name: item.contact_name, contact_email: item.contact_email });
    details.push({ listing_id: id, ...Object.fromEntries(detailKeys.map((k) => [k, item[k]])) });
  });
  must(await admin.from("listings").insert(listings));
  must(await admin.from("listing_details").insert(details));
  must(await admin.from("listing_contacts").insert(contacts));
  return listings.length;
}

export async function removeDemo(admin) {
  const { users } = must(await admin.auth.admin.listUsers({ perPage: 1000 }));
  const emails = new Set(demoAccounts.map((a) => a.email));
  let n = 0;
  for (const u of users.filter((u) => emails.has(u.email))) { must(await admin.auth.admin.deleteUser(u.id)); n++; }
  return n;
}
