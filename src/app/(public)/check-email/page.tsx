import type { Metadata } from "next";
import Link from "next/link";
import { Card, Container } from "@/components/ui";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <Container className="max-w-md space-y-6 py-12">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-2xl" aria-hidden="true">
        ✉️
      </div>
      <h1 className="font-display text-3xl font-bold tracking-tight">Check your email</h1>
      <p className="text-muted">
        We&apos;ve sent you a link to confirm your email address. Open it on this phone to finish
        creating your account.
      </p>
      <Card className="space-y-2 text-sm text-muted">
        <p className="font-semibold text-ink">Can&apos;t find it?</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Check your spam or promotions folder.</li>
          <li>It can take a few minutes to arrive.</li>
          <li>Make sure you typed your email correctly. If not, <Link href="/join" className="font-semibold text-brand underline">sign up again</Link>.</li>
        </ul>
      </Card>
      <p className="text-sm text-muted">
        Already confirmed? <Link href="/sign-in" className="font-semibold text-brand hover:underline">Sign in</Link>
      </p>
    </Container>
  );
}
