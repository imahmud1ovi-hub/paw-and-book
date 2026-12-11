import Link from "next/link";
import { PawPrint } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import {
  DirectoryBrowser,
  type DirectoryCountRow,
  type PublicProviderCardRow,
} from "./directory-browser";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Find Pet Groomers, Sitters & Fostering — Paw&Book Directory",
  description:
    "Browse pet care providers who opted into the Paw&Book public directory, compare services and starting prices, and book online.",
};

export default async function PublicProvidersDirectoryPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const [countsRes, providersRes] = await Promise.all([
    supabase.rpc("get_public_directory_counts"),
    supabase.rpc("get_public_provider_directory"),
  ]);

  const counts = (countsRes.data ?? []) as DirectoryCountRow[];
  const providers = (providersRes.data ?? []) as PublicProviderCardRow[];

  return (
    <div className="min-h-screen flex flex-col bg-stone-50">
      <header className="border-b border-stone-200/80 bg-white sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg text-stone-900"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white">
              <PawPrint className="h-5 w-5" />
            </span>
            <span>Paw&amp;Book</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="px-3 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition"
            >
              Shop Login
            </Link>
            <Link
              href="/signup"
              className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition"
            >
              List Your Shop
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <DirectoryBrowser counts={counts} providers={providers} />
      </main>

      <footer className="border-t border-stone-200/80 bg-white py-5 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
          <span>
            Only providers who turn on Public Listing appear here. Personal
            emails and exact home addresses are never shown.
          </span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-stone-800 underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-stone-800 underline">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
