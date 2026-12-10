import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupNotice } from "@/components/setup-notice";
import { SignUpForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  return <SignUpForm />;
}
