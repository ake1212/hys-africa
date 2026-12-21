"use server";

import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { createClient } from "@/lib/supabase/server";
import { safeNext, siteUrl } from "@/lib/site";
import type { FormState } from "@/lib/form";
import {
  CONSENT_VERSION,
  PASSWORD_MIN,
  ageOn,
  isEmail,
  isValidDate,
  str,
} from "@/lib/validation";

function friendlyAuthError(code: string | undefined, fallback: string) {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match. Check them and try again.";
    case "email_not_confirmed":
      return "Please confirm your email first. Check your inbox (and spam folder) for our message.";
    case "email_address_invalid":
      return "We can't send email to that address. Please use a different email.";
    case "weak_password":
      return `Choose a stronger password: at least ${PASSWORD_MIN} characters, mixing letters and numbers.`;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "same_password":
      return "Your new password must be different from the old one.";
    default:
      return fallback;
  }
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    full_name: str(formData, "full_name"),
    email: str(formData, "email").toLowerCase(),
    date_of_birth: str(formData, "date_of_birth"),
    account_type: str(formData, "account_type") === "staff" ? "staff" : "participant",
  };
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const consent = formData.get("consent") === "on";

  const fieldErrors: Record<string, string> = {};
  if (values.full_name.length < 2) fieldErrors.full_name = "Enter your full name.";
  if (!isEmail(values.email)) fieldErrors.email = "Enter a valid email address.";
  if (password.length < PASSWORD_MIN) fieldErrors.password = `Use at least ${PASSWORD_MIN} characters.`;
  if (!isValidDate(values.date_of_birth)) {
    fieldErrors.date_of_birth = "Enter your date of birth.";
  } else {
    const age = ageOn(values.date_of_birth);
    if (age < 18) fieldErrors.date_of_birth = "You must be at least 18 to join.";
    else if (values.account_type === "participant" && age > brand.pilot.maxAge)
      fieldErrors.date_of_birth = `The pilot is for participants aged ${brand.pilot.minAge}–${brand.pilot.maxAge}. Judges, organisers and partners can choose "Staff or partner" above.`;
  }
  if (!consent) fieldErrors.consent = "Please read and accept the privacy notice to continue.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: values.email,
    password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/confirm?next=/onboarding`,
      data: {
        full_name: values.full_name,
        date_of_birth: values.date_of_birth,
        account_type: values.account_type,
        consent_version: CONSENT_VERSION,
      },
    },
  });

  if (error) {
    console.error("[signUp] auth error", error.code, error.status);
    return {
      error: friendlyAuthError(error.code, "We couldn't create your account. Please try again."),
      values,
    };
  }
  // Same screen whether or not the email was already registered, so the form
  // can't be used to discover who has an account.
  redirect("/check-email");
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = str(formData, "email").toLowerCase();
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const next = safeNext(formData.get("next"));

  if (!isEmail(email) || !password) {
    return { error: "Enter your email and password.", values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      error: friendlyAuthError(error.code, "We couldn't sign you in. Please try again."),
      values: { email },
    };
  }
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = str(formData, "email").toLowerCase();
  if (!isEmail(email)) return { fieldErrors: { email: "Enter a valid email address." }, values: { email } };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/reset-password`,
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { error: friendlyAuthError(error.code, ""), values: { email } };
  }
  // Same message whether or not the account exists.
  return { ok: "If an account uses that email, we've sent a link to reset the password. It expires in one hour." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const confirm = typeof formData.get("confirm") === "string" ? (formData.get("confirm") as string) : "";
  const fieldErrors: Record<string, string> = {};
  if (password.length < PASSWORD_MIN) fieldErrors.password = `Use at least ${PASSWORD_MIN} characters.`;
  else if (password !== confirm) fieldErrors.confirm = "The passwords don't match.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return { error: "Your reset link has expired. Please request a new one." };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: friendlyAuthError(error.code, "We couldn't change your password. Please try again.") };

  const redirectTo = formData.get("redirect") === "home" ? "/home?password=updated" : null;
  if (redirectTo) redirect(redirectTo);
  return { ok: "Your password has been changed." };
}
