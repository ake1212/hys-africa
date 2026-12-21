import { brand, tracks, type TrackSlug } from "@/config/brand";
import type { Enums } from "@/lib/supabase/database.types";

export type Stage = Enums<"challenge_stage">;
export type ChallengeStatus = Enums<"challenge_status">;
export type EntryMode = Enums<"entry_mode">;

export const stageLabels: Record<Stage, string> = {
  discovery: "Discovery",
  qualifier: "Qualifier",
  regional: "Regional League",
  national: "National Championship",
  continental: "Continental",
};

// League order, earliest first.
export const stageOrder: Record<Stage, number> = { discovery: 0, qualifier: 1, regional: 2, national: 3, continental: 4 };

// Stages that can be chosen when building a challenge. Continental stays hidden.
export const buildableStages: Stage[] = ["discovery", "qualifier", "regional", "national"];

export const entryModeLabels: Record<EntryMode, string> = {
  individual: "Individual",
  team: "Team",
};

export const DEFAULT_TIE_BREAK =
  "If two entries have the same total, the higher average in the first judging criterion wins " +
  "(Practical execution in the standard rubric), then the second, and so on. " +
  "If still tied, they share the place.";

export function trackOf(slug: string) {
  return tracks.find((t) => t.slug === slug) ?? tracks[0];
}

export function isTrackSlug(v: string): v is TrackSlug {
  return tracks.some((t) => t.slug === v);
}

type Timeline = {
  status: ChallengeStatus;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  submission_deadline: string | null;
  results_at: string | null;
  results_released_at?: string | null;
};

export type Phase = "draft" | "cancelled" | "upcoming" | "open" | "in_progress" | "closed" | "results";

// Where a challenge is in its timeline. `now` must come from request time.
export function challengePhase(c: Timeline, now: number): Phase {
  if (c.status === "draft") return "draft";
  if (c.status === "cancelled") return "cancelled";
  const t = (v: string | null) => (v ? new Date(v).getTime() : NaN);
  if (!(now >= t(c.registration_opens_at))) return "upcoming";
  if (now < t(c.registration_closes_at)) return "open";
  if (now < t(c.submission_deadline)) return "in_progress";
  return c.results_released_at ? "results" : "closed";
}

const shortFmt = new Intl.DateTimeFormat("en-KE", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: brand.pilot.timezone,
});
const longFmt = new Intl.DateTimeFormat("en-KE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: brand.pilot.timezone,
});
const dayFmt = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: brand.pilot.timezone });

export const fmtShort = (iso: string | null) => (iso ? shortFmt.format(new Date(iso)) : "Not set");
export const fmtLong = (iso: string | null) => (iso ? longFmt.format(new Date(iso)) : "Not set");
export const fmtDay = (iso: string | null) => (iso ? dayFmt.format(new Date(iso)) : "Not set");

// "2 days 4 hours left", "35 minutes left"; null once the time has passed.
export function timeLeft(iso: string | null, now: number): string | null {
  if (!iso) return null;
  const mins = Math.floor((new Date(iso).getTime() - now) / 60000);
  if (mins <= 0) return null;
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (days > 0) return `${plural(days, "day")}${hours ? ` ${plural(hours, "hour")}` : ""} left`;
  if (hours > 0) return `${plural(hours, "hour")} left`;
  return `${plural(Math.max(1, mins), "minute")} left`;
}

export function phaseLabel(c: Timeline, now: number) {
  switch (challengePhase(c, now)) {
    case "draft":
      return "Draft";
    case "cancelled":
      return "Cancelled";
    case "upcoming":
      return `Opens ${fmtShort(c.registration_opens_at)}`;
    case "open":
      return `Open · register by ${fmtShort(c.registration_closes_at)}`;
    case "in_progress":
      return `Registration closed · work due ${fmtShort(c.submission_deadline)}`;
    case "closed":
      return "Closed · judging";
    case "results":
      return "Results out";
  }
}

export const phaseTone: Record<Phase, string> = {
  draft: "bg-line/60 text-ink",
  cancelled: "bg-red-50 text-red-800",
  upcoming: "bg-accent-soft text-ink",
  open: "bg-brand-soft text-brand-strong",
  in_progress: "bg-surface text-muted border border-line",
  closed: "bg-surface text-muted border border-line",
  results: "bg-accent-soft text-ink",
};

// Kenya keeps East Africa Time (UTC+3) all year, so a fixed offset is exact.
const NAIROBI_OFFSET = "+03:00";

// ISO timestamp -> value for <input type="datetime-local"> in Nairobi time.
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 3 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

// <input type="datetime-local"> value in Nairobi time -> ISO timestamp, or null.
export function fromLocalInput(value: string): string | null | undefined {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}:00${NAIROBI_OFFSET}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

// 1 -> "1st", 22 -> "22nd", 13 -> "13th".
export function ordinal(n: number) {
  const tens = n % 100;
  const s = tens >= 11 && tens <= 13 ? "th" : (({ 1: "st", 2: "nd", 3: "rd" }) as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

export const medal = (place: number) => (({ 1: "🥇", 2: "🥈", 3: "🥉" }) as Record<number, string>)[place] ?? String(place);

export const appealReasonLabels: Record<Enums<"appeal_reason">, string> = {
  scoring: "The scores or feedback don't match my work",
  conflict: "A judge had a conflict of interest",
  process: "The rules or process weren't followed",
  other: "Something else",
};
