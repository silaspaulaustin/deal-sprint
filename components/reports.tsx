import type { ListingReport } from "@/lib/ai";

export const AiOff = () => <p className="rounded-md bg-mist p-4 text-soft">AI analysis is switched off on this site. The automatic checks still work.</p>;
export const AiNote = () => <p className="mb-4 rounded-md bg-mist p-3 text-sm">Written by AI from the listing. It can be wrong, it isn&apos;t advice, and it hasn&apos;t verified the owner&apos;s claims.</p>;

export function Bullets({ title, items, none }: { title: string; items: string[]; none?: string }) {
  if (!items.length && !none) return null;
  return <div><h3>{title}</h3>{items.length ? <ul className="mt-1 list-disc space-y-1 pl-5">{items.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="mt-1 text-soft">{none}</p>}</div>;
}

export function AiReport({ report }: { report: ListingReport }) {
  return (
    <div className="mb-5"><AiNote />
      <p>{report.summary}</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Bullets title="Strengths" items={report.strengths} /><Bullets title="Weaknesses" items={report.weaknesses} />
        <Bullets title="Risks" items={report.risks} /><Bullets title="Missing information" items={report.missing_information} />
        <Bullets title="Projections to question" items={report.projection_concerns} /><Bullets title="Questions to ask" items={report.questions} />
      </div>
      <h3 className="mt-5">Market context</h3><p className="mt-1">{report.market_context}</p>
    </div>
  );
}
