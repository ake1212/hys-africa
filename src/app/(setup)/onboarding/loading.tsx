import { Container } from "@/components/ui";
import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return (
    <Container className="max-w-xl py-10">
      <PageSkeleton />
    </Container>
  );
}
