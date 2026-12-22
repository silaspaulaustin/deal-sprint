// A real Postgres database that runs inside Node, set up to look like Supabase.
// Used only by `npm run demo` and `npm test`. Your live app never touches this file.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const migrations = fileURLToPath(new URL("../supabase/migrations/", import.meta.url));

export const supabaseBasics = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null,
  encrypted_password text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
create table auth.refresh_tokens (token text primary key, user_id uuid references auth.users on delete cascade);
create function auth.uid() returns uuid language sql stable as
  $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth, storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets,
  name text, mime text, content bytea, unique (bucket_id, name));
alter table storage.objects enable row level security;
grant select, insert, delete on storage.objects to authenticated, service_role;
grant select on storage.buckets to authenticated, service_role;`;

export function migrationFiles() {
  return readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort().map((f) => [f, readFileSync(migrations + f, "utf8")]);
}

export async function openDatabase(dir) {
  const db = await PGlite.create(dir);
  const { rows } = await db.query("select to_regnamespace('private') is not null as ready");
  if (!rows[0].ready) {
    await db.exec(supabaseBasics);
    for (const [, sql] of migrationFiles()) await db.exec(sql);
  }
  return db;
}

// Run queries exactly as Supabase does: inside a transaction, as that person's database role.
export function as(db, { role = "authenticated", id = null }, work) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [id ? JSON.stringify({ sub: id, role }) : ""]);
    await tx.exec(`set local role ${role}`);
    return work(tx);
  });
}
