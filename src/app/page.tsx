import Link from "next/link";
import {
  CalendarCheck,
  Camera,
  Clock,
  HeartHandshake,
  PawPrint,
  Scissors,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top navigation */}
      <header className="border-b border-stone-200/80 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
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
              href="/providers"
              className="px-3 py-2 text-sm font-medium text-stone-700 hover:text-teal-800 rounded-lg hover:bg-stone-100 transition"
            >
              Find Providers
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-stone-700 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition shadow-xs"
            >
              Start 50-day free trial
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero section */}
      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold mb-6">
            <PawPrint className="h-3.5 w-3.5" />
            Built for pet groomers &amp; pet sitters
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-stone-900 max-w-2xl mx-auto leading-tight">
            Simple online bookings for your pet care business
          </h1>

          <p className="mt-5 text-lg text-stone-600 max-w-xl mx-auto">
            Set your services, hours, and shop gallery, share one booking link
            with pet owners, message clients on WhatsApp in one click, and keep
            pet vaccine and allergy records handy.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="px-6 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition shadow-sm"
            >
              Start 50-day free trial
            </Link>
            <Link
              href="/dashboard"
              className="px-6 py-3 text-sm font-semibold text-stone-800 bg-white hover:bg-stone-50 border border-stone-200 rounded-xl transition"
            >
              Open dashboard
            </Link>
          </div>

          <p className="mt-3 text-xs text-stone-500">
            No credit card needed to start • Then $14.99 USD/month (up to 500
            bookings/month)
          </p>
        </section>

        {/* Feature cards */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-2xl border border-stone-200/80 p-5">
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
                <Scissors className="h-5 w-5" />
              </div>
              <h2 className="font-semibold text-stone-900">
                Services &amp; Prices
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                List grooming or sitting services with clear prices and
                durations.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200/80 p-5">
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3">
                <Clock className="h-5 w-5" />
              </div>
              <h2 className="font-semibold text-stone-900">Working Hours</h2>
              <p className="mt-1 text-sm text-stone-600">
                Prevent double bookings so pet owners only pick open times.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200/80 p-5">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <h2 className="font-semibold text-stone-900">
                Bookings &amp; WhatsApp
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Track paid/unpaid bookings and message clients on WhatsApp in
                one tap.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200/80 p-5">
              <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center mb-3">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <h2 className="font-semibold text-stone-900">Pet Care Records</h2>
              <p className="mt-1 text-sm text-stone-600">
                Keep pet type, vaccines, allergies, address, and care notes
                together.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200/80 p-5">
              <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center mb-3">
                <Camera className="h-5 w-5" />
              </div>
              <h2 className="font-semibold text-stone-900">
                Photos &amp; 30s Video
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Showcase your grooming center and past work right on your
                booking page.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 py-6 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
          <span>&copy; 2026 Paw&amp;Book. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-stone-800 underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-stone-800 underline">
              Terms &amp; Refunds
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
