import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Me" };

export default function MePage() {
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Me</h1>
      <ComingSoon phase={1} title="Profile & settings">
        Your name, county, school or community group, interests and skills check, privacy
        choices, password, and options to download or delete your data.
      </ComingSoon>
    </>
  );
}
