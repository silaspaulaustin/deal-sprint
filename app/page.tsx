import Link from "next/link";
import { LegalLinks } from "@/components/legal";
import { Logo } from "@/components/ui";
import { currentUser, homeFor } from "@/lib/supabase/server";
import { categories } from "@/lib/options";

const picked = [10, 21, 35];

export default async function Home() {
  const user = await currentUser();
  return (
    <>
      <div className="bg-navy text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo light />
          <nav className="flex items-center gap-5 font-semibold">
            {user ? <Link href={homeFor(user.role)}>Open dashboard</Link> : <><Link href="/login">Sign in</Link><Link href="/signup" className="btn">Create account</Link></>}
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:pt-16">
          <h1 className="max-w-3xl text-4xl text-white sm:text-6xl">Forty deals. Ten minutes. Three worth a closer look.</h1>
          <p className="mt-5 max-w-xl text-lg text-[#c5d2e3]">Every week you get up to 40 reviewed investment opportunities matched to your interests. Screen them in one short sitting, then take your time with the three you pick.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signup" className="btn">Join as an investor</Link>
            <Link href="/signup?role=owner" className="inline-flex min-h-11 items-center rounded-md border border-white/40 px-5 font-semibold hover:border-white">List an opportunity</Link>
          </div>
          <div aria-hidden className="mt-12 grid grid-cols-5 gap-1 sm:grid-cols-8 sm:gap-1.5">
            {Array.from({ length: 40 }, (_, i) => (
              <div key={i} className={`flex h-12 items-end overflow-hidden p-2 text-xs leading-tight sm:h-16 sm:text-sm ${picked.includes(i) ? "bg-emerald-bright font-bold text-navy" : "bg-navy-2 text-[#8fa6c4]"}`}>
                <span className="hidden truncate sm:block">{categories[(i * 5) % 12]}</span>
              </div>
            ))}
          </div>
        </main>
      </div>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[2fr_3fr]">
        <h2 className="text-3xl">What happens in a week</h2>
        <ol className="divide-y divide-line border-y border-line">
          {[
            ["On Monday, a new set opens", "It's drawn from approved listings that fit your industries, regions, budget and risk level. You never see the same listing in two sets."],
            ["You start when you're ready", "The 10 minutes begin when you press start. Every pick saves as you make it, and you can change your mind until you submit."],
            ["Your three picks open up", "Read the full proposal, see what's missing, ask the owner questions and request documents. There's no timer on this part."],
          ].map(([t, d]) => <li key={t} className="py-5"><h3 className="text-lg">{t}</h3><p className="mt-1 max-w-prose text-soft">{d}</p></li>)}
        </ol>
      </section>
      <footer className="border-t border-line bg-mist">
        <div className="mx-auto max-w-6xl px-5 py-8"><p className="text-sm text-soft">Picking an opportunity means you want to know more. It isn&apos;t a commitment to invest. Deal Sprint doesn&apos;t give investment advice or guarantee any listing, and you can lose all the money you invest.</p><LegalLinks className="mt-4" /></div>
      </footer>
    </>
  );
}
