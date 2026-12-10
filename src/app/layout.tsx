import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Paw&Book — Simple Booking for Pet Groomers & Sitters",
  description:
    "Manage services, working hours, online bookings, today's schedule, and pet care records in one simple place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body className="min-h-screen font-sans antialiased bg-[#faf8f5] text-stone-900">
        {children}
      </body>
    </html>
  );
}
