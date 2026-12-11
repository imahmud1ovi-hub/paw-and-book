import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ensureBusinessProfile } from "@/lib/business";
import { isAdminEmail } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next");

  const supabase = await createClient();
  let authedUser = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      authedUser = data.user;
    }
  } else if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (!error && data.user) {
      authedUser = data.user;
    }
  }

  if (authedUser) {
    if (next === "/reset-password" || otpType === "recovery") {
      return NextResponse.redirect(`${origin}/reset-password`);
    }

    const { data: isDbAdmin } = await supabase.rpc("admin_check_access");
    if (isDbAdmin === true || isAdminEmail(authedUser.email)) {
      return NextResponse.redirect(`${origin}/admin`);
    }

    await ensureBusinessProfile(supabase, authedUser);
    const safeNext =
      next && next.startsWith("/") && !next.startsWith("//")
        ? next
        : "/dashboard";
    return NextResponse.redirect(`${origin}${safeNext}`);
  }

  return NextResponse.redirect(`${origin}/login`);
}
