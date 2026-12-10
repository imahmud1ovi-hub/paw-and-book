import Link from "next/link";
import { ArrowLeft, PawPrint } from "lucide-react";

export const metadata = {
  title: "Terms of Service & Refund Policy — Paw&Book",
  description: "Paw&Book subscription terms, acceptable use, and refund policy.",
};

export default function TermsPage() {
  const supportEmail = (
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@pawandbook.com"
  ).trim();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200/80 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg text-stone-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-white">
              <PawPrint className="h-4 w-4" />
            </span>
            <span>Paw&amp;Book</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        <article className="bg-white rounded-2xl border border-stone-200/80 p-6 sm:p-10 shadow-xs space-y-6 text-sm text-stone-700 leading-relaxed">
          <div>
            <h1 className="text-3xl font-extrabold text-stone-900">
              Terms of Service &amp; Refund Policy
            </h1>
            <p className="mt-1 text-xs text-stone-500">
              Last updated: December 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              1. Using Paw&amp;Book
            </h2>
            <p>
              Paw&amp;Book provides scheduling software for pet grooming and pet
              sitting businesses. Each business is independently responsible for
              its own services, pricing, pet care quality, and direct payments
              collected from pet owners.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              2. Free Trial, Pricing &amp; Limits
            </h2>
            <ul className="list-disc list-inside space-y-1">
              <li>
                Every new shop receives a <strong>50-day free trial</strong>{" "}
                with no credit card required at signup.
              </li>
              <li>
                After the trial, Paw&amp;Book Pro costs{" "}
                <strong>$14.99 USD per month per shop</strong>.
              </li>
              <li>
                Each shop includes up to{" "}
                <strong>500 bookings per calendar month</strong> (higher limits
                are available on request).
              </li>
              <li>
                If a trial ends without an active subscription, your dashboard
                becomes read-only and your public booking page is paused until
                you subscribe. Your existing records are not deleted.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              3. Cancellation &amp; Refund Policy
            </h2>
            <p>
              You can cancel your monthly subscription at any time before the
              next billing date to stop future renewals.
            </p>
            <p>
              <strong>14-Day Refund Guarantee:</strong> If you are charged for a
              Paw&amp;Book Pro subscription and are not satisfied, contact{" "}
              <a
                href={`mailto:${supportEmail}`}
                className="font-semibold text-teal-700 underline"
              >
                {supportEmail}
              </a>{" "}
              within <strong>14 days</strong> of payment for a full refund.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              4. Uploaded Photos &amp; Videos
            </h2>
            <p>
              Shop owners may only upload photos and videos they have the right
              to share (for example, their own grooming center and client pets
              with permission). Unlawful, offensive, or infringing content is
              prohibited and may result in account suspension.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">5. Contact</h2>
            <p>
              Questions about these terms, billing, or refunds? Email us at{" "}
              <a
                href={`mailto:${supportEmail}`}
                className="font-semibold text-teal-700 underline"
              >
                {supportEmail}
              </a>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
