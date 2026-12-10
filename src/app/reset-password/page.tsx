import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupNotice } from "@/components/setup-notice";
import { ResetPasswordForm } from "./reset-password-form";

export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  return <ResetPasswordForm />;
}
