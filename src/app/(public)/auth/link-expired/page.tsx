import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink, Container } from "@/components/ui";

export const metadata: Metadata = { title: "Link expired" };

async function Message({ searchParams }: { searchParams: PageProps<"/auth/link-expired">["searchParams"] }) {
  const sp = await searchParams;
  const reset = sp.kind === "reset";
  return (
    <>
      <p className="text-muted">
        {reset
          ? "This password reset link has expired or was already used. Request a new one below."
          : "This confirmation link has expired or was already used. If you already confirmed, just sign in. Otherwise, sign up again to get a new link."}
      </p>
      <div className="flex flex-wrap gap-3">
        {reset ? (
          <ButtonLink href="/forgot-password">Send a new reset link</ButtonLink>
        ) : (
          <>
            <ButtonLink href="/sign-in">Sign in</ButtonLink>
            <ButtonLink href="/join" variant="secondary">Sign up again</ButtonLink>
          </>
        )}
      </div>
    </>
  );
}

export default function LinkExpiredPage({ searchParams }: PageProps<"/auth/link-expired">) {
  return (
    <Container className="max-w-md space-y-6 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">That link didn&apos;t work</h1>
      <Suspense fallback={null}>
        <Message searchParams={searchParams} />
      </Suspense>
      <p className="text-xs text-muted">
        Tip: email links work best when opened in the same browser you used to sign up.
      </p>
    </Container>
  );
}
