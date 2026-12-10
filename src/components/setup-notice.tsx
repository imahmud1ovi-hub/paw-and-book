import Link from "next/link";
import { AlertTriangle, PawPrint } from "lucide-react";

export function SetupNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-amber-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-stone-900">
              Connect Supabase to continue
            </h1>
            <p className="text-xs text-stone-500">One-time 2-minute setup</p>
          </div>
        </div>

        <p className="text-sm text-stone-600 mb-4">
          Paw&amp;Book needs your Supabase project URL and public key before login and
          bookings can work.
        </p>

        <ol className="text-sm text-stone-700 space-y-2 list-decimal list-inside bg-stone-50 rounded-xl p-4 border border-stone-200/80">
          <li>
            Create a free project at{" "}
            <span className="font-semibold">supabase.com</span>.
          </li>
          <li>
            Open <strong>SQL Editor</strong> in Supabase and run the SQL inside{" "}
            <code className="bg-stone-200/70 px-1.5 py-0.5 rounded text-xs">
              supabase/schema.sql
            </code>
            .
          </li>
          <li>
            Copy{" "}
            <code className="bg-stone-200/70 px-1.5 py-0.5 rounded text-xs">
              .env.example
            </code>{" "}
            to{" "}
            <code className="bg-stone-200/70 px-1.5 py-0.5 rounded text-xs">
              .env.local
            </code>{" "}
            and paste your <strong>Project URL</strong> and{" "}
            <strong>Anon/Publishable Key</strong>.
          </li>
          <li>Restart the dev server (<code className="text-xs">npm run dev</code>).</li>
        </ol>

        <div className="mt-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <PawPrint className="h-4 w-4" />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
