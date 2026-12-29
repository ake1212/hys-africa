import type { Enums } from "@/lib/supabase/database.types";

export type CertificateKind = Enums<"certificate_kind">;

export const certificateLabels: Record<CertificateKind, { title: string; short: string; icon: string; line: string }> = {
  winner: { title: "Certificate of Achievement", short: "Winner", icon: "🏆", line: "won first place in" },
  qualifier: {
    title: "Certificate of Qualification",
    short: "Qualifier",
    icon: "🎖️",
    line: "qualified for the next stage of",
  },
  participation: {
    title: "Certificate of Participation",
    short: "Participation",
    icon: "📜",
    line: "took part in and completed",
  },
};

// Codes are 10 letters and digits; shown as two groups of five.
export const formatCode = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;
export const normaliseCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const isCertificateCode = (code: string) => /^[A-HJ-NP-Z2-9]{10}$/.test(code);
export const isShareToken = (token: string) => /^[a-hj-km-np-z2-9]{12}$/.test(token);

type BadgeInput = {
  track_slug: string;
  place: number | null;
  total: number | null;
  advanced: boolean;
  peoples_choice: boolean;
  team_name: string | null;
  certificate_kind: CertificateKind | null;
};

export type Badge = { key: string; icon: string; label: string; detail: string; earned: boolean };

// Badges come from released results only, so they can't be gamed.
export function badgesFor(items: BadgeInput[]): Badge[] {
  const tracks = new Set(items.map((i) => i.track_slug));
  const won = items.some((i) => i.place === 1 || i.certificate_kind === "winner");
  return [
    { key: "first", icon: "🚀", label: "First challenge", detail: "Completed a judged challenge", earned: items.length >= 1 },
    { key: "five", icon: "🔥", label: "Five challenges", detail: "Completed five judged challenges", earned: items.length >= 5 },
    { key: "podium", icon: "🥉", label: "Podium finish", detail: "Placed in the top three", earned: won || items.some((i) => i.place != null && i.place <= 3) },
    { key: "winner", icon: "🏆", label: "Challenge winner", detail: "Placed first in a challenge", earned: won },
    { key: "top-score", icon: "⭐", label: "Top score", detail: "Scored 85 or more out of 100", earned: items.some((i) => i.total != null && Number(i.total) >= 85) },
    { key: "advanced", icon: "🎖️", label: "Moved up a stage", detail: "On a published advancement list", earned: items.some((i) => i.advanced) },
    { key: "explorer", icon: "🧭", label: "Track explorer", detail: "Completed challenges in all three tracks", earned: tracks.size >= 3 },
    { key: "team", icon: "🤝", label: "Team player", detail: "Completed a challenge as part of a team", earned: items.some((i) => i.team_name) },
    { key: "peoples-choice", icon: "❤️", label: "People's Choice", detail: "Got the most votes from other participants", earned: items.some((i) => i.peoples_choice) },
  ];
}
