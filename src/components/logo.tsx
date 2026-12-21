import Link from "next/link";
import { brand } from "@/config/brand";

// Placeholder text logo until the official HYS Africa logo is supplied.
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--brand)" />
      {/* rising sun over a horizon: growth and opportunity */}
      <circle cx="32" cy="38" r="13" fill="var(--accent)" />
      <rect x="10" y="38" width="44" height="4" rx="2" fill="#fff" />
      <rect x="16" y="46" width="32" height="4" rx="2" fill="#fff" opacity=".75" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label={`${brand.org} home`}>
      <LogoMark />
      <span className="leading-none">
        <span className="block font-display text-lg font-bold tracking-tight text-ink">
          {brand.org}
        </span>
        <span className="block text-[11px] font-medium uppercase tracking-wider text-muted">
          Youth Talent League
        </span>
      </span>
    </Link>
  );
}
