import { Container } from "@/components/ui";

// Placeholder shown while a public page loads its data.
export function PublicSkeleton() {
  return (
    <Container className="max-w-3xl py-10">
      <div className="space-y-4" aria-busy="true" aria-label="Loading">
        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-line/60" />
        <div className="h-24 animate-pulse rounded-2xl bg-line/40" />
        <div className="h-24 animate-pulse rounded-2xl bg-line/40" />
      </div>
    </Container>
  );
}
