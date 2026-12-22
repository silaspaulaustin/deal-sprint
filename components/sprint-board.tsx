"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/client";
import type { Card, Overview, Session } from "@/lib/types";
import { DemoTag, ListingFacts } from "./ui";

const TOTAL = 10 * 60_000;
type Saving = "saved" | "saving" | "offline";

export function SprintBoard({ session, cards }: { session: Session; cards: Card[] }) {
  const router = useRouter();
  const supabase = useMemo(browserDb, []);
  const ends = Date.parse(session.ends_at);

  // --- Clock. The database decides when time is up; this measures how far off this device's clock is.
  const [now, setNow] = useState(Date.parse(session.server_now));
  const offset = useRef<number | null>(null);
  useEffect(() => {
    offset.current = Date.parse(session.server_now) - Date.now();
    const sent = Date.now();
    supabase.rpc("sprint_overview").then(({ data }) => {
      const s = (data as Overview | null)?.session;
      if (s) offset.current = Date.parse(s.server_now) - (sent + Date.now()) / 2;
    });
    const t = setInterval(() => setNow(Date.now() + offset.current!), 250);
    return () => clearInterval(t);
  }, [session.server_now, supabase]);
  const left = Math.min(TOTAL, Math.max(0, ends - now));
  const over = left === 0;
  const secs = Math.ceil(left / 1000);

  // --- Picks. Every change is sent straight away, one request at a time, newest last.
  const [picks, setPicks] = useState(session.picks);
  const [saving, setSaving] = useState<Saving>("saved");
  const [message, setMessage] = useState("");
  const wanted = useRef(session.picks), stored = useRef(session.picks), busy = useRef<Promise<void> | null>(null);

  const save = useCallback(() => {
    busy.current ??= (async () => {
      while (wanted.current !== stored.current) {
        const next = wanted.current;
        setSaving("saving");
        const { error } = await supabase.rpc("save_picks", { p_session: session.id, p_listing_ids: next });
        if (!error) { stored.current = next; continue; }
        if (error.code) { // the database said no: go back to what it holds
          wanted.current = stored.current; setPicks(stored.current); setMessage(error.message); break;
        }
        setSaving("offline");
        await new Promise((r) => setTimeout(r, 1500));
        if (Date.now() + (offset.current ?? 0) > ends) break;
      }
      setSaving(wanted.current === stored.current ? "saved" : "offline");
      busy.current = null;
    })();
    return busy.current;
  }, [ends, session.id, supabase]);

  function toggle(id: string) {
    if (over) return;
    const has = wanted.current.includes(id);
    if (!has && wanted.current.length === 3) return setMessage("You already have 3 picks. Remove one to add another.");
    setMessage("");
    wanted.current = has ? wanted.current.filter((x) => x !== id) : [...wanted.current, id];
    setPicks(wanted.current);
    void save();
  }

  // --- Reviewed: a card counts once it has been mostly on screen for a second and a half.
  const [reviewed, setReviewed] = useState(() => new Set(session.reviewed));
  const [filter, setFilter] = useState("all");
  const [category, setCategory] = useState("");
  // The "not seen" list is fixed when chosen, so cards don't vanish while being read.
  const [unseen, setUnseen] = useState<Set<string>>(new Set());
  const list = useRef<HTMLUListElement>(null), queue = useRef<string[]>([]);
  const shown = cards.filter((c) => (!category || c.category === category) && (filter === "all" || (filter === "picked" ? picks.includes(c.id) : unseen.has(c.id))));
  const shownKey = shown.map((c) => c.id).join();
  useEffect(() => {
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const watch = new IntersectionObserver((entries) => entries.forEach((e) => {
      const seen = e.isIntersecting && (e.intersectionRatio >= 0.6 || e.intersectionRect.height > innerHeight * 0.45);
      if (seen && !timers.has(e.target)) timers.set(e.target, setTimeout(() => {
        const id = (e.target as HTMLElement).dataset.id!;
        queue.current.push(id); setReviewed((s) => (s.has(id) ? s : new Set(s).add(id)));
      }, 1500));
      if (!seen) { clearTimeout(timers.get(e.target)); timers.delete(e.target); }
    }), { threshold: [0, 0.2, 0.4, 0.6, 0.8] });
    list.current?.querySelectorAll("[data-id]").forEach((el) => watch.observe(el));
    return () => { watch.disconnect(); timers.forEach(clearTimeout); };
  }, [shownKey]);
  const flush = useCallback(async () => {
    const ids = queue.current.splice(0);
    if (!ids.length) return;
    const { error } = await supabase.rpc("mark_reviewed", { p_session: session.id, p_listing_ids: ids });
    if (error && !error.code) queue.current.push(...ids);
  }, [session.id, supabase]);
  useEffect(() => { const t = setInterval(flush, 2500); return () => clearInterval(t); }, [flush]);

  // --- Finishing
  const dialog = useRef<HTMLDialogElement>(null), finishing = useRef(false);
  const [stuck, setStuck] = useState(false);
  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true; setStuck(false);
    await busy.current; await flush();
    for (let i = 0; i < 6; i++) {
      const { error } = await supabase.rpc("submit_sprint", { p_session: session.id });
      if (!error) { router.replace("/sprint"); router.refresh(); return; }
      await new Promise((r) => setTimeout(r, 1000)); // clock a moment early, or a dropped connection
    }
    finishing.current = false; setStuck(true);
  }, [flush, router, session.id, supabase]);
  useEffect(() => { if (over) void finish(); }, [over, finish]);

  function jump(id: string) {
    setFilter("all"); setCategory("");
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`l-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })));
  }
  const byId = new Map(cards.map((c) => [c.id, c]));
  const inSet = [...new Set(cards.map((c) => c.category))].sort();
  const submit = <button className="btn" disabled={picks.length !== 3 || over} onClick={() => dialog.current?.showModal()}>Submit 3 picks</button>;

  return (
    <div className="min-h-screen bg-mist pb-28 lg:pb-16">
      <div className="sticky top-0 z-10 bg-navy text-white">
        <div className="h-1.5 bg-navy-2"><div className="h-full bg-emerald-bright" style={{ width: `${(left / TOTAL) * 100}%` }} /></div>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
          <div role="timer" aria-label={`${Math.floor(secs / 60)} minutes ${secs % 60} seconds left`} className="text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
            {[...`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`].map((ch, i) => <span key={i} className={`inline-block text-center ${ch === ":" ? "" : "w-[0.62em]"}`}>{ch}</span>)}
          </div>
          <div className="text-sm leading-relaxed sm:text-base">
            <div><b className="text-lg">{picks.length}/3</b> picked</div>
            <div><b className="text-lg">{reviewed.size}/{cards.length}</b> reviewed</div>
          </div>
          <ol className="hidden flex-1 gap-2 lg:flex" aria-label="Your picks">
            {[0, 1, 2].map((i) => {
              const c = byId.get(picks[i]);
              return <li key={i} className={`flex min-h-14 flex-1 items-center justify-between gap-2 rounded-md px-3 ${c ? "bg-emerald-bright font-bold text-navy" : "border border-dashed border-white/35 text-[#a9bbd3]"}`}>
                {c ? <><button className="line-clamp-2 text-left leading-tight" onClick={() => jump(c.id)}>{c.name}</button><button className="px-1 text-sm underline" aria-label={`Remove ${c.name}`} onClick={() => toggle(c.id)}>Remove</button></> : `Pick ${i + 1}`}
              </li>;
            })}
          </ol>
          <div className="ml-auto hidden lg:block">{submit}</div>
          <div className="grid w-full grid-cols-20 gap-0.5 sm:flex" aria-label="All opportunities">
            {cards.map((c, i) => <button key={c.id} onClick={() => jump(c.id)} title={c.name} aria-label={`Go to ${i + 1}, ${c.name}${picks.includes(c.id) ? ", picked" : reviewed.has(c.id) ? ", reviewed" : ""}`}
              className={`h-4 flex-1 ${picks.includes(c.id) ? "bg-emerald-bright" : reviewed.has(c.id) ? "bg-[#7d97ba]" : "bg-navy-2"}`} />)}
          </div>
        </div>
        <div role="status" aria-live="polite">
          {(message || saving === "offline" || (secs <= 60 && !over)) && (
            <p className="bg-amber-tint px-4 py-2 text-center text-sm font-semibold text-amber">
              {saving === "offline" ? "Connection lost. Your last change isn't saved yet. Trying again." : message || "Under a minute left. Your picks are saved and will be submitted for you."}
            </p>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pt-5">
        <h1 className="sr-only">Weekly sprint</h1>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {[["all", "All"], ["unseen", "Not reviewed"], ["picked", "Picked"]].map(([v, l]) => (
            <button key={v} aria-pressed={filter === v} onClick={() => { setFilter(v); setUnseen(new Set(cards.filter((c) => !reviewed.has(c.id)).map((c) => c.id))); }}
              className={`min-h-11 rounded-md border px-4 font-semibold ${filter === v ? "border-navy bg-navy text-white" : "border-line bg-white"}`}>{l}</button>
          ))}
          <select aria-label="Industry" className="min-h-11 rounded-md border border-line bg-white px-3 font-semibold" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All industries</option>{inSet.map((c) => <option key={c}>{c}</option>)}
          </select>
          <span className="ml-auto text-sm text-soft">{saving === "saving" ? "Saving…" : saving === "saved" ? "All picks saved" : "Not saved yet"}</span>
        </div>
        {shown.length === 0 && <p className="rounded-md bg-white p-6 text-soft">Nothing here. Choose All to see the full set.</p>}
        <ul ref={list} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => {
            const on = picks.includes(c.id);
            return (
              <li key={c.id} id={`l-${c.id}`} data-id={c.id} className={`flex scroll-mt-48 flex-col rounded-md border-2 bg-white p-4 ${on ? "border-emerald" : "border-transparent"}`}>
                <div className="flex items-start justify-between gap-2"><h2 className="text-lg">{c.name}</h2><DemoTag show={c.is_demo} /></div>
                <ListingFacts card={c} />
                <div className="mt-auto pt-4">
                  <button aria-pressed={on} disabled={over} onClick={() => toggle(c.id)} aria-label={on ? `Remove ${c.name} from your picks` : `Pick ${c.name}`}
                    className={`min-h-12 w-full rounded-md font-bold transition-colors ${on ? "bg-emerald text-white" : "border-2 border-emerald text-emerald hover:bg-emerald-tint"}`}>{on ? "✓ Picked" : "Pick this one"}</button>
                </div>
              </li>
            );
          })}
        </ul>
      </main>

      <div className="fixed inset-x-0 bottom-0 flex items-center justify-between gap-3 border-t border-line bg-white p-3 lg:hidden">
        <button className="btn-quiet" onClick={() => setFilter(filter === "picked" ? "all" : "picked")}>{filter === "picked" ? "Show all" : `See picks (${picks.length})`}</button>{submit}
      </div>

      <dialog ref={dialog} className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-lg p-6 backdrop:bg-navy/60">
        <h2>Submit these 3 picks?</h2>
        <ul className="my-4 divide-y divide-line border-y border-line">{picks.map((id) => <li key={id} className="py-2 font-semibold">{byId.get(id)?.name}</li>)}</ul>
        <p className="text-soft">Your sprint ends and you can&apos;t change your picks afterwards. You&apos;re asking to see more, not agreeing to invest.</p>
        <div className="mt-5 flex gap-3"><button className="btn" onClick={() => { dialog.current?.close(); void finish(); }}>Submit 3 picks</button><button className="btn-quiet" onClick={() => dialog.current?.close()}>Keep looking</button></div>
      </dialog>

      {over && (
        <div className="fixed inset-0 z-20 grid place-items-center bg-navy/80 p-5"><div role="alert" className="max-w-md rounded-lg bg-white p-6">
          <h2>Time&apos;s up</h2>
          <p className="mt-2">{stuck ? "We couldn't reach the server. The picks saved before time ran out are safe and will be submitted." : "Submitting your saved picks."}</p>
          {stuck && <button className="btn mt-4" onClick={() => void finish()}>Try again</button>}
        </div></div>
      )}
    </div>
  );
}
