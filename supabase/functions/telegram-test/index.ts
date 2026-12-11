// Supabase Edge Function: telegram-test
// Authenticated endpoint called by Settings -> "Send Test Message".
// Verifies the caller's Supabase user JWT and sends a test Telegram alert to their own business's
// connected telegram_chat_id using the Supabase secret TELEGRAM_BOT_TOKEN.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    const appUrl =
      Deno.env.get("APP_URL")?.replace(/\/$/, "") ||
      "https://paw-and-book.netlify.app";

    if (!botToken) {
      return new Response(
        JSON.stringify({
          ok: false,
          error:
            "TELEGRAM_BOT_TOKEN is not configured in Supabase Edge Function secrets yet.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Verify caller identity using their JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: business } = await adminClient
      .from("businesses")
      .select("id, name, telegram_chat_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!business?.telegram_chat_id) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Telegram is not connected for this shop yet.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const text = [
      `🐾 Test Alert — ${business.name}`,
      ``,
      `Your Telegram connection is working! New Paw&Book bookings will arrive here right away.`,
    ].join("\n");

    const tgRes = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: business.telegram_chat_id,
          text,
          reply_markup: {
            inline_keyboard: [
              [{ text: "Open Dashboard", url: `${appUrl}/dashboard` }],
            ],
          },
        }),
      }
    );

    const tgBody = await tgRes.text();

    if (!tgRes.ok) {
      await adminClient.from("notification_logs").insert({
        business_id: business.id,
        channel: "telegram",
        status: "failed",
        detail: `test: ${tgBody.slice(0, 300)}`,
      });
      return new Response(
        JSON.stringify({ ok: false, error: `Telegram API error: ${tgBody}` }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const nowIso = new Date().toISOString();
    await Promise.all([
      adminClient
        .from("businesses")
        .update({ last_telegram_notification_at: nowIso })
        .eq("id", business.id),
      adminClient.from("notification_logs").insert({
        business_id: business.id,
        channel: "telegram",
        status: "sent",
        detail: "test message",
      }),
    ]);

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[telegram-test] Unexpected error:", err);
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Unknown error",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
});
