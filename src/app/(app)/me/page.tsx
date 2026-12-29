import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { PasswordForm } from "@/components/password-form";
import { Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getCounties } from "@/lib/data";
import { whatsappEnabled } from "@/lib/notify/channels";
import { createClient } from "@/lib/supabase/server";
import { JoinOrganisationForm, LeaveOrganisationButton, ProfileForm } from "./me-forms";
import { NotificationSettingsForm, type NotificationPrefs } from "./notification-form";

export const metadata: Metadata = { title: "Me" };

const defaultPrefs: NotificationPrefs = {
  email_results: true,
  email_judging: true,
  email_teams: true,
  email_reminders: true,
  whatsapp_opt_in: false,
  whatsapp_number: null,
};

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export default async function MePage() {
  const [viewer, counties] = await Promise.all([requireViewer(), getCounties()]);
  const supabase = await createClient();
  const { data: prefs } = await supabase
    .from("notification_settings")
    .select("email_results, email_judging, email_teams, email_reminders, whatsapp_opt_in, whatsapp_number")
    .eq("user_id", viewer.id)
    .maybeSingle();
  const p = viewer.profile;
  const roleNames = [
    viewer.isStaff ? "Staff" : "Participant",
    ...(viewer.isAdmin ? ["Admin"] : []),
    ...(viewer.isJudge ? ["Judge"] : []),
    ...(viewer.organises.length ? ["Organiser"] : []),
  ];

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{p.full_name}</h1>
        <p className="text-sm text-muted">{viewer.email}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          {roleNames.map((r) => (
            <span key={r} className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
              {r}
            </span>
          ))}
        </div>
      </div>

      <Card className="space-y-5">
        <h2 className="font-display text-lg font-bold">Profile</h2>
        <ProfileForm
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
        <p className="text-xs text-muted">
          Date of birth: {p.date_of_birth ? formatDate(p.date_of_birth) : "not set"}. To correct your name or
          date of birth, contact the league team.
        </p>
      </Card>

      {!viewer.isStaff && (
        <Card className="space-y-4">
          <h2 id="organisation" className="scroll-mt-24 font-display text-lg font-bold">Organisation</h2>
          {viewer.membership ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted">You&apos;re a member of</p>
                <p className="font-semibold">{viewer.membership.name}</p>
              </div>
              <LeaveOrganisationButton name={viewer.membership.name} />
            </div>
          ) : (
            <p className="text-sm text-muted">
              Join your school, college or community group to take part in their qualifiers.
            </p>
          )}
          <JoinOrganisationForm />
          {viewer.membership ? (
            <p className="text-xs text-muted">Entering a new code moves you to that organisation.</p>
          ) : null}
        </Card>
      )}

      <Card className="space-y-4">
        <h2 id="notifications" className="scroll-mt-24 font-display text-lg font-bold">Notifications</h2>
        <NotificationSettingsForm
          prefs={prefs ?? defaultPrefs}
          isJudgeOrAdmin={viewer.isJudge || viewer.isAdmin}
          whatsapp={whatsappEnabled()}
        />
      </Card>

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold">Change password</h2>
        <PasswordForm afterSave="stay" />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Your data</h2>
        <p className="text-sm text-muted">
          Your portfolio is private unless you choose to share it. Read the{" "}
          <Link href="/privacy" className="font-semibold text-brand underline">privacy notice</Link>. Download
          and delete options arrive before the pilot opens.
        </p>
        <form action={signOut}>
          <button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-sm font-semibold hover:border-brand">
            Sign out
          </button>
        </form>
      </Card>
    </>
  );
}
