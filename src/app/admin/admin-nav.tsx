"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  LogOut,
  Shield,
  Sliders,
  Users,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";

const adminTabs = [
  { href: "/admin", label: "Shops & Trials", icon: Sliders },
  { href: "/admin/providers", label: "Providers", icon: Building2 },
  { href: "/admin/clients", label: "Clients", icon: Users },
];

export function AdminNav({ adminEmail }: { adminEmail: string }) {
  const pathname = usePathname();

  return (
    <header className="bg-stone-900 text-white border-b border-stone-800 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight truncate">
                Paw&amp;Book Admin Panel
              </div>
              <div className="text-[11px] text-stone-400 truncate">
                Team control only • {adminEmail}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/providers"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium text-stone-200 transition"
            >
              Public Directory
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium text-stone-200 transition cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </form>
          </div>
        </div>

        <nav className="flex items-center gap-1 pb-2 overflow-x-auto">
          {adminTabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? "bg-teal-600 text-white"
                    : "text-stone-300 hover:text-white hover:bg-stone-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
