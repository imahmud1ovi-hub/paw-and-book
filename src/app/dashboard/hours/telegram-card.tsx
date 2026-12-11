"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  Send,
  Smartphone,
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
  const [webConnectUrl, setWebConnectUrl] = useState<string | null>(null);
  const [startCommand, setStartCommand] = useState<string | null>(null);
  const [resolvedBot, setResolvedBot] = useState<string>(botUsername);
  const [copiedCommand, setCopiedCommand] = useState(false);
  const [feedback, setFeedback] = useState<TelegramActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const isConnected = Boolean(business.telegram_chat_id);

  // Auto-poll every 4s while a fresh link is active so Settings flips to Connected automatically
  useEffect(() => {
    if (isConnected || !connectUrl) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      router.refresh();
      if (ticks >= 45) {
        window.clearInterval(timer);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isConnected, connectUrl, router]);

  function handleConnect() {
    if (isReadOnly) return;
    setFeedback(null);
    setCopiedCommand(false);
    startTransition(async () => {
      const res = await generateTelegramLinkAction();
      setFeedback(res);
      if (res.connectUrl) {
        setConnectUrl(res.connectUrl);
        setWebConnectUrl(res.webConnectUrl ?? null);
        setStartCommand(res.startCommand ?? null);
        if (res.botUsername) setResolvedBot(res.botUsername);
      }
    });
  }

  async function handleCopyCommand() {
    if (!startCommand) return;
    try {
      await navigator.clipboard.writeText(startCommand);
      setCopiedCommand(true);
      window.setTimeout(() => setCopiedCommand(false), 2500);
    } catch {
      // Fallback for restricted clipboard contexts
      const el = document.createElement("textarea");
      el.value = startCommand;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopiedCommand(true);
      window.setTimeout(() => setCopiedCommand(false), 2500);
    }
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
    setWebConnectUrl(null);
    setStartCommand(null);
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
                {isPending
                  ? "Generating link..."
                  : connectUrl
                    ? "Generate Fresh Link"
                    : "Connect Telegram"}
              </button>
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

          {connectUrl && (
            <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={connectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition"
                >
                  <Smartphone className="h-4 w-4" />
                  Open Telegram App (Phone / Desktop)
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                {webConnectUrl && (
                  <a
                    href={webConnectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-sky-300 bg-white hover:bg-sky-50 text-sky-900 text-sm font-semibold transition"
                  >
                    <Globe className="h-4 w-4 text-sky-600" />
                    Open in Telegram Web (PC Browser)
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {startCommand && (
                <div className="rounded-lg bg-white border border-sky-200/80 p-3 space-y-2">
                  <p className="text-xs text-stone-600">
                    <strong>On PC / Telegram Web?</strong> Click{" "}
                    <strong>Open in Telegram Web</strong> above and tap{" "}
                    <strong>Start</strong>. If Telegram Web opens without a
                    Start button, copy and send this message to{" "}
                    <strong>@{resolvedBot || "PawAndBookBot"}</strong>:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-stone-100 text-stone-900 text-xs font-mono select-all">
                      {startCommand}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyCommand}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      {copiedCommand ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy command
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <p className="text-xs text-sky-900/80">
                Waiting for Telegram confirmation… this page updates
                automatically once you press Start or send the command.
              </p>
            </div>
          )}

          {!connectUrl && (
            <p className="text-xs text-stone-500">
              Click <strong>Connect Telegram</strong> to get links for both{" "}
              <strong>Telegram App</strong> (phone/desktop) and{" "}
              <strong>Telegram Web</strong> (PC browser).
            </p>
          )}
        </div>
      )}
    </section>
  );
}
