// A small stand-in for the Supabase web API, for `npm run demo` only.
// It covers just the parts this app uses. DEVELOPMENT ONLY: never put it on the internet.
import http from "node:http";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { as, openDatabase } from "./db.mjs";

export const DEMO_KEYS = { publishable: "demo-publishable-key", secret: "demo-secret-key" };
const jwtSecret = randomBytes(32);
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const sign = (text) => createHmac("sha256", jwtSecret).update(text).digest("base64url");
const makeJwt = (claims) => { const t = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`; return `${t}.${sign(t)}`; };
function readJwt(token) {
  const [h, p, s] = (token ?? "").split(".");
  if (!s || sign(`${h}.${p}`) !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url"));
  return claims.exp > Date.now() / 1000 ? claims : null;
}
const hash = (pw, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
const samePassword = (pw, stored) => timingSafeEqual(Buffer.from(hash(pw, stored.split(":")[0])), Buffer.from(stored));
const ident = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new HttpError(400, `Bad name: ${s}`); return `"${s}"`; };
class HttpError extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }

export async function startServer({ port = 54321, dataDir } = {}) {
  const resets = new Map(); // one-time password reset codes
  let db; // opened only once the port is ours, so two copies never share the same files

  const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: {}, created_at: u.created_at });
  async function session(u) {
    const refresh = randomBytes(24).toString("hex");
    await db.query("insert into auth.refresh_tokens values ($1, $2)", [refresh, u.id]);
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return { access_token: makeJwt({ sub: u.id, role: "authenticated", aud: "authenticated", email: u.email, exp }), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: refresh, user: userJson(u) };
  }
  async function createUser({ email, password, data }) {
    if (!email || (password ?? "").length < 8) throw new HttpError(422, "Password should be at least 8 characters.", "weak_password");
    const exists = await db.query("select 1 from auth.users where email = lower($1)", [email]);
    if (exists.rows.length) throw new HttpError(422, "User already registered", "user_already_exists");
    return (await db.query("insert into auth.users (email, encrypted_password, raw_user_meta_data) values (lower($1), $2, $3) returning *", [email, hash(password), JSON.stringify(data ?? {})])).rows[0];
  }

  async function auth(path, url, body, who, method) {
    if (path === "signup") return session(await createUser(body));
    if (path === "admin/users" && who.role === "service_role") {
      if (method === "GET") return { users: (await db.query("select * from auth.users")).rows.map(userJson) };
      return userJson(await createUser({ ...body, data: body.user_metadata }));
    }
    if (path.startsWith("admin/users/") && who.role === "service_role" && method === "DELETE") {
      await db.query("delete from auth.users where id = $1", [path.split("/")[2]]); return {};
    }
    if (path === "token" && url.searchParams.get("grant_type") === "password") {
      const u = (await db.query("select * from auth.users where email = lower($1)", [body.email])).rows[0];
      if (!u || !samePassword(body.password ?? "", u.encrypted_password)) throw new HttpError(400, "Invalid login credentials", "invalid_credentials");
      return session(u);
    }
    if (path === "recover") { // no email in demo mode: the link appears in the terminal instead
      const u = (await db.query("select id from auth.users where email = lower($1)", [body.email])).rows[0];
      if (u) {
        const code = randomBytes(16).toString("hex");
        resets.set(code, { id: u.id, challenge: body.code_challenge });
        console.log(`\n  Password reset link for ${body.email}:\n  ${url.searchParams.get("redirect_to")}?code=${code}\n`);
      }
      return {};
    }
    if (path === "token" && url.searchParams.get("grant_type") === "pkce") {
      const reset = resets.get(body.auth_code);
      if (!reset || createHash("sha256").update(body.code_verifier ?? "").digest("base64url") !== reset.challenge) throw new HttpError(400, "Invalid code", "bad_code_verifier");
      resets.delete(body.auth_code);
      return session((await db.query("select * from auth.users where id = $1", [reset.id])).rows[0]);
    }
    if (path === "token") {
      const u = (await db.query("select u.* from auth.refresh_tokens t join auth.users u on u.id = t.user_id where token = $1", [body.refresh_token])).rows[0];
      if (!u) throw new HttpError(400, "Invalid Refresh Token", "refresh_token_not_found");
      return session(u);
    }
    if (path === "user") {
      const u = who.id && (await db.query("select * from auth.users where id = $1", [who.id])).rows[0];
      if (!u) throw new HttpError(403, "Not signed in", "bad_jwt");
      if (method === "PUT" && body.password) {
        if (body.password.length < 8) throw new HttpError(422, "Password should be at least 8 characters.", "weak_password");
        if (samePassword(body.password, u.encrypted_password)) throw new HttpError(422, "New password should be different from the old password.", "same_password");
        await db.query("update auth.users set encrypted_password = $2 where id = $1", [u.id, hash(body.password)]);
      }
      return userJson(u);
    }
    if (path === "logout") return {};
    throw new HttpError(404, "Not available in demo mode");
  }

  function filters(url, params) {
    const parts = [];
    for (const [key, raw] of url.searchParams) {
      if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(key)) continue;
      const dot = raw.indexOf("."), op = raw.slice(0, dot), value = raw.slice(dot + 1);
      const sqlOp = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op];
      if (sqlOp) { params.push(value); parts.push(`${ident(key)}::text ${sqlOp} $${params.length}::text`); }
      else if (op === "is" && value === "null") parts.push(`${ident(key)} is null`);
      else if (op === "in") { params.push(value.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, ""))); parts.push(`${ident(key)}::text = any ($${params.length}::text[])`); }
      else throw new HttpError(400, `Filter not supported in demo mode: ${op}`);
    }
    return parts.length ? ` where ${parts.join(" and ")}` : "";
  }

  async function rest(tx, method, name, url, body, prefer) {
    const table = `public.${ident(name)}`, params = [];
    const cols = (url.searchParams.get("select") ?? "*").split(",").map((c) => (c === "*" ? "*" : ident(c.trim()))).join(", ");
    const returning = prefer.includes("return=representation") ? ` returning ${cols}` : "";
    let sql;
    if (method === "GET" || method === "HEAD") {
      sql = `select ${cols} from ${table}${filters(url, params)}`;
      const order = url.searchParams.get("order"), limit = url.searchParams.get("limit");
      if (order) sql += ` order by ${order.split(",").map((o) => { const [c, d] = o.split("."); return `${ident(c)} ${d === "desc" ? "desc" : "asc"}`; }).join(", ")}`;
      if (limit) sql += ` limit ${Number(limit)}`;
    } else if (method === "POST") {
      const rows = Array.isArray(body) ? body : [body];
      const keys = [...new Set(rows.flatMap(Object.keys))].map(ident).join(", ");
      params.push(JSON.stringify(rows));
      sql = `insert into ${table} (${keys}) select ${keys} from json_populate_recordset(null::${table}, $1::json)${prefer.includes("ignore-duplicates") ? " on conflict do nothing" : ""}${returning}`;
    } else if (method === "PATCH") {
      params.push(JSON.stringify(body));
      const set = Object.keys(body).map((k) => `${ident(k)} = (select ${ident(k)} from json_populate_record(null::${table}, $1::json))`).join(", ");
      sql = `update ${table} set ${set}${filters(url, params)}${returning}`;
    } else sql = `delete from ${table}${filters(url, params)}${returning}`;
    const { rows } = await tx.query(sql, params);
    return rows;
  }

  async function rpc(tx, name, args) {
    const keys = Object.keys(args ?? {});
    if (!keys.length) return (await tx.query(`select public.${ident(name)}() as r`)).rows[0].r;
    const types = (await tx.query("select a.n, format_type(a.t, null) as type from pg_proc p, unnest(p.proargnames, p.proargtypes::oid[]) as a (n, t) where p.pronamespace = 'public'::regnamespace and p.proname = $1", [name])).rows;
    const def = types.map((t) => `${ident(t.n)} ${t.type}`).join(", ");
    return (await tx.query(`select public.${ident(name)}(${types.map((t) => `${ident(t.n)} => _.${ident(t.n)}`).join(", ")}) as r from json_to_record($1::json) as _ (${def})`, [JSON.stringify(args)])).rows[0].r;
  }

  async function storage(who, method, path, url, raw, req, send) {
    const signed = path.match(/^object\/sign\/([^/]+)\/(.+)$/);
    if (signed && method === "POST") {
      const found = await as(db, who, (tx) => tx.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [signed[1], signed[2]]));
      if (!found.rows.length) throw new HttpError(400, "Object not found");
      const token = makeJwt({ file: signed[2], exp: Math.floor(Date.now() / 1000) + JSON.parse(raw).expiresIn });
      return send(200, { signedURL: `/object/sign/${signed[1]}/${encodeURI(signed[2])}?token=${token}` });
    }
    if (signed && method === "GET") {
      if (readJwt(url.searchParams.get("token"))?.file !== signed[2]) throw new HttpError(400, "Link expired");
      const f = (await db.query("select mime, content from storage.objects where bucket_id = $1 and name = $2", [signed[1], signed[2]])).rows[0];
      const file = (url.searchParams.get("download") || "document").replace(/[^\w. -]/g, "_");
      return send(200, Buffer.from(f.content), f.mime, { "content-disposition": `attachment; filename="${file}"` });
    }
    const object = path.match(/^object\/([^/]+)\/(.+)$/);
    if (object && method === "POST") {
      let mime = req.headers["content-type"], content = raw;
      if (mime.startsWith("multipart/form-data")) {
        const form = await new Response(raw, { headers: { "content-type": mime } }).formData();
        const file = [...form.values()].find((v) => typeof v !== "string");
        mime = file.type; content = Buffer.from(await file.arrayBuffer());
      }
      const bucket = (await db.query("select * from storage.buckets where id = $1", [object[1]])).rows[0];
      if (!bucket?.allowed_mime_types.includes(mime)) throw new HttpError(415, "This file type is not supported");
      if (content.length > Number(bucket.file_size_limit)) throw new HttpError(413, "This file is too large");
      await as(db, who, (tx) => tx.query("insert into storage.objects (bucket_id, name, mime, content) values ($1, $2, $3, $4)", [object[1], object[2], mime, content]));
      return send(200, { Key: `${object[1]}/${object[2]}` });
    }
    if (method === "DELETE") {
      const names = JSON.parse(raw).prefixes;
      const gone = await as(db, who, (tx) => tx.query("delete from storage.objects where bucket_id = $1 and name = any ($2) returning name", [path.split("/")[1], names]));
      return send(200, gone.rows);
    }
    throw new HttpError(404, "Not available in demo mode");
  }

  const server = http.createServer(async (req, res) => {
    const send = (status, body, type = "application/json", extra = {}) => {
      res.writeHead(status, { "content-type": type, "access-control-allow-origin": req.headers.origin ?? "*", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,HEAD,OPTIONS", ...extra });
      res.end(body === undefined || req.method === "HEAD" ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };
    try {
      if (req.method === "OPTIONS") return send(204);
      if (!db) throw new HttpError(503, "Still starting");
      const url = new URL(req.url, "http://localhost");
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks);
      const json = () => (raw.length ? JSON.parse(raw) : {});
      const [, area, , ...rest_] = url.pathname.split("/");
      const path = decodeURIComponent(rest_.join("/"));
      const bearer = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
      const claims = readJwt(bearer);
      const who = claims ? { role: "authenticated", id: claims.sub }
        : [bearer, req.headers.apikey].includes(DEMO_KEYS.secret) ? { role: "service_role" } : { role: "anon" };
      if (area === "auth") return send(200, await auth(path, url, json(), who, req.method));
      if (area === "storage") return await storage(who, req.method, path, url, raw, req, send);
      if (area === "rest" && path.startsWith("rpc/")) return send(200, (await as(db, who, (tx) => rpc(tx, path.slice(4), json()))) ?? null);
      if (area === "rest") {
        const rows = await as(db, who, (tx) => rest(tx, req.method, path, url, json(), req.headers.prefer ?? ""));
        if ((req.headers.accept ?? "").includes("pgrst.object")) {
          if (rows.length !== 1) return send(406, { code: "PGRST116", message: "The result contains 0 rows", details: "The result contains 0 rows" });
          return send(200, rows[0]);
        }
        return send(200, rows);
      }
      send(404, { message: "Not found" });
    } catch (e) {
      send(e.status ?? (e.code === "42501" ? 403 : 400), { message: e.message, msg: e.message, code: e.code ?? "error", error_code: e.code });
    }
  });
  await new Promise((ok, fail) => server.once("error", fail).listen(port, "127.0.0.1", ok));
  db = await openDatabase(dataDir);
  return { db, server };
}
