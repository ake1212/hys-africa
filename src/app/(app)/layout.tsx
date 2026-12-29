import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BottomNav, BottomNavView, RoleBar, SideNav, SideNavView, type NavItem } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { PageSkeleton } from "@/components/page-skeleton";
import { Container } from "@/components/ui";
import { getViewer, initials, type Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function roleLinks(viewer: Viewer | null): NavItem[] {
  if (!viewer) return [];
  const links: NavItem[] = [];
  if (viewer.isJudge) links.push({ href: "/judging", label: "Judging", icon: "judging" });
  if (viewer.organises.length) links.push({ href: "/organiser", label: "My organisation", icon: "organisation" });
  if (viewer.isAdmin || viewer.organises.length) links.push({ href: "/studio", label: "Challenge studio", icon: "studio" });
  if (viewer.isAdmin) links.push({ href: "/admin", label: "Admin", icon: "admin" });
  return links;
}

async function HeaderAvatar() {
  const viewer = await getViewer();
  if (!viewer) return null;
  return (
    <Link
      href="/me"
      aria-label="Your profile"
      className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-white"
    >
      {initials(viewer)}
    </Link>
  );
}

async function HeaderBell() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  const unread = count ?? 0;
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-brand-soft hover:text-brand"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold leading-5 text-ink">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

async function RoleAwareSideNav() {
  return <SideNav extra={roleLinks(await getViewer())} />;
}

async function RoleAwareBar() {
  return <RoleBar extra={roleLinks(await getViewer())} />;
}

// Checks the person may be here before showing the page.
async function Gate({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (viewer.profile.is_suspended) redirect("/suspended");
  if (!viewer.profile.onboarded_at) redirect("/onboarding");
  return children;
}


export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <Container className="flex h-14 items-center justify-between">
          <Logo href="/home" />
          <div className="flex items-center gap-2">
            <Suspense fallback={<span className="h-9 w-9" />}>
              <HeaderBell />
            </Suspense>
            <Suspense fallback={<span className="h-9 w-9 rounded-full bg-line/60" />}>
              <HeaderAvatar />
            </Suspense>
          </div>
        </Container>
      </header>
      <Container className="flex flex-1 gap-8 pb-24 pt-5 md:pb-10">
        <Suspense fallback={<SideNavView />}>
          <RoleAwareSideNav />
        </Suspense>
        <main className="min-w-0 flex-1 space-y-6">
          <Suspense fallback={null}>
            <RoleAwareBar />
          </Suspense>
          <Suspense fallback={<PageSkeleton />}>
            <Gate>{children}</Gate>
          </Suspense>
        </main>
      </Container>
      <Suspense fallback={<BottomNavView />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
