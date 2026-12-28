// Creates the sample accounts through the normal sign-up API (publishable key).
// Usage (from the app folder): node supabase/seed/sample-signup.mjs .
// Saves one shared password as SAMPLE_ACCOUNT_PASSWORD in .env.test.local (gitignored).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const dir = process.argv[2];
const readEnv = (f) =>
  Object.fromEntries(
    fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
  );
const env = readEnv(".env.local");
const testEnvPath = path.join(dir, ".env.test.local");
let testEnv = readEnv(".env.test.local");
if (!testEnv.SAMPLE_ACCOUNT_PASSWORD) {
  const pw = "Smp-" + crypto.randomBytes(15).toString("base64url") + "9a!";
  fs.appendFileSync(testEnvPath, `\n# Shared password for the sample.*@example.com accounts\nSAMPLE_ACCOUNT_PASSWORD=${pw}\n`);
  testEnv = readEnv(".env.test.local");
}
const password = testEnv.SAMPLE_ACCOUNT_PASSWORD;

const people = [
  ["amina", "Amina Wanjiru", "2001-04-12", "participant"],
  ["brian", "Brian Otieno", "1999-09-03", "participant"],
  ["faith", "Faith Chebet", "2003-01-22", "participant"],
  ["kevin", "Kevin Mwangi", "2000-07-15", "participant"],
  ["grace", "Grace Achieng", "1998-11-30", "participant"],
  ["daniel", "Daniel Kiprono", "2002-06-08", "participant"],
  ["mercy", "Mercy Njeri", "2004-02-17", "participant"],
  ["hassan", "Hassan Abdi", "1997-12-05", "participant"],
  ["esther", "Esther Kamau", "1985-03-19", "staff"],
  ["joseph", "Joseph Mutua", "1980-08-27", "staff"],
];

(async () => {
  for (const [key, full_name, date_of_birth, account_type] of people) {
    const email = `sample.${key}@example.com`;
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        email, password,
        data: { full_name, date_of_birth, account_type, consent_version: "draft-2026-12" },
      }),
    });
    const body = await res.json().catch(() => ({}));
    const id = body.user?.id ?? body.id;
    console.log(email, res.status, id ?? body.msg ?? body.error_description ?? JSON.stringify(body).slice(0, 120));
  }
})();
