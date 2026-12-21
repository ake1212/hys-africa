import { RichText } from "@/components/rich-text";
import { formatBytes } from "@/lib/image";
import type { SubmissionFile, SubmissionLink } from "@/lib/submissions";

export function linkHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function PhotoGrid({ files }: { files: SubmissionFile[] }) {
  const photos = files.filter((f) => f.kind === "photo");
  if (!photos.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((f) =>
        f.url ? (
          <li key={f.id}>
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line bg-paper">
              {/* Signed, short-lived URLs from private storage; next/image can't cache them. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt={f.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </a>
          </li>
        ) : (
          <li key={f.id} className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-line text-xs text-muted">
            Photo unavailable
          </li>
        ),
      )}
    </ul>
  );
}

export function PdfList({ files }: { files: SubmissionFile[] }) {
  const pdfs = files.filter((f) => f.kind === "pdf");
  if (!pdfs.length) return null;
  return (
    <ul className="space-y-2">
      {pdfs.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-sm">
          <span className="min-w-0 truncate font-medium">📄 {f.name}</span>
          {f.url ? (
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="shrink-0 font-semibold text-brand">
              Open ({formatBytes(f.size_bytes)})
            </a>
          ) : (
            <span className="shrink-0 text-muted">Unavailable</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function LinkList({ links }: { links: SubmissionLink[] }) {
  if (!links.length) return null;
  return (
    <ul className="space-y-2">
      {links.map((l, i) => (
        <li key={i} className="text-sm">
          <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-brand underline">
            {l.label || linkHost(l.url)}
          </a>
          {l.label ? <span className="text-muted"> · {linkHost(l.url)}</span> : null}
        </li>
      ))}
    </ul>
  );
}

// A submitted version, exactly as the judges will see it.
export function SubmissionView({
  title,
  body,
  links,
  files,
  showTitle = true,
}: {
  title: string;
  body: string;
  links: SubmissionLink[];
  files: SubmissionFile[];
  showTitle?: boolean;
}) {
  return (
    <div className="space-y-5">
      {showTitle && <h2 className="font-display text-xl font-bold">{title || "Untitled"}</h2>}
      {body ? <RichText text={body} className="text-sm leading-relaxed" /> : null}
      {files.some((f) => f.kind === "photo") && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Photos</h3>
          <PhotoGrid files={files} />
        </section>
      )}
      {files.some((f) => f.kind === "pdf") && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Documents</h3>
          <PdfList files={files} />
        </section>
      )}
      {links.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Links</h3>
          <LinkList links={links} />
        </section>
      )}
    </div>
  );
}
