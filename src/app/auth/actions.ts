"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureBusinessProfile } from "@/lib/business";
import { isAdminEmail } from "@/lib/admin-auth";
import { isValidEmail } from "@/lib/format";

export type AuthActionState = {
  error?: string;
  message?: string;
};

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const businessName = String(formData.get("businessName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!businessName) {
    return { error: "Please enter your shop or business name." };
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

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        business_name: businessName,
      },
    },
  });

  if (error) {
    return { error: error.message };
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
  const email = String(formData.get("email") ?? "").trim();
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
    return { error: error.message };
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

  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/admin")) {
    redirect(nextPath);
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
