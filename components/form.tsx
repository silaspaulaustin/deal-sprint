"use client";
import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/lib/types";

type Action = (state: FormState, data: FormData) => Promise<FormState>;

// A form that shows its own progress, success and error messages, and keeps what was typed.
export function ActionForm({ action, submit, pendingText = "Saving", tone = "btn", hidden, className, children, confirmText }: {
  action: Action; submit: string; pendingText?: string; tone?: "btn" | "btn-quiet" | "btn-danger"; hidden?: Record<string, string>;
  className?: string; children?: React.ReactNode; confirmText?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  const [asking, setAsking] = useState(false);
  return (
    <form className={className} onSubmit={(e) => {
      e.preventDefault();
      if (confirmText && !asking) return setAsking(true);
      setAsking(false);
      const data = new FormData(e.currentTarget);
      startTransition(() => run(data));
    }}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      {asking && <p className="mb-2 mt-3 text-sm">{confirmText}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className={tone} disabled={pending}>{pending ? `${pendingText}…` : asking ? `Yes, ${submit.charAt(0).toLowerCase()}${submit.slice(1)}` : submit}</button>
        {asking && <button type="button" className="btn-quiet" onClick={() => setAsking(false)}>Cancel</button>}
        <span role="status" className={state.error ? "text-red" : "text-emerald"}>{!pending && (state.error ?? state.ok)}</span>
      </div>
    </form>
  );
}
