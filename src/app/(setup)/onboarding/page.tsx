import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer, firstName } from "@/lib/auth";
import { getCounties } from "@/lib/data";
import { Container } from "@/components/ui";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your profile" };

async function Onboarding() {
  const [viewer, counties] = await Promise.all([getViewer(), getCounties()]);
  if (!viewer) redirect("/sign-in?next=/onboarding");
  if (viewer.profile.is_suspended) redirect("/suspended");
  if (viewer.profile.onboarded_at) redirect("/home");
  const p = viewer.profile;

  return (
    <>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-brand">Welcome, {firstName(viewer)} 👋</p>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {viewer.isStaff ? "Finish setting up your account" : "Tell us a little about you"}
        </h1>
        <p className="text-muted">
          {viewer.isStaff
            ? viewer.isAdmin || viewer.isJudge || viewer.organises.length
              ? "Add a couple of details and you're done."
              : "An HYS Africa admin will give you a judge or organiser role once your account is ready."
            : "This takes about a minute and helps us suggest the right first challenge for you."}
        </p>
      </div>
      <OnboardingForm
        counties={counties}
        isStaff={viewer.isStaff}
        defaults={{
          preferred_name: p.preferred_name,
          county_code: p.county_code,
          gender: p.gender,
          occupation: p.occupation,
          interests: p.interests,
          skills: p.skills,
        }}
      />
    </>
  );
}

export default function OnboardingPage() {
  return (
    <Container className="max-w-xl space-y-8 py-10">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Onboarding />
      </Suspense>
    </Container>
  );
}
