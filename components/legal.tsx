import Link from "next/link";
import { legal } from "@/lib/legal";
import { Logo } from "./ui";

export function LegalPage({ title, sections }: { title: string; sections: [string, string[]][] }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10"><Logo />
      <h1 className="mt-10">{title}</h1>
      <p className="hint mb-6 mt-2">Last updated {legal.updated}</p>
      {!legal.reviewed && <p className="mb-8 rounded-md bg-amber-tint p-4 text-amber">Draft. This text hasn&apos;t been reviewed by a lawyer and isn&apos;t final.</p>}
      <div className="space-y-7">{sections.map(([heading, text]) => <section key={heading}><h2 className="mb-2">{heading}</h2>{text.map((p) => <p key={p} className="mb-3">{p}</p>)}</section>)}</div>
      <LegalLinks className="mt-10 border-t border-line pt-6" />
    </main>
  );
}

export const LegalLinks = ({ className = "" }: { className?: string }) => <p className={`flex gap-5 text-sm ${className}`}><Link className="link" href="/terms">Terms</Link><Link className="link" href="/privacy">Privacy</Link></p>;
