import type { ReactNode } from "react";
import { Card } from "@/components/ui";

export function ComingSoon({
  phase,
  title,
  children,
}: {
  phase: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card className="space-y-3 border-dashed">
      <span className="inline-block rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-ink">
        Arrives in Phase {phase}
      </span>
      <p className="font-display text-lg font-bold">{title}</p>
      <div className="text-sm text-muted">{children}</div>
    </Card>
  );
}
