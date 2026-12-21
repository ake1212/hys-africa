import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { Container } from "@/components/ui";

// Minimal frame for first-time setup and account notices.
export default function SetupLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-line">
        <Container className="flex h-16 items-center justify-between">
          <Logo href="/" />
          <form action={signOut}>
            <button type="submit" className="min-h-11 px-2 text-sm font-semibold text-muted hover:text-ink">
              Sign out
            </button>
          </form>
        </Container>
      </header>
      <main className="flex-1">{children}</main>
    </>
  );
}
