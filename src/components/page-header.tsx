import type { ReactNode } from "react";
import { Container, Eyebrow } from "@/components/ui";

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <section className="border-b border-line">
      <Container className="space-y-4 py-10 sm:py-14">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">{title}</h1>
        {children ? <div className="max-w-2xl text-lg text-muted">{children}</div> : null}
      </Container>
    </section>
  );
}
