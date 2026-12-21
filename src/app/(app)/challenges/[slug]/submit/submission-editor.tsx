"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { saveSubmission, submitSubmission, type SubmissionDraft } from "@/app/actions/submissions";
import { Field, FormAlert, Input, SubmitButton, Textarea } from "@/components/form";
import { compressPhoto, formatBytes } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";

type EditorFile = {
  id: string;
  kind: "photo" | "pdf";
  name: string;
  path: string;
  size_bytes: number;
  url: string | null;
};

type Upload = { key: string; name: string; status: string; error?: boolean };

const MAX_PHOTOS = 10;
const MAX_PDFS = 3;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const AUTOSAVE_MS = 5000;

export function SubmissionEditor({
  submissionId,
  challengeId,
  initial,
  initialFiles,
  canSubmit,
  submitHint,
  hasSubmitted,
}: {
  submissionId: string;
  challengeId: string;
  initial: SubmissionDraft;
  initialFiles: EditorFile[];
  canSubmit: boolean;
  submitHint: string | null;
  hasSubmitted: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [links, setLinks] = useState(initial.links.length ? initial.links : [{ url: "", label: "" }]);
  const [files, setFiles] = useState<EditorFile[]>(initialFiles);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [pending, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const draft: SubmissionDraft = { title, body, links };

  const photos = files.filter((f) => f.kind === "photo");
  const pdfs = files.filter((f) => f.kind === "pdf");
  const busyUploading = uploads.some((u) => !u.error);

  function touch() {
    setDirty(true);
    setMessage({});
  }

  // Save quietly a few seconds after typing stops.
  useEffect(() => {
    if (!dirty || submitting) return;
    const t = setTimeout(() => {
      startTransition(async () => {
        const res = await saveSubmission(submissionId, { title, body, links });
        if (res.error) setMessage({ error: res.error });
        else {
          setDirty(false);
          setSavedAt(new Date());
        }
      });
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [dirty, title, body, links, submissionId, submitting]);

  // Warn before leaving with unsaved typing.
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  function saveNow() {
    startTransition(async () => {
      const res = await saveSubmission(submissionId, draft);
      setMessage(res);
      if (!res.error) {
        setDirty(false);
        setSavedAt(new Date());
        router.refresh();
      }
    });
  }

  function submit() {
    if (busyUploading) {
      setMessage({ error: "Wait for your files to finish uploading." });
      return;
    }
    const again = hasSubmitted ? " This replaces your earlier submission." : "";
    if (!confirm(`Submit your work now?${again} You can still change it and submit again before the deadline.`)) return;
    setSubmitting(true);
    startTransition(async () => {
      const res = await submitSubmission(submissionId, draft);
      setMessage(res);
      setSubmitting(false);
      if (!res.error) {
        setDirty(false);
        setSavedAt(new Date());
        router.refresh();
      }
    });
  }

  function setUpload(key: string, patch: Partial<Upload> | null) {
    setUploads((list) =>
      patch === null ? list.filter((u) => u.key !== key) : list.map((u) => (u.key === key ? { ...u, ...patch } : u)),
    );
  }

  async function addFiles(list: FileList | null, kind: "photo" | "pdf") {
    if (!list?.length) return;
    setMessage({});
    const chosen = Array.from(list);
    const room = kind === "photo" ? MAX_PHOTOS - photos.length : MAX_PDFS - pdfs.length;
    if (room <= 0) {
      setMessage({ error: kind === "photo" ? `You can add up to ${MAX_PHOTOS} photos.` : `You can add up to ${MAX_PDFS} PDFs.` });
      return;
    }
    const batch = chosen.slice(0, room);
    const skipped = chosen.length - batch.length;
    const supabase = createClient();

    const jobs = batch.map((file) => ({ file, key: crypto.randomUUID() }));
    setUploads((u) => [...u, ...jobs.map((j) => ({ key: j.key, name: j.file.name, status: "Waiting…" }))]);

    // One at a time keeps slow connections steady.
    for (const { file, key } of jobs) {
      try {
        let blob: Blob = file;
        let ext = "pdf";
        let contentType = "application/pdf";
        if (kind === "photo") {
          setUpload(key, { status: "Shrinking…" });
          blob = await compressPhoto(file);
          ext = "jpg";
          contentType = "image/jpeg";
        } else {
          if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))
            throw new Error(`${file.name} is not a PDF.`);
          if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name} is ${formatBytes(file.size)}. PDFs must be under 10 MB.`);
        }
        setUpload(key, { status: `Uploading ${formatBytes(blob.size)}…` });
        const path = `${challengeId}/${submissionId}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from("submissions").upload(path, blob, { contentType, upsert: false });
        if (up.error) throw new Error(`${file.name} didn't upload. Check your connection and try again.`);
        const name = kind === "photo" ? file.name.replace(/\.[^.]+$/, "") + ".jpg" : file.name;
        const { data: id, error } = await supabase.rpc("add_submission_file", {
          p_submission: submissionId,
          p_path: path,
          p_name: name,
        });
        if (error || !id) {
          await supabase.storage.from("submissions").remove([path]);
          throw new Error(error?.message ?? `${file.name} couldn't be added.`);
        }
        const url = URL.createObjectURL(blob);
        setFiles((f) => [...f, { id, kind, name, path, size_bytes: blob.size, url }]);
        setUpload(key, null);
      } catch (e) {
        setUpload(key, { status: e instanceof Error ? e.message : "Upload failed.", error: true });
      }
    }
    if (skipped > 0)
      setMessage({ error: `${skipped} file${skipped > 1 ? "s were" : " was"} left out: you've reached the limit.` });
    router.refresh();
  }

  async function removeFile(f: EditorFile) {
    if (!confirm(`Remove ${f.name}?`)) return;
    const supabase = createClient();
    const { data: deleteObject, error } = await supabase.rpc("remove_submission_file", { p_file: f.id });
    if (error) {
      setMessage({ error: error.message });
      return;
    }
    if (deleteObject) await supabase.storage.from("submissions").remove([f.path]);
    setFiles((list) => list.filter((x) => x.id !== f.id));
    router.refresh();
  }

  function updateLink(i: number, patch: Partial<{ url: string; label: string }>) {
    setLinks((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    touch();
  }

  return (
    <div className="space-y-6">
      <Field label="Title" htmlFor="title" hint={`${title.length}/120 · A short name for your work.`}>
        <Input
          id="title"
          value={title}
          maxLength={120}
          onChange={(e) => {
            setTitle(e.target.value);
            touch();
          }}
          placeholder="e.g. Solar dryer for mangoes"
        />
      </Field>

      <Field
        label="Describe your work"
        htmlFor="body"
        hint={`${body.length.toLocaleString()}/10,000 · What did you make, how does it work, what did you learn, and who helped?`}
      >
        <Textarea
          id="body"
          value={body}
          rows={10}
          maxLength={10000}
          onChange={(e) => {
            setBody(e.target.value);
            touch();
          }}
        />
      </Field>

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">Photos ({photos.length}/{MAX_PHOTOS})</h3>
          <p className="text-xs text-muted">Photos are shrunk on your phone before upload, so they use little data.</p>
        </div>
        {photos.length > 0 && (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {photos.map((f) => (
              <li key={f.id} className="relative overflow-hidden rounded-xl border border-line bg-paper">
                {f.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.url} alt={f.name} className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center text-xs text-muted">{f.name}</div>
                )}
                <button
                  type="button"
                  onClick={() => removeFile(f)}
                  className="absolute right-1.5 top-1.5 min-h-9 rounded-full bg-white/95 px-3 text-xs font-semibold text-red-700 shadow"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-line bg-surface px-6 text-sm font-semibold hover:border-brand hover:text-brand has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
          + Add photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            multiple
            className="sr-only"
            disabled={photos.length >= MAX_PHOTOS}
            onChange={(e) => {
              void addFiles(e.target.files, "photo");
              e.target.value = "";
            }}
          />
        </label>
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">PDF documents ({pdfs.length}/{MAX_PDFS})</h3>
          <p className="text-xs text-muted">Reports, plans or drawings. Up to 10 MB each.</p>
        </div>
        {pdfs.length > 0 && (
          <ul className="space-y-2">
            {pdfs.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-2 text-sm">
                <span className="min-w-0 truncate">
                  📄 {f.url ? <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline">{f.name}</a> : f.name}{" "}
                  <span className="text-muted">({formatBytes(f.size_bytes)})</span>
                </span>
                <button type="button" onClick={() => removeFile(f)} className="min-h-9 shrink-0 px-2 text-xs font-semibold text-red-700">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-line bg-surface px-6 text-sm font-semibold hover:border-brand hover:text-brand has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
          + Add PDF
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="sr-only"
            disabled={pdfs.length >= MAX_PDFS}
            onChange={(e) => {
              void addFiles(e.target.files, "pdf");
              e.target.value = "";
            }}
          />
        </label>
      </section>

      {uploads.length > 0 && (
        <ul className="space-y-1.5" aria-live="polite">
          {uploads.map((u) => (
            <li
              key={u.key}
              className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2 text-sm ${u.error ? "bg-red-50 text-red-800" : "bg-paper"}`}
            >
              <span className="min-w-0 truncate">{u.error ? u.status : `${u.name}: ${u.status}`}</span>
              {u.error && (
                <button type="button" onClick={() => setUpload(u.key, null)} className="min-h-9 shrink-0 text-xs font-semibold">
                  Dismiss
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">Links</h3>
          <p className="text-xs text-muted">Videos (YouTube, Google Drive), code, a website or slides. Up to 10.</p>
        </div>
        <ul className="space-y-3">
          {links.map((l, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row">
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Link ${i + 1} address`}
                  type="url"
                  inputMode="url"
                  placeholder="https://…"
                  value={l.url}
                  onChange={(e) => updateLink(i, { url: e.target.value })}
                />
              </div>
              <div className="min-w-0 sm:w-48">
                <Input
                  aria-label={`Link ${i + 1} name`}
                  placeholder="Name (e.g. Demo video)"
                  maxLength={80}
                  value={l.label}
                  onChange={(e) => updateLink(i, { label: e.target.value })}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setLinks((x) => (x.length === 1 ? [{ url: "", label: "" }] : x.filter((_, j) => j !== i)));
                  touch();
                }}
                className="min-h-11 shrink-0 px-2 text-xs font-semibold text-red-700"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        {links.length < 10 && (
          <button
            type="button"
            onClick={() => setLinks((x) => [...x, { url: "", label: "" }])}
            className="min-h-11 text-sm font-semibold text-brand"
          >
            + Add another link
          </button>
        )}
      </section>

      <div className="sticky bottom-0 -mx-5 space-y-3 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur">
        <FormAlert error={message.error} ok={message.ok} />
        <p className="text-xs text-muted" aria-live="polite">
          {pending && !submitting
            ? "Saving…"
            : dirty
              ? "Unsaved changes. Saving automatically…"
              : savedAt
                ? `Draft saved at ${savedAt.toLocaleTimeString("en-KE", { hour: "numeric", minute: "2-digit", hour12: true })}.`
                : "Your draft is saved on the server, so you can continue on any device."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={saveNow}
            disabled={pending}
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-line bg-surface px-6 text-sm font-semibold hover:border-brand hover:text-brand disabled:opacity-60"
          >
            Save draft
          </button>
          {canSubmit ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <SubmitButton pending={submitting} pendingLabel="Submitting…">
                {hasSubmitted ? "Submit again" : "Submit"}
              </SubmitButton>
            </form>
          ) : null}
        </div>
        {submitHint ? <p className="text-xs text-muted">{submitHint}</p> : null}
      </div>
    </div>
  );
}
