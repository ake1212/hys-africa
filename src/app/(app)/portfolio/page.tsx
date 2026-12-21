import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Portfolio" };

export default function PortfolioPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Portfolio</h1>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted">
          🔒 Private
        </span>
      </div>
      <Card className="space-y-1">
        <p className="font-semibold">Your portfolio is private</p>
        <p className="text-sm text-muted">
          Only you (and the judges of your entries) can see it. You can choose to share a public
          link with employers and mentors at any time.
        </p>
      </Card>
      <ComingSoon phase={6} title="Projects, scores and certificates">
        Every challenge you complete, with scores, feedback highlights and downloadable
        certificates that anyone can verify with a QR code.
      </ComingSoon>
    </>
  );
}
