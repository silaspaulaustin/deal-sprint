// npm run demo: tries the whole app on this computer. No accounts or keys needed.
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DEMO_KEYS, startServer } from "../local/server.mjs";
import { demoAccounts, seedDemo } from "./seed.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const port = process.env.PORT ?? "3000", dbPort = 54321;
const dataDir = `${root}.demo-data`;
mkdirSync(dataDir, { recursive: true });
const { db } = await startServer({ port: dbPort, dataDir }).catch((e) => {
  console.error(e.code === "EADDRINUSE"
    ? "Demo mode is already running in another window. Close that window (or press Ctrl+C in it) and try again."
    : `Demo mode could not start: ${e.message}\nDelete the .demo-data folder and try again.`);
  process.exit(1);
});
const url = `http://127.0.0.1:${dbPort}`;
if (!(await db.query("select 1 from auth.users limit 1")).rows.length) {
  await seedDemo(createClient(url, DEMO_KEYS.secret, { auth: { persistSession: false } }), "demo-password");
}
// npm run demo:fast shortens the sprint to 60 seconds, to see what happens when time runs out.
const fast = process.argv.includes("--fast");
await db.exec(`drop trigger if exists demo_fast on public.weekly_sessions;
  create or replace function private.demo_fast() returns trigger language plpgsql as
    $$ begin new.ends_at := new.started_at + interval '60 seconds'; return new; end $$;
  ${fast ? "create trigger demo_fast before insert on public.weekly_sessions for each row execute function private.demo_fast();" : ""}`);
if (fast) console.log("\n  Fast mode: sprints last 60 seconds instead of 10 minutes.");
console.log(`\n  Demo mode. Open http://localhost:${port} and sign in with the password: demo-password`);
for (const a of demoAccounts) console.log(`    ${a.role.padEnd(9)} ${a.email}`);
console.log("  Press Ctrl+C to stop. Delete the .demo-data folder to start over.\n");
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", port], {
  cwd: root, stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: DEMO_KEYS.publishable, NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`, NEXT_PUBLIC_DEMO: "1" },
});
const stop = async () => { app.kill(); await db.close(); process.exit(); };
process.on("SIGINT", stop); process.on("SIGTERM", stop); app.on("exit", stop);
