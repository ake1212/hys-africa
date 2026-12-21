// Plain text written by organisers: keeps line breaks and turns web
// addresses into links. No HTML is ever rendered from the text itself.
const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const parts = text.split(URL_RE);
  return (
    <p className={`whitespace-pre-line break-words ${className}`}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-brand underline">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}
