import Link from "next/link";
export const metadata = { title: "Page not found" };
export default function NotFound() {
  return <main className="mx-auto max-w-md px-5 py-20"><h1>We can&apos;t find that page</h1><p className="my-4">The link may be wrong, or you may no longer have access to what was here.</p><Link className="btn" href="/">Go to the start page</Link></main>;
}
