// Supabase Edge Function: telegram-webhook
// Receives Telegram Bot API updates when a provider opens https://t.me/<BOT_USERNAME>?start=<link_code>
// and taps Start.
//
// SECURITY:
// - TELEGRAM_BOT_TOKEN lives ONLY in Supabase Edge Function secrets (never in frontend/GitHub).
// - TELEGRAM_WEBHOOK_SECRET lives ONLY in Supabase Edge Function secrets and is passed to Telegram
//   setWebhook as `secret_token`. Every incoming POST MUST present a matching
//   `x-telegram-bot-api-secret-token` header or we reject with HTTP 401.
// - chat_id is ONLY saved when the one-time `link_code` matches an unused, non-expired row in
//   `public.telegram_link_codes` linked to a real business.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type TelegramUpdate = {
  message?: {
    text?: string;
    chat?: { id: number | string; type?: string };
    from?: { username?: string; first_name?: string; last_name?: string };
  };
};

async function sendTelegramReply(
  botToken: string,
  chatId: string,
  text: string
) {
  const res = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    }
  );
  if (!res.ok) {
    console.error(
      `[telegram-webhook] sendMessage failed (${res.status}):`,
      await res.text()
    );
  }
}

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    const expectedSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
    const providedSecret =
      req.headers.get("x-telegram-bot-api-secret-token") ?? "";

    if (!expectedSecret || providedSecret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized webhook" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!botToken || !supabaseUrl || !serviceRoleKey) {
      console.error("[telegram-webhook] Missing required Supabase/Telegram secrets");
      return new Response(JSON.stringify({ ok: false }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const update = (await req.json()) as TelegramUpdate;
    const message = update.message;
    const chatId = message?.chat?.id ? String(message.chat.id) : "";
    const text = (message?.text ?? "").trim();

    if (!chatId || !text) {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Check for /start <link_code>
    const match = text.match(
      /^\/start(?:@[a-zA-Z0-9_]+)?(?:\s+([a-zA-Z0-9_-]{8,64}))?$/
    );

    if (!match) {
      await sendTelegramReply(
        botToken,
        chatId,
        "Hi! To connect Paw&Book alerts, open your Paw&Book dashboard → Hours & Settings → Telegram Notifications and tap 'Connect Telegram'."
      );
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const linkCode = match[1];
    if (!linkCode) {
      await sendTelegramReply(
        botToken,
        chatId,
        "Welcome to Paw&Book! Open your Paw&Book dashboard → Hours & Settings → Telegram Notifications and tap 'Connect Telegram' to link your shop."
      );
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Verify link_code exists, is unused, and has not expired
    const { data: codeRow } = await supabase
      .from("telegram_link_codes")
      .select("code, business_id, expires_at, used_at")
      .eq("code", linkCode)
      .maybeSingle();

    if (
      !codeRow ||
      codeRow.used_at !== null ||
      Date.parse(codeRow.expires_at) <= Date.now()
    ) {
      await sendTelegramReply(
        botToken,
        chatId,
        "This Paw&Book connection link is invalid or expired. Please go to Settings → Telegram Notifications and click 'Connect Telegram' for a fresh link."
      );
      return new Response(JSON.stringify({ ok: true, linked: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Confirm real business exists
    const { data: business } = await supabase
      .from("businesses")
      .select("id, name")
      .eq("id", codeRow.business_id)
      .maybeSingle();

    if (!business) {
      await sendTelegramReply(
        botToken,
        chatId,
        "We could not find that Paw&Book shop. Please try generating a new link from Settings."
      );
      return new Response(JSON.stringify({ ok: true, linked: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const username = message?.from?.username
      ? `@${message.from.username}`
      : [message?.from?.first_name, message?.from?.last_name]
          .filter(Boolean)
          .join(" ") || "Telegram User";

    const nowIso = new Date().toISOString();

    // Mark code used and save telegram_chat_id + telegram_username on the business
    await Promise.all([
      supabase
        .from("telegram_link_codes")
        .update({ used_at: nowIso })
        .eq("code", linkCode),
      supabase
        .from("businesses")
        .update({
          telegram_chat_id: chatId,
          telegram_username: username,
          telegram_connected_at: nowIso,
        })
        .eq("id", business.id),
    ]);

    await sendTelegramReply(
      botToken,
      chatId,
      `Connected to Paw&Book for ${business.name}. You will get new booking alerts here.`
    );

    return new Response(
      JSON.stringify({ ok: true, linked: true, businessId: business.id }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[telegram-webhook] Unexpected error:", err);
    return new Response(JSON.stringify({ ok: false }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
});
