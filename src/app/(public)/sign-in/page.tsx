import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

async function FormWithNext({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return <SignInForm next={next} />;
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <Container className="max-w-md space-y-6 py-10">
      <h1 className="font-display text-3xl font-bold tracking-tight">Sign in</h1>
      <Suspense fallback={<SignInForm />}>
        <FormWithNext searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
