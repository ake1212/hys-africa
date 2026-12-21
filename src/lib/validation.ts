import { brand } from "@/config/brand";

export const CONSENT_VERSION = "draft-2026-12";

export function nairobiToday() {
  // YYYY-MM-DD in Kenya time.
  return new Intl.DateTimeFormat("en-CA", { timeZone: brand.pilot.timezone }).format(new Date());
}

export function ageOn(dob: string, today = nairobiToday()) {
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

export const PASSWORD_MIN = 8;

export function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}
