import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Container } from "@/components/ui";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Privacy notice" };

// PLACEHOLDER: to be replaced by text reviewed by the league's legal adviser
// (Kenya Data Protection Act 2019) before the pilot opens.
export default function PrivacyPage() {
  return (
    <>
      <PageHeader eyebrow="Privacy" title="Privacy notice (draft)">
        This is a placeholder summary. The full notice will be reviewed before the pilot opens.
      </PageHeader>
      <Container className="max-w-3xl space-y-4 py-12 text-muted">
        <p>{brand.name} will act as the data controller for the pilot under Kenya&apos;s Data Protection Act, 2019.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>We only collect what we need to run challenges, judge fairly and connect you to opportunities.</li>
          <li>Your portfolio is private by default. You choose whether to share it.</li>
          <li>Employers and sponsors only see your profile if you agree.</li>
          <li>We email you about your results, teams and deadlines. You choose which emails you get, and WhatsApp messages are only sent if you turn them on.</li>
          <li>You can download or delete your data at any time.</li>
          <li>Taking part is always free.</li>
        </ul>
      </Container>
    </>
  );
}
