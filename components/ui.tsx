import Link from "next/link";
import type { Card } from "@/lib/types";
import { money, riskLevels, stages, statuses, types } from "@/lib/options";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-2 text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-navy"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={26} height={26} className={light ? "rounded outline outline-white/25" : ""} />
      Deal Sprint
    </Link>
  );
}

export function Page({ title, intro, action, children }: { title: string; intro?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div><h1>{title}</h1>{intro && <p className="mt-2 max-w-prose text-soft">{intro}</p>}</div>
        {action}
      </div>
      {children}
    </main>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md bg-mist px-4 py-6 text-soft">{children}</p>;
}

export function Status({ value }: { value: string }) {
  const tone = value === "approved" ? "bg-emerald-tint text-emerald" : ["rejected", "removed"].includes(value) ? "bg-red/10 text-red" : value === "pending" ? "bg-amber-tint text-amber" : "bg-mist text-soft";
  return <span className={`tag ${tone}`}>{statuses[value]}</span>;
}

// Verified facts and owner claims must never look the same.
export function Trust({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return <span className={`tag ${ok ? "bg-emerald-tint text-emerald" : "bg-amber-tint text-amber"}`}>{ok ? "✓ " : ""}{ok ? yes : no}</span>;
}

export function Revenue({ card }: { card: Pick<Card, "annual_revenue" | "revenue_verified"> }) {
  if (card.annual_revenue == null) return <span className="text-soft">Not provided</span>;
  return <>{money(card.annual_revenue)} a year <Trust ok={card.revenue_verified} yes="Verified" no="Owner's claim" /></>;
}

export function ListingFacts({ card }: { card: Card }) {
  return (
    <>
      <p className="text-sm text-soft">{types[card.opportunity_type]}, {card.category.toLowerCase()}<br />{card.city}, {card.region}</p>
      <p className="mt-3">{card.summary}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 text-sm">
        <div><dt className="text-soft">Raising</dt><dd className="text-lg font-bold leading-tight text-navy">{money(card.funding_amount)}</dd></div>
        <div><dt className="text-soft">Minimum</dt><dd className="text-lg font-bold leading-tight text-navy">{money(card.min_investment)}</dd></div>
        <div className="col-span-2"><dt className="text-soft">Revenue</dt><dd className="font-semibold"><Revenue card={card} /></dd></div>
        <div><dt className="text-soft">Stage</dt><dd className="font-semibold">{stages[card.stage] ?? "Not provided"}</dd></div>
        <div><dt className="text-soft">Risk</dt><dd className="font-semibold">{riskLevels[card.risk_level]}</dd></div>
        <div className="col-span-2"><dt className="text-soft">The offer</dt><dd>{card.proposition || "Not provided"}</dd></div>
        <div className="col-span-2"><dt className="text-soft">What could go wrong</dt><dd>{card.risks || "Not provided"}</dd></div>
        <div className="col-span-2"><dt className="text-soft">Listed by</dt><dd className="font-semibold">{card.company_name} <Trust ok={card.owner_verified} yes="Verified owner" no="Not verified" /></dd></div>
      </dl>
    </>
  );
}

export function DemoTag({ show }: { show: boolean }) {
  return show ? <span className="tag bg-mist text-soft">Demo</span> : null;
}
