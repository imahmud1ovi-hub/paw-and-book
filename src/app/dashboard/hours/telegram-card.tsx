"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Send,
  Unlink,
} from "lucide-react";
import type { Business } from "@/types/database";
import {
  disconnectTelegramAction,
  generateTelegramLinkAction,
  sendTelegramTestAction,
  type TelegramActionResult,
} from "./telegram-actions";

export function TelegramSettingsCard({
  business,
  botUsername,
  isReadOnly,
}: {
  business: Business;
  botUsername: string;
  isReadOnly: boolean;
}) {
  const router = useRouter();
  const [connectUrl, setConnectUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<TelegramActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const isConnected = Boolean(business.telegram_chat_id);

  function handleConnect() {
    if (isReadOnly) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await generateTelegramLinkAction();
      setFeedback(res);
      if (res.connectUrl) {
        setConnectUrl(res.connectUrl);
        window.open(res.connectUrl, "_blank", "noopener,noreferrer");
      }
    });
  }

  function handleSendTest() {
    setFeedback(null);
    startTransition(async () => {
      const res = await sendTelegramTestAction();
      setFeedback(res);
      if (!res.error) router.refresh();
    });
  }

  function handleDisconnect() {
    if (isReadOnly) return;
    if (
      !confirm(
        "Disconnect Telegram? You will stop receiving instant Telegram alerts for new bookings."
      )
    ) {
      return;
    }
    setFeedback(null);
    setConnectUrl(null);
    startTransition(async () => {
      const res = await disconnectTelegramAction();
      setFeedback(res);
      router.refresh();
    });
  }

  return (
    <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Send className="h-4 w-4 text-sky-600" />
            Telegram Notifications (Free &amp; Instant)
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Get instant booking alerts on Telegram with one-tap{" "}
            <strong>Open Dashboard</strong> and{" "}
            <strong>WhatsApp Client</strong> buttons.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
            isConnected
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-stone-100 text-stone-600 border-stone-200"
          }`}
        >
          {isConnected ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Connected
            </>
          ) : (
            "Not connected"
          )}
        </span>
      </div>

      {feedback?.error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          {feedback.error}
        </div>
      )}
      {feedback?.success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {feedback.success}
        </div>
      )}

      {isConnected ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-stone-50 border border-stone-200/80 px-4 py-3 text-xs text-stone-700 space-y-1">
            <div>
              <strong>Connected account:</strong>{" "}
              {business.telegram_username || "Telegram Chat"}
            </div>
            {business.telegram_connected_at && (
              <div>
                <strong>Connected on:</strong>{" "}
                {new Date(business.telegram_connected_at).toLocaleString()}
              </div>
            )}
            {business.last_telegram_notification_at && (
              <div>
                <strong>Last alert sent:</strong>{" "}
                {new Date(
                  business.last_telegram_notification_at
                ).toLocaleString()}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSendTest}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {isPending ? "Sending..." : "Send Test Message"}
            </button>

            {!isReadOnly && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-60 text-sm font-semibold transition cursor-pointer"
              >
                <Unlink className="h-4 w-4" />
                Disconnect
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {!botUsername && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
              Telegram bot setup is pending — once your bot username is set in
              hosting settings (<code>NEXT_PUBLIC_TELEGRAM_BOT_USERNAME</code>),
              clicking Connect Telegram below will open your bot automatically.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!isReadOnly && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleConnect}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer shadow-xs"
              >
                <Send className="h-4 w-4" />
                {isPending ? "Generating link..." : "Connect Telegram"}
              </button>
            )}

            {connectUrl && (
              <a
                href={connectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 text-sm font-semibold transition"
              >
                Open Telegram &amp; Press Start
                <ExternalLink className="h-4 w-4" />
              </a>
            )}

            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh status
            </button>
          </div>

          <p className="text-xs text-stone-500">
            Click <strong>Connect Telegram</strong>, tap <strong>Start</strong>{" "}
            inside Telegram, then click <strong>Refresh status</strong> here.
          </p>
        </div>
      )}
    </section>
  );
}
