import Link from "next/link";
import { ArrowLeft, PawPrint } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — Paw&Book",
  description: "How Paw&Book handles shop and pet owner data.",
};

export default function PrivacyPolicyPage() {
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
              Privacy Policy
            </h1>
            <p className="mt-1 text-xs text-stone-500">
              Last updated: December 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              1. Who we are
            </h2>
            <p>
              Paw&amp;Book provides online appointment scheduling and pet care
              record management software for independent pet groomers and pet
              sitters.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              2. Information we collect
            </h2>
            <ul className="list-disc list-inside space-y-1">
              <li>
                <strong>For Pet Care Businesses:</strong> Shop name, login
                email, notification email, service list, working hours,
                subscription status, and photos/videos you upload for your
                public shop gallery.
              </li>
              <li>
                <strong>For Pet Owners (Booking Clients):</strong> Name, phone
                number, optional address (for pickup or home service), pet name,
                pet type, vaccination details, allergies, and care notes entered
                when booking an appointment.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              3. How pet owner data &amp; public directory privacy work
            </h2>
            <p>
              Pet owner phone numbers, emails, addresses, and pet care notes are
              stored privately for the specific shop you booked with. Database
              Row Level Security (RLS) ensures other shops and other booking
              customers can never view your personal details.
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                <strong>Aggregate provider counts only by default:</strong>{" "}
                Public pages show only aggregate counts (such as &ldquo;X
                providers in City, Country&rdquo;) without exposing private
                business details.
              </li>
              <li>
                <strong>Opt-in public directory (/providers):</strong> Shops
                appear in the public directory only when the shop owner turns{" "}
                <code>public_listing_opt_in</code> ON. Even then, only shop
                name, city/area (never exact GPS or home address), services,
                starting price, photos, and booking link are shown. Shop phone
                numbers appear only if the owner also turns{" "}
                <code>publish_phone_opt_in</code> ON. Personal emails are never
                published.
              </li>
              <li>
                <strong>Audited admin access:</strong> Paw&amp;Book platform
                admins see masked phone numbers and emails by default; any
                click-to-reveal, CSV export, or data deletion/export action is
                recorded in an internal admin audit log.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              4. How we use information
            </h2>
            <ul className="list-disc list-inside space-y-1">
              <li>To schedule and manage pet grooming or sitting bookings.</li>
              <li>
                To notify the shop owner of new bookings and allow them to
                contact clients about their appointment.
              </li>
              <li>
                To operate, secure, and support the Paw&amp;Book platform.
              </li>
            </ul>
            <p>We never sell or rent customer or business data to third parties.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              5. Infrastructure &amp; Processors
            </h2>
            <p>
              Paw&amp;Book uses trusted cloud infrastructure providers including
              Supabase (database, authentication, and media storage), Vercel
              (web hosting), Resend (transactional booking email alerts), and
              Paddle (subscription billing for businesses, when enabled).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-stone-900">
              6. Data Export, Deletion &amp; Contact
            </h2>
            <p>
              Business owners can edit or delete customer records, photos, and
              videos directly from their dashboard. Pet owners and shop owners
              can request a copy (JSON export) or permanent deletion of their
              personal data at any time — Paw&amp;Book admins fulfill and log
              these requests directly in our admin console. To submit a data
              export or deletion request, email{" "}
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
