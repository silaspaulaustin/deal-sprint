"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/account";
import type { Role } from "@/lib/types";

const links: Record<Role, [string, string][]> = {
  investor: [["/dashboard", "Dashboard"], ["/sprint", "Weekly sprint"], ["/pipeline", "My opportunities"], ["/inquiries", "Messages"], ["/preferences", "Preferences"]],
  owner: [["/owner", "My listings"], ["/inquiries", "Messages"], ["/owner/profile", "Company profile"]],
  admin: [["/admin", "Overview"], ["/admin/listings", "Listings"], ["/admin/people", "People"], ["/admin/log", "Activity log"]],
};

export function Header({ role, unread, logo }: { role: Role; unread: number; logo: React.ReactNode }) {
  const path = usePathname();
  const active = links[role].map(([h]) => h).filter((h) => path === h || path.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-7 px-5 pt-3 md:pb-3">
        {logo}
        <div className="ml-auto flex items-center gap-4 text-sm font-semibold md:order-3">
          <Link href="/notifications" className="py-2">Notifications{unread > 0 && <span className="ml-1.5 rounded-sm bg-emerald px-1.5 py-0.5 text-white">{unread}</span>}</Link>
          <form action={signOut}><button className="py-2 text-soft hover:text-navy">Sign out</button></form>
        </div>
        <nav aria-label="Main" className="-mx-5 flex w-[calc(100%+2.5rem)] gap-5 overflow-x-auto px-5 md:mx-0 md:w-auto md:px-0">
          {links[role].map(([href, label]) => (
            <Link key={href} href={href} aria-current={active === href ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 py-2.5 font-semibold ${active === href ? "border-emerald text-navy" : "border-transparent text-soft hover:text-navy"}`}>{label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
