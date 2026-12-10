"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FileText, Users } from "lucide-react";

const tabs = [
  { href: "/staff", label: "Staff List", icon: Users, exact: true },
  { href: "/staff/attendance", label: "Attendance", icon: CalendarDays, exact: false },
  { href: "/staff/bill", label: "Staff Bill / Payslips", icon: FileText, exact: false },
];

export function StaffSubNav() {
  const pathname = usePathname();

  return (
    <div className="inline-flex flex-wrap gap-1.5 rounded-xl bg-stone-200/70 p-1 print:hidden">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact
          ? pathname === tab.href
          : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition ${
              active
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Icon className="h-4 w-4 text-teal-600" />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
