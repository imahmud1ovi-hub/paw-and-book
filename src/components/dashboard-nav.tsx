"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BedDouble,
  CalendarCheck,
  Camera,
  Check,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  LogOut,
  MessageCircle,
  PawPrint,
  Receipt,
  Scissors,
  UserCog,
  Users,
} from "lucide-react";
import type { AccessSummary } from "@/lib/subscription";
import { logoutAction } from "@/app/auth/actions";

type DashboardNavProps = {
  businessName: string;
  businessSlug: string;
  logoUrl?: string;
  hasBoardingRoomsFeature?: boolean;
  access: AccessSummary;
  unreadCount: number;
};

const baseNavItems = [
  { href: "/dashboard", label: "Today", icon: CalendarCheck },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/staff", label: "Staff", icon: UserCog },
  { href: "/dashboard/services", label: "Services", icon: Scissors },
  { href: "/dashboard/rooms", label: "Rooms", icon: BedDouble, roomsOnly: true },
  { href: "/dashboard/hours", label: "Hours & Settings", icon: Clock },
  { href: "/dashboard/customers", label: "Customers", icon: Users },
  { href: "/dashboard/media", label: "Photos & Video", icon: Camera },
  { href: "/billing", label: "Billing", icon: CreditCard },
];

export function DashboardNav({
  businessName,
  businessSlug,
  logoUrl,
  hasBoardingRoomsFeature,
  access,
  unreadCount,
}: DashboardNavProps) {
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);

  const navItems = baseNavItems.filter(
    (item) => !item.roomsOnly || hasBoardingRoomsFeature
  );

  const bookingPath = `/book/${businessSlug}`;

  async function handleCopyLink() {
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${bookingPath}`
        : bookingPath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked
    }
  }

  return (
    <header className="border-b border-stone-200/80 bg-white sticky top-0 z-10 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="min-h-16 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/dashboard"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white overflow-hidden"
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={businessName}
                  className="h-9 w-9 object-cover bg-white"
                />
              ) : (
                <PawPrint className="h-5 w-5" />
              )}
            </Link>
            <div className="min-w-0">
              <div className="font-bold text-stone-900 truncate leading-tight">
                {businessName}
              </div>
              <div className="text-xs text-stone-500">Paw&amp;Book</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {access.effectiveStatus === "trial" && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                <span>
                  Trial: {access.trialDaysLeft}{" "}
                  {access.trialDaysLeft === 1 ? "day" : "days"} left
                </span>
                <Link
                  href="/billing"
                  className="ml-1 rounded-md bg-amber-600 hover:bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white transition"
                >
                  Subscribe
                </Link>
              </div>
            )}

            {access.effectiveStatus === "active" && (
              <Link
                href="/billing"
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
              >
                Pro Active
              </Link>
            )}

            {access.isReadOnly && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">
                <span>
                  {access.effectiveStatus === "suspended"
                    ? "Suspended"
                    : "Trial ended"}
                </span>
                <Link
                  href="/billing"
                  className="ml-1 rounded-md bg-rose-600 hover:bg-rose-700 px-2 py-0.5 text-[11px] font-bold text-white transition"
                >
                  Subscribe
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-medium text-stone-700 transition cursor-pointer"
              title="Copy your public booking link"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Copy booking link</span>
                </>
              )}
            </button>

            <Link
              href={bookingPath}
              target="_blank"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-teal-800 transition"
            >
              <span>Booking page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <a
              href="/api/support-whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition shadow-2xs"
              title="Need help? Chat with Paw&Book Support on WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Help</span>
            </a>

            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition cursor-pointer"
                title="Log out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </form>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto pb-2 -mb-px">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                  isActive
                    ? "bg-teal-50 text-teal-800 font-semibold"
                    : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.href === "/dashboard" && unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-teal-600 text-white text-[10px] font-bold">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
