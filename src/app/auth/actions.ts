"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureBusinessProfile } from "@/lib/business";
import { isAdminEmail } from "@/lib/admin-auth";
import { isValidEmail, isValidInternationalPhone } from "@/lib/format";

export type AuthActionState = {
  error?: string;
  message?: string;
};

async function getRequestOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const proto = hdrs.get("x-forwarded-proto") || "https";
  if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
    return `${proto}://${host}`;
  }
  if (host) {
    return `http://${host}`;
  }
  return "https://paw-and-book.netlify.app";
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Wrong email or password. Please try again or click 'Forgot password?'.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "An account with this email already exists. Please log in instead.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email first — check your inbox and spam folder for the confirmation link.";
  }
  if (lower.includes("rate limit")) {
    return "Too many requests in a short time. Please wait a minute and try again.";
  }
  return message;
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const businessName = String(formData.get("businessName") ?? "").trim();
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const shopPhone = String(formData.get("shopPhone") ?? "").trim();
  const country = String(formData.get("country") ?? "").trim();
  const regionCity = String(formData.get("regionCity") ?? "").trim();
  const area = String(formData.get("area") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const providerConsent = formData.get("providerConsent") === "on";
  const publicListingOptIn = formData.get("publicListingOptIn") === "on";

  if (!businessName) {
    return { error: "Please enter your shop or business name." };
  }
  if (!shopPhone || !isValidInternationalPhone(shopPhone)) {
    return {
      error:
        "Please enter a valid international phone number (e.g. +880 1712 345678 or +351 912 345 678).",
    };
  }
  if (!email || !password) {
    return { error: "Please enter both email and password." };
  }
  if (!isValidEmail(email)) {
    return {
      error:
        "Please enter a valid email address (Gmail, Outlook/Hotmail, Yahoo, iCloud, or custom domain).",
    };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters long." };
  }
  if (!providerConsent) {
    return {
      error:
        "Please accept the Provider Consent, Privacy Policy, and Terms to create your shop account.",
    };
  }

  const origin = await getRequestOrigin();
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      data: {
        business_name: businessName,
        owner_name: ownerName,
        shop_phone: shopPhone,
        country,
        region_city: regionCity,
        area,
        public_listing_opt_in: publicListingOptIn,
      },
    },
  });

  if (error) {
    return { error: friendlyAuthError(error.message) };
  }

  // Supabase returns empty identities array when email already exists with Confirm Email ON
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return {
      error:
        "An account with this email already exists. Please log in instead.",
    };
  }

  // If Confirm Email is OFF, Supabase returns a live session immediately -> go straight to dashboard
  if (data.session && data.user) {
    await ensureBusinessProfile(supabase, data.user, businessName);
    redirect("/dashboard");
  }

  // If Confirm Email is ON, show a clear message telling the user to check inbox & spam
  return {
    message:
      "Account created! Check your inbox (and spam folder) and click the confirmation link, then log in.",
  };
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextPath = String(formData.get("next") ?? "").trim();

  if (!email || !password) {
    return { error: "Please enter both email and password." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: friendlyAuthError(error.message) };
  }

  // Team admins go directly to /admin without creating a provider shop profile
  if (data.user) {
    const { data: isDbAdmin } = await supabase.rpc("admin_check_access");
    const isTeamAdmin = isDbAdmin === true || isAdminEmail(data.user.email);

    if (isTeamAdmin) {
      if (nextPath.startsWith("/dashboard")) {
        await ensureBusinessProfile(supabase, data.user);
        redirect(nextPath);
      }
      redirect("/admin");
    }

    await ensureBusinessProfile(supabase, data.user);
  }

  if (
    nextPath &&
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    !nextPath.startsWith("/admin")
  ) {
    redirect(nextPath);
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function forgotPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email || !isValidEmail(email)) {
    return { error: "Please enter a valid email address." };
  }

  const origin = await getRequestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    return { error: friendlyAuthError(error.message) };
  }

  return {
    message:
      "If an account exists for that email, we sent a password reset link. Check your inbox (and spam folder).",
  };
}

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (password.length < 6) {
    return { error: "Password must be at least 6 characters long." };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error:
        "Your reset link expired or is invalid. Please request a new password reset email.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: friendlyAuthError(error.message) };
  }

  const { data: isDbAdmin } = await supabase.rpc("admin_check_access");
  if (isDbAdmin === true || isAdminEmail(user.email)) {
    redirect("/admin");
  }

  redirect("/dashboard");
}
