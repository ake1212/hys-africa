"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const icons = {
  home: icon(<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />),
  challenges: icon(<><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" /></>),
  teams: icon(<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20a6 6 0 0 1 12 0M15 20a4.5 4.5 0 0 1 6-4.2" /></>),
  portfolio: icon(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>),
  me: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  admin: icon(<><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></>),
  organisation: icon(<><path d="M3 21h18M5 21V8l7-4 7 4v13" /><path d="M9 21v-5h6v5M9 11h.01M15 11h.01" /></>),
  judging: icon(<><path d="m14 4 6 6M12 6l6 6M9 9l6 6" /><path d="m12 12-8 8" /><path d="M4 21h8" /></>),
  studio: icon(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>),
} as const;

export type NavKey = keyof typeof icons;
export type NavItem = { href: string; label: string; icon: NavKey };

export const baseNav: NavItem[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/challenges", label: "Challenges", icon: "challenges" },
  { href: "/teams", label: "Teams", icon: "teams" },
  { href: "/portfolio", label: "Portfolio", icon: "portfolio" },
  { href: "/me", label: "Me", icon: "me" },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  return <BottomNavView pathname={usePathname()} />;
}

// Rendered without a highlighted tab while the current path is unknown.
export function BottomNavView({ pathname = "" }: { pathname?: string }) {
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {baseNav.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? "text-brand" : "text-muted"
                }`}
              >
                {icons[item.icon]}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ extra = [] }: { extra?: NavItem[] }) {
  return <SideNavView extra={extra} pathname={usePathname()} />;
}

export function SideNavView({ extra = [], pathname = "" }: { extra?: NavItem[]; pathname?: string }) {
  const items = [...baseNav, ...extra];
  return (
    <nav aria-label="App" className="hidden w-56 shrink-0 md:block">
      <ul className="sticky top-20 space-y-1">
        {items.map((item, i) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className={i === baseNav.length ? "mt-4 border-t border-line pt-4" : undefined}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  active ? "bg-brand-soft text-brand-strong" : "text-muted hover:bg-surface hover:text-ink"
                }`}
              >
                {icons[item.icon]}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Compact role links for phones, shown under the header.
export function RoleBar({ extra }: { extra: NavItem[] }) {
  const pathname = usePathname();
  if (extra.length === 0) return null;
  return (
    <div className="flex gap-2 overflow-x-auto md:hidden">
      {extra.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            isActive(pathname, item.href) ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface text-muted"
          }`}
        >
          <span className="[&>svg]:h-4 [&>svg]:w-4">{icons[item.icon]}</span>
          {item.label}
        </Link>
      ))}
    </div>
  );
}
