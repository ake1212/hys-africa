import { genderLabels, occupationLabels, skillOptions, tracks } from "@/config/brand";
import { CheckboxPill, Field, Input, Select } from "@/components/form";
import { TrackDot } from "@/components/ui";

export type County = { code: number; name: string };

export type ProfileDefaults = {
  preferred_name?: string | null;
  county_code?: number | string | null;
  gender?: string | null;
  occupation?: string | null;
  interests?: string[];
  skills?: string[];
};

// Shared by onboarding and the profile page.
export function ProfileFields({
  counties,
  defaults,
  errors,
  isStaff,
}: {
  counties: County[];
  defaults: ProfileDefaults;
  errors: Record<string, string>;
  isStaff: boolean;
}) {
  return (
    <div className="space-y-6">
      <Field label="What should we call you? (optional)" htmlFor="preferred_name" error={errors.preferred_name} hint="A first name or nickname for greetings.">
        <Input id="preferred_name" name="preferred_name" maxLength={40} defaultValue={defaults.preferred_name ?? ""} invalid={!!errors.preferred_name} />
      </Field>

      <Field label="County" htmlFor="county_code" error={errors.county_code}>
        <Select id="county_code" name="county_code" defaultValue={defaults.county_code?.toString() ?? ""} invalid={!!errors.county_code}>
          <option value="" disabled>
            Choose your county
          </option>
          {counties.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Gender (optional)" htmlFor="gender" error={errors.gender} hint="Only used to check the programme reaches everyone fairly.">
        <Select id="gender" name="gender" defaultValue={defaults.gender ?? ""}>
          <option value="">Skip</option>
          {Object.entries(genderLabels).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
      </Field>

      {!isStaff && (
        <>
          <Field label="What are you doing now?" htmlFor="occupation" error={errors.occupation}>
            <Select id="occupation" name="occupation" defaultValue={defaults.occupation ?? ""} invalid={!!errors.occupation}>
              <option value="" disabled>
                Choose one
              </option>
              {Object.entries(occupationLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Which tracks interest you?</legend>
            <div className="flex flex-wrap gap-2">
              {tracks.map((t) => (
                <CheckboxPill
                  key={t.slug}
                  name="interests"
                  value={t.slug}
                  defaultChecked={defaults.interests?.includes(t.slug)}
                  label={
                    <span className="flex items-center gap-2">
                      <TrackDot slug={t.slug} /> {t.name}
                    </span>
                  }
                />
              ))}
            </div>
            {errors.interests ? <p className="text-sm text-red-700">{errors.interests}</p> : null}
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">What are you good at? Pick all that fit.</legend>
            <div className="flex flex-wrap gap-2">
              {skillOptions.map((s) => (
                <CheckboxPill key={s.key} name="skills" value={s.key} label={s.label} defaultChecked={defaults.skills?.includes(s.key)} />
              ))}
            </div>
            {errors.skills ? <p className="text-sm text-red-700">{errors.skills}</p> : null}
          </fieldset>
        </>
      )}
    </div>
  );
}
