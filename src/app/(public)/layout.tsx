import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink, Container } from "@/components/ui";
import { brand } from "@/config/brand";

const nav = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/tracks", label: "Tracks" },
  { href: "/fair-judging", label: "Fair judging" },
  { href: "/partners", label: "For partners" },
];

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-line bg-paper/95">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-6 text-sm font-medium text-muted md:flex">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-brand">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden sm:block">
              <ButtonLink href="/sign-in" variant="ghost">
                Sign in
              </ButtonLink>
            </span>
            <ButtonLink href="/join">Join free</ButtonLink>
          </div>
        </Container>
        <nav
          aria-label="Main (mobile)"
          className="flex gap-5 overflow-x-auto border-t border-line px-4 py-2.5 text-sm font-medium text-muted md:hidden"
        >
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="shrink-0 hover:text-brand">
              {item.label}
            </Link>
          ))}
          <Link href="/sign-in" className="shrink-0 hover:text-brand sm:hidden">
            Sign in
          </Link>
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-line bg-surface">
        <Container className="grid gap-6 py-10 text-sm text-muted sm:grid-cols-3">
          <div className="space-y-2">
            <p className="font-display text-base font-bold text-ink">{brand.name}</p>
            <p>{brand.product}</p>
            <p>Pilot: {brand.pilot.country} · Ages {brand.pilot.minAge}–{brand.pilot.maxAge}</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink">Programme</p>
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="block hover:text-brand">
                {item.label}
              </Link>
            ))}
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink">Your data</p>
            <p>Free for young people, always. Your portfolio stays private unless you choose to share it.</p>
            <Link href="/privacy" className="block hover:text-brand">Privacy notice</Link>
            <Link href="/verify" className="block hover:text-brand">Check a certificate</Link>
          </div>
        </Container>
      </footer>
    </>
  );
}
