import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BottomNav, BottomNavView, RoleBar, SideNav, SideNavView, type NavItem } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { PageSkeleton } from "@/components/page-skeleton";
import { Container } from "@/components/ui";
import { getViewer, initials, type Viewer } from "@/lib/auth";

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
          <Suspense fallback={<span className="h-9 w-9 rounded-full bg-line/60" />}>
            <HeaderAvatar />
          </Suspense>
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
