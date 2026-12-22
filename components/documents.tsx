"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/client";
import { deleteDocument, openDocument } from "@/app/actions/listings";
import { docKinds } from "@/lib/options";
import type { Doc } from "@/lib/types";
import { ActionForm } from "./form";

const allowed: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function DocumentList({ docs, canDelete = false }: { docs: Doc[]; canDelete?: boolean }) {
  const [error, setError] = useState("");
  return (
    <div>
      <ul className="divide-y divide-line border-y border-line">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0"><p className="truncate font-semibold">{d.file_name}</p><p className="hint">{docKinds[d.kind]}, {Math.max(1, Math.round(d.size_bytes / 1024))} KB</p></div>
            <div className="flex gap-2">
              <button className="btn-quiet" onClick={async () => {
                const r = await openDocument(d.id);
                if (r.url) location.assign(r.url); else setError(r.error ?? "");
              }}>Download</button>
              {canDelete && <ActionForm action={deleteDocument} hidden={{ id: d.id }} submit="Delete" pendingText="Deleting" tone="btn-danger" />}
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-red">{error}</p>}
    </div>
  );
}

export function UploadDocument({ listingId, ownerId }: { listingId: string; ownerId: string }) {
  const router = useRouter(), form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget), file = data.get("file") as File;
    const type = allowed[file.name.split(".").pop()?.toLowerCase() ?? ""];
    if (!type) return setState({ error: "Choose a PDF, Word, PowerPoint or Excel file." });
    if (!file.size || file.size > 20 * 1024 * 1024) return setState({ error: "Files must be smaller than 20 MB." });
    setState({ busy: true });
    const supabase = browserDb();
    const path = `${ownerId}/${listingId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80)}`;
    const up = await supabase.storage.from("listing-documents").upload(path, new File([file], file.name, { type }), { contentType: type });
    if (up.error) return setState({ error: up.error.message });
    const row = await supabase.from("listing_documents").insert({ listing_id: listingId, kind: data.get("kind"), file_name: file.name.slice(-200), path, size_bytes: file.size });
    if (row.error) { await supabase.storage.from("listing-documents").remove([path]); return setState({ error: row.error.message }); }
    form.current?.reset(); setState({}); router.refresh();
  }
  return (
    <form ref={form} onSubmit={upload} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1"><span className="label">File</span><input required type="file" name="file" accept=".pdf,.docx,.pptx,.xlsx" className="field" /></label>
      <label><span className="label">Type</span><select name="kind" className="field">{Object.entries(docKinds).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <button className="btn-quiet" disabled={state.busy}>{state.busy ? "Uploading…" : "Upload"}</button>
      {state.error && <p role="alert" className="w-full text-red">{state.error}</p>}
    </form>
  );
}
