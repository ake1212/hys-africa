import { BottomNav, SideNav } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { Container } from "@/components/ui";

// Signed-in area. In Phase 0 it is an open preview; Phase 1 puts it behind
// sign-in and shows each person's own data.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="bg-accent-soft px-4 py-1.5 text-center text-xs font-medium text-ink">
        Preview with sample content. Sign-in arrives in Phase 1.
      </div>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <Container className="flex h-14 items-center justify-between">
          <Logo href="/home" />
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0" />
              </svg>
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-accent" />
            </button>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-white">
              AW
            </span>
          </div>
        </Container>
      </header>
      <Container className="flex flex-1 gap-8 pb-24 pt-6 md:pb-10">
        <SideNav />
        <main className="min-w-0 flex-1 space-y-6">{children}</main>
      </Container>
      <BottomNav />
    </>
  );
}
