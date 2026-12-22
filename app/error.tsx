"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-md px-5 py-20"><h1>This page didn&apos;t load</h1><p className="my-4">Check your connection and try again. Picks made during a sprint are already saved.</p><button className="btn" onClick={reset}>Try again</button></main>;
}
