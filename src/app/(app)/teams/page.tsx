import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Teams" };

export default function TeamsPage() {
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Teams</h1>
      <p className="text-muted">
        Teams of 3–5 take part from the Regional League onward. Bring together different
        strengths: building, research, design, business and presenting.
      </p>
      <ComingSoon phase={3} title="Create or join a team">
        Start a team and share its invite code, or join one with a code from a friend. The team
        captain submits for the whole team.
      </ComingSoon>
    </>
  );
}
