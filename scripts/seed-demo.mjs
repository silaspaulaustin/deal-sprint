// npm run seed          adds demo accounts and listings to your Supabase project
// npm run seed:remove   deletes them again (do this before real people use the app)
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { demoAccounts, removeDemo, seedDemo } from "./seed.mjs";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) {
  console.error("Fill in NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false } });
if (process.argv.includes("--remove")) {
  console.log(`Removed ${await removeDemo(admin)} demo accounts and everything they owned.`);
} else {
  const password = randomBytes(9).toString("base64url");
  const n = await seedDemo(admin, password);
  console.log(`Added ${n} demo listings and these accounts, all with the password ${password}`);
  for (const a of demoAccounts) console.log(`  ${a.role.padEnd(9)} ${a.email}`);
}
