// Checks the rules that matter most, against a real Postgres database. Run with: npm test
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { as, openDatabase } from "../local/db.mjs";

let db; const id = {};
const call = (who, sql, params) => as(db, { id: id[who] }, (tx) => tx.query(sql, params)).then((r) => r.rows);
const one = async (who, sql, params) => Object.values((await call(who, sql, params))[0])[0];
const uuids = (list) => `{${list.join(",")}}`;

async function addUser(name, role) {
  const { rows } = await db.query("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [`${name}@test.dev`, JSON.stringify({ role, full_name: name })]);
  id[name] = rows[0].id;
}
async function addListings(owner, n, extra = "") {
  await db.query(`insert into public.listings (owner_id, name, opportunity_type, category, status, approved_at, min_investment${extra && ", distribution"})
    select $1, 'Listing ' || g, 'startup', 'Software', 'approved', now(), 1000${extra && `, '${extra}'`} from generate_series(1, $2::int) g`, [owner, n]);
  await db.query("insert into public.listing_details (listing_id, description) select id, 'secret detail' from public.listings on conflict do nothing");
}

before(async () => {
  db = await openDatabase();
  for (const [n, r] of [["ann", "investor"], ["ben", "investor"], ["cat", "investor"], ["olga", "owner"], ["otto", "owner"], ["hacker", "admin"], ["root", "investor"]]) await addUser(n, r);
  await db.query("update public.profiles set role = 'admin' where id = $1", [id.root]);
  await db.query("update public.owner_profiles set company_name = 'Olga Ltd', verified = true where user_id = $1", [id.olga]);
  await addListings(id.olga, 50);
  await addListings(id.olga, 3, "paused");
});

test("signing up as admin is not possible", async () => {
  assert.equal(await one("hacker", "select role from public.profiles"), "investor");
  await assert.rejects(call("hacker", "update public.profiles set role = 'admin'"), /permission denied/);
  await assert.rejects(call("hacker", "select public.admin_stats()"), /do not have access/);
});

test("signed-out visitors can read nothing", async () => {
  for (const t of ["listings", "profiles", "listing_details"]) await assert.rejects(as(db, { role: "anon" }, (tx) => tx.query(`select * from public.${t}`)), /permission denied/);
  await assert.rejects(as(db, { role: "anon" }, (tx) => tx.query("select public.start_sprint()")), /permission denied/);
});

test("investors see no listings before their sprint", async () => {
  assert.equal((await call("ann", "select * from public.listings")).length, 0);
});

let session, dealt;
test("a sprint deals exactly 40 different approved listings and lasts 10 minutes", async () => {
  session = await one("ann", "select public.start_sprint()");
  dealt = (await call("ann", "select listing_id from public.weekly_allocations order by position")).map((r) => r.listing_id);
  assert.equal(new Set(dealt).size, 40);
  const [s] = await call("ann", "select *, extract(epoch from ends_at - started_at)::int as secs from public.weekly_sessions");
  assert.equal(s.secs, 600); assert.equal(s.listing_count, 40);
  assert.equal((await db.query("select count(*)::int n from public.weekly_allocations a join public.listings l on l.id = a.listing_id where l.distribution = 'paused'")).rows[0].n, 0);
});

test("starting again in the same week returns the same sprint", async () => {
  assert.equal(await one("ann", "select public.start_sprint()"), session);
  assert.equal((await db.query("select count(*)::int n from public.weekly_sessions")).rows[0].n, 1);
});

test("picks can be changed, but never exceed 3", async () => {
  const save = (list) => one("ann", "select public.save_picks($1, $2)", [session, uuids(list)]);
  assert.equal(await save(dealt.slice(0, 3)), 3);
  await assert.rejects(save(dealt.slice(0, 4)), /up to 3/);
  await assert.rejects(save([dealt[0], dealt[0]]), /different/);
  await assert.rejects(save([id.ann]), /not in this week/);
  assert.equal(await save(dealt.slice(5, 7)), 2);
  await assert.rejects(call("ann", "insert into public.investor_selections (session_id, listing_id, slot) values ($1, $2, 3)", [session, dealt[9]]), /permission denied/);
  await assert.rejects(db.query("insert into public.investor_selections (session_id, listing_id, slot) values ($1, $2, 4)", [session, dealt[9]]), /check constraint/);
});

test("investors cannot see or touch each other's sprint", async () => {
  assert.equal((await call("ben", "select * from public.weekly_sessions")).length, 0);
  assert.equal((await call("ben", "select * from public.investor_selections")).length, 0);
  await assert.rejects(call("ben", "select public.save_picks($1, $2)", [session, uuids([dealt[0]])]), /not found/);
  await assert.rejects(call("ann", "update public.weekly_sessions set ends_at = now() + interval '1 day'"), /permission denied/);
});

test("early submission needs exactly 3 picks", async () => {
  await assert.rejects(call("ann", "select public.submit_sprint($1)", [session]), /exactly 3/);
});

test("details stay locked during the sprint", async () => {
  assert.equal((await call("ann", "select * from public.listing_details")).length, 0);
  assert.equal((await call("ann", "select * from public.listings")).length, 40);
});

test("when time runs out, saved picks are submitted and nothing is added", async () => {
  await db.query("update public.weekly_sessions set ends_at = now() - interval '1 second' where id = $1", [session]);
  await assert.rejects(call("ann", "select public.save_picks($1, $2)", [session, uuids(dealt.slice(0, 3))]), /Time is up/);
  const o = await one("ann", "select public.sprint_overview()");
  assert.equal(o.session.submit_reason, "timeout");
  assert.deepEqual(o.session.picks, dealt.slice(5, 7));
  await assert.rejects(call("ann", "select public.save_picks($1, $2)", [session, uuids([])]), /already been submitted/);
  assert.equal((await db.query("select count(*)::int n from public.notifications where user_id = $1", [id.olga])).rows[0].n, 2);
  await call("ann", "select public.submit_sprint($1)", [session]); // a duplicate submit changes nothing
  assert.equal((await db.query("select count(*)::int n from public.notifications where user_id = $1", [id.olga])).rows[0].n, 2);
});

test("a closed browser is handled by the scheduled job", async () => {
  const s = await one("cat", "select public.start_sprint()");
  await db.query("update public.weekly_sessions set ends_at = now() - interval '1 second' where id = $1", [s]);
  assert.equal((await db.query("select private.close_expired_sprints() n")).rows[0].n, 1);
  await assert.rejects(call("cat", "select private.close_expired_sprints()"), /permission denied/);
});

test("only shortlisted listings unlock their details", async () => {
  const rows = await call("ann", "select listing_id from public.listing_details");
  assert.deepEqual(rows.map((r) => r.listing_id).sort(), dealt.slice(5, 7).sort());
  await db.query("insert into public.listing_contacts select id, 'Olga', 'olga@test.dev' from public.listings");
  assert.equal((await call("ann", "select * from public.listing_contacts")).length, 0);
  assert.ok((await call("olga", "select * from public.listing_contacts")).length > 0);
});

test("next week never repeats a listing, and a short supply is reported as it is", async () => {
  await db.query("update public.weekly_sessions set week_start = week_start - 7 where investor_id = $1", [id.ann]);
  assert.equal((await one("ann", "select public.sprint_overview()")).available, 10);
  const s2 = await one("ann", "select public.start_sprint()");
  const again = (await call("ann", "select listing_id from public.weekly_allocations where session_id = $1", [s2])).map((r) => r.listing_id);
  assert.equal(again.length, 10);
  assert.ok(again.every((x) => !dealt.includes(x)));
});

test("preferences and budget shape the set", async () => {
  await db.query("insert into public.listings (owner_id, name, opportunity_type, category, status, approved_at, min_investment) values ($1, 'Best match', 'business', 'Health', 'approved', now() - interval '30 days', 500), ($1, 'Too expensive', 'business', 'Health', 'approved', now(), 900000)", [id.olga]);
  await call("ben", "update public.investor_preferences set categories = '{Health}', budget_max = 5000");
  const s = await one("ben", "select public.start_sprint()");
  const names = (await call("ben", "select l.name from public.weekly_allocations a join public.listings l on l.id = a.listing_id where session_id = $1 order by position", [s])).map((r) => r.name);
  assert.equal(names[0], "Best match"); assert.ok(!names.includes("Too expensive")); assert.equal(names.length, 40);
});

const draft = { name: "Otto's Ovens", opportunity_type: "business", category: "Food and drink", summary: "s", proposition: "p", risks: "r", funding_amount: 1000, city: "Bonn", region: "Europe", stage: "early", annual_revenue: 500, description: "d", use_of_funds: "u", ownership: "o", contact_name: "Otto", contact_email: "o@test.dev", status: "approved", revenue_verified: true, owner_id: null };
test("owners cannot approve or verify their own listing, or edit someone else's", async () => {
  const l = await one("otto", "select public.save_listing(null, $1)", [JSON.stringify(draft)]);
  id.ottoListing = l;
  const [row] = await call("otto", "select * from public.listings");
  assert.equal(row.status, "draft"); assert.equal(row.revenue_verified, false); assert.equal(row.owner_id, id.otto);
  await assert.rejects(call("otto", "update public.listings set status = 'approved'"), /permission denied/);
  await assert.rejects(call("otto", "update public.owner_profiles set verified = true"), /permission denied/);
  await assert.rejects(call("otto", "select public.save_listing($1, $2)", [dealt[0], JSON.stringify(draft)]), /not found/i);
  await assert.rejects(call("ann", "select public.save_listing(null, $1)", [JSON.stringify(draft)]), /do not have access/);
  assert.equal((await call("otto", "select * from public.listings")).length, 1);
});

test("a listing needs its documents and an admin before it goes live", async () => {
  const l = id.ottoListing;
  await assert.rejects(call("otto", "select public.submit_listing($1)", [l]), /company name/);
  await call("otto", "update public.owner_profiles set company_name = 'Otto GmbH'");
  await assert.rejects(call("otto", "select public.submit_listing($1)", [l]), /at least one document/);
  const path = `${id.otto}/${l}/a-deck.pdf`;
  await call("otto", "insert into storage.objects (bucket_id, name) values ('listing-documents', $1)", [path]);
  await assert.rejects(call("olga", "insert into storage.objects (bucket_id, name) values ('listing-documents', $1)", [`${id.otto}/${l}/x.pdf`]), /row-level security/);
  await call("otto", "insert into public.listing_documents (listing_id, kind, file_name, path, size_bytes) values ($1, 'pitch_deck', 'deck.pdf', $2, 10)", [l, path]);
  await call("otto", "select public.submit_listing($1)", [l]);
  const seen = (await call("root", "select updated_at::text u from public.listings where id = $1", [l]))[0].u;
  await call("otto", "select public.save_listing($1, $2)", [l, JSON.stringify({ ...draft, summary: "changed" })]);
  await assert.rejects(call("root", "select public.admin_review_listing($1, 'approved', '', $2)", [l, seen]), /changed this listing/);
  const now = (await call("root", "select updated_at::text u from public.listings where id = $1", [l]))[0].u;
  await call("root", "select public.admin_review_listing($1, 'approved', '', $2)", [l, now]);
  assert.equal(await one("otto", "select status from public.listings"), "approved");
  await call("otto", "select public.save_listing($1, $2)", [l, JSON.stringify(draft)]);
  assert.equal(await one("otto", "select status from public.listings"), "draft"); // edits need a new review
});

test("messages need a shortlist and a verified owner; files need the owner's permission", async () => {
  const picked = dealt[5];
  const path = `${id.olga}/${picked}/deck.pdf`;
  await db.query("insert into storage.objects (bucket_id, name) values ('listing-documents', $1)", [path]);
  await db.query("insert into public.listing_documents (listing_id, kind, file_name, path, size_bytes) values ($1, 'pitch_deck', 'deck.pdf', $2, 10)", [picked, path]);
  const files = (who) => call(who, "select name from storage.objects where name = $1", [path]);
  await assert.rejects(call("ann", "select public.open_inquiry($1, 'message', 'hi')", [dealt[0]]), /shortlisted/);
  await db.query("update public.owner_profiles set verified = false where user_id = $1", [id.olga]);
  await assert.rejects(call("ann", "select public.open_inquiry($1, 'message', 'hi')", [picked]), /not been verified/);
  await db.query("update public.owner_profiles set verified = true where user_id = $1", [id.olga]);
  const q = await one("ann", "select public.open_inquiry($1, 'documents', 'Please share the deck')", [picked]);
  assert.equal((await files("ann")).length, 0);
  await assert.rejects(call("ann", "select public.share_documents($1, true)", [q]), /do not have access/);
  await assert.rejects(call("otto", "select public.share_documents($1, true)", [q]), /not found/);
  await assert.rejects(call("ben", "select public.reply_inquiry($1, 'hello')", [q]), /not found/);
  assert.equal((await call("ben", "select * from public.inquiry_messages")).length, 0);
  await call("olga", "select public.share_documents($1, true)", [q]);
  assert.equal((await files("ann")).length, 1);
  assert.equal((await files("ben")).length, 0);
});

test("suspended people lose access straight away", async () => {
  await call("root", "select public.admin_set_suspended($1, true)", [id.ann]);
  assert.equal((await call("ann", "select * from public.listings")).length, 0);
  await assert.rejects(call("ann", "select public.sprint_overview()"), /do not have access/);
});

test("renaming a verified company removes its badge", async () => {
  await call("olga", "update public.owner_profiles set company_name = 'New name'");
  assert.equal(await one("olga", "select verified from public.owner_profiles"), false);
});

test("admin actions are logged, and only admins can read the log", async () => {
  assert.ok((await call("root", "select * from public.audit_logs")).length > 5);
  assert.equal((await call("olga", "select * from public.audit_logs")).length, 0);
});

test("notifications are emailed once email is set up, without flooding or blocking", async () => {
  const notify = (who, title, link) => db.query("select private.notify($1, $2, $3)", [id[who], title, link]);
  const sent = async () => (await db.query("select url, headers, body from net.sent order by id")).rows;
  // Stand-ins for Supabase's Vault and pg_net, which this local database doesn't have.
  await db.exec(`create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
    create schema net; create table net.sent (id serial, url text, headers jsonb, body jsonb);
    create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds integer default 5000)
      returns bigint language sql as $$ insert into net.sent (url, headers, body) values (url, headers, body); select 1::bigint $$;`);
  await notify("ben", "Not set up yet", "/a");
  assert.equal((await sent()).length, 0);

  await db.query("insert into vault.decrypted_secrets values ('resend_api_key', 'key'), ('email_from', 'Deal Sprint <hi@site.dev>'), ('site_url', 'https://site.dev/')");
  await notify("ben", "New message\nabout X", "/inquiries/1");
  await notify("ben", "New message about X", "/inquiries/1"); // still unread: no second email
  await notify("ann", "Suspended", "/b");
  const [mail, ...more] = await sent();
  assert.equal(more.length, 0);
  assert.equal(mail.url, "https://api.resend.com/emails");
  assert.equal(mail.headers.Authorization, "Bearer key");
  assert.deepEqual(mail.body.to, ["ben@test.dev"]);
  assert.equal(mail.body.subject, "New message about X");
  assert.match(mail.body.text, /https:\/\/site\.dev\/inquiries\/1/);

  await call("ben", "update public.notifications set read_at = now()");
  await notify("ben", "New message about X", "/inquiries/1");
  assert.equal((await sent()).length, 2);

  await db.exec("drop function net.http_post");
  await notify("ben", "Email is broken", "/c"); // the notification itself must survive
  assert.equal((await call("ben", "select 1 from public.notifications where link = '/c'")).length, 1);
  await assert.rejects(call("ben", "select * from vault.decrypted_secrets"), /permission denied/);
});
