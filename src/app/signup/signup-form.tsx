"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, PawPrint } from "lucide-react";
import { signUpAction, type AuthActionState } from "@/app/auth/actions";

const initialState: AuthActionState = {};

export function SignUpForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [state, formAction, isPending] = useActionState(
    signUpAction,
    initialState
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-8">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-stone-200/80 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-2 mb-5">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg text-stone-900"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white">
              <PawPrint className="h-5 w-5" />
            </span>
            <span>Paw&amp;Book</span>
          </Link>
        </div>

        <h1 className="text-2xl font-bold text-stone-900">
          Create your shop account
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Start your <strong>50-day free trial</strong> — no credit card needed.
          Works with any email (Gmail, Outlook/Hotmail, Yahoo, iCloud, or custom
          domain).
        </p>

        {state.error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
            {state.error}
          </div>
        )}

        {state.message && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
            {state.message}
          </div>
        )}

        <form action={formAction} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="businessName"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Shop / Business name *
              </label>
              <input
                id="businessName"
                name="businessName"
                type="text"
                required
                autoComplete="organization"
                placeholder="e.g. Happy Paws Grooming"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="ownerName"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Owner name
              </label>
              <input
                id="ownerName"
                name="ownerName"
                type="text"
                autoComplete="name"
                placeholder="e.g. Amina Rahman"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="shopPhone"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Phone / WhatsApp number * (private — hidden on directory unless
              you opt in)
            </label>
            <input
              id="shopPhone"
              name="shopPhone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="e.g. +880 1712 345678 or +351 912 345 678"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="country"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Country
              </label>
              <input
                id="country"
                name="country"
                type="text"
                autoComplete="country-name"
                placeholder="e.g. Bangladesh"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="regionCity"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                City / Region
              </label>
              <input
                id="regionCity"
                name="regionCity"
                type="text"
                autoComplete="address-level2"
                placeholder="e.g. Dhaka"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="area"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Area (no exact GPS)
              </label>
              <input
                id="area"
                name="area"
                type="text"
                placeholder="e.g. Banani"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="email"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Business email *
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="owner@example.com"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Password *
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-stone-300 pl-3.5 pr-10 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Provider Consent + Optional Public Listing Opt-in (default OFF) */}
          <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-2.5 text-xs text-stone-700">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                name="providerConsent"
                required
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600 shrink-0"
              />
              <span>
                I agree to the{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-semibold text-teal-700 underline"
                >
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  className="font-semibold text-teal-700 underline"
                >
                  Terms
                </Link>
                , and consent to Paw&amp;Book team admin access (audited &amp;
                masked) for account support, billing, and privacy requests. *
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                name="publicListingOptIn"
                defaultChecked={false}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600 shrink-0"
              />
              <span>
                <strong>Optional:</strong> List my shop in the public Paw&amp;Book{" "}
                <Link
                  href="/providers"
                  target="_blank"
                  className="font-semibold text-teal-700 underline"
                >
                  /providers
                </Link>{" "}
                directory (shows only shop name, city/area, services, starting
                price &amp; photos — never your personal email or exact home
                address; you can turn this ON/OFF anytime in Settings).
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition shadow-xs cursor-pointer"
          >
            {isPending ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-teal-700 hover:text-teal-800"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
