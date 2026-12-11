// Supabase Edge Function: notify-new-booking
// Triggered by a Supabase Database Webhook on INSERT into public.bookings.
//
// Sends notifications across enabled channels:
// 1. Telegram Bot API (FREE, instant) — if the shop has `telegram_chat_id` connected
//    and `TELEGRAM_BOT_TOKEN` is set in Supabase secrets. Includes inline buttons
//    [Open Dashboard] and [WhatsApp Client].
// 2. Resend Email — if `RESEND_API_KEY` is set in Supabase secrets, sends to
//    `businesses.notification_email` (falling back to `owner_email`).
//
// SAFETY GUARANTEE:
// - If Telegram or Email fails, we NEVER delete or roll back the booking.
// - Every send attempt is logged to `public.notification_logs`, and the in-app
//   "New" badge + Realtime dashboard always stays active as fallback.
// - Never put TELEGRAM_BOT_TOKEN or RESEND_API_KEY in frontend / NEXT_PUBLIC_.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type BookingInsertPayload = {
  type?: string;
  table?: string;
  record?: {
    id: string;
    business_id: string;
    service_id: string;
    customer_id: string;
    booking_date: string;
    start_time: string;
    end_time: string;
    price_at_booking: number;
    phone?: string;
    address?: string;
    pet_type?: string;
    check_in_date?: string | null;
    check_out_date?: string | null;
    total_days?: number | null;
    room_label?: string | null;
    service_note?: string | null;
    payment_status?: string;
  };
};

function formatTime12h(timeStr: string): string {
  const [rawH, rawM] = (timeStr ?? "").split(":");
  const h = Number(rawH);
  const m = Number(rawM);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? "PM" : "AM";
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  return `${displayHour}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatPrice(amount: number, currency: string): string {
  const code = (currency ?? "USD").toUpperCase();
  const num = Number(amount);
  if (code === "BDT") {
    return `৳${num.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
  }
  if (code === "INR") {
    return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  }
  if (code === "EUR") {
    return `€${num.toFixed(2)}`;
  }
  if (code === "AED") {
    return `AED ${num.toFixed(2)}`;
  }
  return `$${num.toFixed(2)}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    const payload = (await req.json()) as BookingInsertPayload;
    const record = payload.record;

    if (!record?.id || !record.business_id) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing booking record in payload" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const telegramBotToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    const resendApiKey = Deno.env.get("RESEND_API_KEY") ?? "";
    const appUrl =
      Deno.env.get("APP_URL")?.replace(/\/$/, "") ||
      "https://paw-and-book.netlify.app";

    // NOTE: onboarding@resend.dev can only send to your own Resend account email
    // until a custom domain is verified in Resend.
    const fromEmail =
      Deno.env.get("RESEND_FROM_EMAIL") || "Paw&Book <onboarding@resend.dev>";

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("[notify-new-booking] Missing Supabase env vars");
      return new Response(
        JSON.stringify({ ok: false, error: "Supabase env not configured" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const [businessRes, serviceRes, customerRes] = await Promise.all([
      supabase
        .from("businesses")
        .select(
          "name, currency, owner_email, notification_email, telegram_chat_id"
        )
        .eq("id", record.business_id)
        .single(),
      supabase
        .from("services")
        .select("name, duration_minutes")
        .eq("id", record.service_id)
        .single(),
      supabase
        .from("customers")
        .select(
          "owner_name, phone, address, pet_name, pet_type, vaccine_info, allergies, notes"
        )
        .eq("id", record.customer_id)
        .single(),
    ]);

    const business = businessRes.data;
    const service = serviceRes.data;
    const customer = customerRes.data;

    if (!business) {
      console.error("[notify-new-booking] Business not found:", record.business_id);
      return new Response(
        JSON.stringify({ ok: false, error: "Business not found" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const serviceName = service?.name ?? "Service";
    const timeLabel =
      record.check_in_date && record.check_out_date
        ? `${record.check_in_date} → ${record.check_out_date} (${record.total_days ?? 1} ${(record.total_days ?? 1) === 1 ? "day" : "days"})`
        : `${record.booking_date}, ${formatTime12h(record.start_time)} – ${formatTime12h(record.end_time)}`;
    const roomLabel = (record.room_label ?? "").trim();
    const serviceNote = (record.service_note ?? "").trim();
    const priceLabel = formatPrice(
      Number(record.price_at_booking),
      business.currency ?? "USD"
    );
    const clientName = customer?.owner_name ?? "Client";
    const petName = customer?.pet_name ?? "Pet";
    const petType = (record.pet_type || customer?.pet_type || "Dog").trim();
    const phone = (record.phone || customer?.phone || "").trim();
    const waDigits = phone.replace(/\D/g, "");
    const whatsappUrl = waDigits ? `https://wa.me/${waDigits}` : "";
    const address = (record.address || customer?.address || "").trim();
    const vaccine = (customer?.vaccine_info ?? "").trim();
    const allergies = (customer?.allergies ?? "").trim();
    const notes = (customer?.notes ?? "").trim();
    const paymentLabel =
      record.payment_status === "paid" ? "Paid" : "Unpaid (pay at shop)";
    const dashboardLink = `${appUrl}/dashboard`;

    const results: Record<string, string> = {};

    // =========================================================================
    // 1. TELEGRAM BOT NOTIFICATION (free, instant)
    // =========================================================================
    if (business.telegram_chat_id && telegramBotToken) {
      try {
        const tgLines = [
          `🐾 New Booking — ${business.name}`,
          ``,
          `✂️ Service: ${serviceName} (${priceLabel})`,
          `📅 Schedule: ${timeLabel}`,
          roomLabel ? `🛏️ Room: ${roomLabel}` : null,
          serviceNote ? `🏷️ Service Note: ${serviceNote}` : null,
          `👤 Client: ${clientName}`,
          `🐶 Pet: ${petName} (${petType})`,
          `📞 Phone: ${phone || "Not provided"}`,
          address ? `📍 Address: ${address}` : null,
          vaccine ? `💉 Vaccine: ${vaccine}` : null,
          allergies ? `⚠️ Allergies: ${allergies}` : null,
          notes ? `📝 Notes: ${notes}` : null,
          `💳 Payment: ${paymentLabel}`,
        ].filter(Boolean);

        const inlineButtons: Array<{ text: string; url: string }> = [
          { text: "Open Dashboard", url: dashboardLink },
        ];
        if (whatsappUrl) {
          inlineButtons.push({ text: "WhatsApp Client", url: whatsappUrl });
        }

        const tgRes = await fetch(
          `https://api.telegram.org/bot${telegramBotToken}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: business.telegram_chat_id,
              text: tgLines.join("\n"),
              reply_markup: {
                inline_keyboard: [inlineButtons],
              },
            }),
          }
        );

        const tgBody = await tgRes.text();
        if (!tgRes.ok) {
          console.error(
            `[notify-new-booking] Telegram send failed (${tgRes.status}) — booking ${record.id} preserved:`,
            tgBody
          );
          results.telegram = "failed";
          await supabase.from("notification_logs").insert({
            business_id: record.business_id,
            booking_id: record.id,
            channel: "telegram",
            status: "failed",
            detail: tgBody.slice(0, 300),
          });
        } else {
          results.telegram = "sent";
          await Promise.all([
            supabase
              .from("businesses")
              .update({
                last_telegram_notification_at: new Date().toISOString(),
              })
              .eq("id", record.business_id),
            supabase.from("notification_logs").insert({
              business_id: record.business_id,
              booking_id: record.id,
              channel: "telegram",
              status: "sent",
              detail: `Sent to chat ${business.telegram_chat_id}`,
            }),
          ]);
        }
      } catch (tgErr) {
        console.error(
          "[notify-new-booking] Telegram exception — booking preserved:",
          tgErr
        );
        results.telegram = "failed";
        await supabase.from("notification_logs").insert({
          business_id: record.business_id,
          booking_id: record.id,
          channel: "telegram",
          status: "failed",
          detail: tgErr instanceof Error ? tgErr.message : "Telegram error",
        });
      }
    } else {
      results.telegram = "skipped";
    }

    // =========================================================================
    // 2. EMAIL NOTIFICATION VIA RESEND (fallback / parallel if RESEND_API_KEY set)
    // =========================================================================
    const toEmail =
      (business.notification_email ?? "").trim() ||
      (business.owner_email ?? "").trim();

    if (resendApiKey && toEmail) {
      try {
        const subject = `New booking — ${serviceName} — ${record.booking_date}, ${formatTime12h(record.start_time)} — Paw&Book`;

        const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #1c1917;">
            <h2 style="color: #0d9488; margin-bottom: 4px;">New Booking for ${escapeHtml(business.name)}</h2>
            <p style="color: #57534e; margin-top: 0;">A pet owner just booked an appointment via Paw&amp;Book.</p>

            <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Service:</strong></td><td style="padding: 6px 0;">${escapeHtml(serviceName)} (${escapeHtml(priceLabel)})</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Date &amp; Time:</strong></td><td style="padding: 6px 0;">${escapeHtml(record.booking_date)}, ${escapeHtml(timeLabel)}</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Client:</strong></td><td style="padding: 6px 0;">${escapeHtml(clientName)}</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Phone:</strong></td><td style="padding: 6px 0;">${escapeHtml(phone || "Not provided")}${whatsappUrl ? ` — <a href="${whatsappUrl}" style="color: #059669; font-weight: 600;">Open WhatsApp</a>` : ""}</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Pet:</strong></td><td style="padding: 6px 0;">${escapeHtml(petName)} (${escapeHtml(petType)})</td></tr>
              ${address ? `<tr><td style="padding: 6px 0; color: #57534e;"><strong>Address:</strong></td><td style="padding: 6px 0;">${escapeHtml(address)}</td></tr>` : ""}
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Vaccine:</strong></td><td style="padding: 6px 0;">${escapeHtml(vaccine || "Not listed")}</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Allergies:</strong></td><td style="padding: 6px 0;">${escapeHtml(allergies || "None listed")}</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Notes:</strong></td><td style="padding: 6px 0;">${escapeHtml(notes || "None")}</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;"><strong>Payment:</strong></td><td style="padding: 6px 0;">${escapeHtml(paymentLabel)}</td></tr>
            </table>

            <p style="margin-top: 20px;">
              <a href="${dashboardLink}" style="display: inline-block; background: #0d9488; color: #ffffff; padding: 10px 18px; border-radius: 10px; text-decoration: none; font-weight: 600;">
                Open Paw&amp;Book Dashboard
              </a>
            </p>
          </div>
        `;

        const text = [
          `New Booking for ${business.name}`,
          `Service: ${serviceName} (${priceLabel})`,
          `Date & Time: ${record.booking_date}, ${timeLabel}`,
          `Client: ${clientName}`,
          `Phone: ${phone || "Not provided"}${whatsappUrl ? ` (WhatsApp: ${whatsappUrl})` : ""}`,
          `Pet: ${petName} (${petType})`,
          address ? `Address: ${address}` : null,
          `Vaccine: ${vaccine || "Not listed"}`,
          `Allergies: ${allergies || "None listed"}`,
          `Notes: ${notes || "None"}`,
          `Payment: ${paymentLabel}`,
          `Dashboard: ${dashboardLink}`,
        ]
          .filter(Boolean)
          .join("\n");

        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [toEmail],
            subject,
            html,
            text,
          }),
        });

        const resendBody = await resendRes.text();
        if (!resendRes.ok) {
          console.error(
            `[notify-new-booking] Resend error (${resendRes.status}) — booking ${record.id} preserved:`,
            resendBody
          );
          results.email = "failed";
          await supabase.from("notification_logs").insert({
            business_id: record.business_id,
            booking_id: record.id,
            channel: "email",
            status: "failed",
            detail: resendBody.slice(0, 300),
          });
        } else {
          results.email = "sent";
          await supabase.from("notification_logs").insert({
            business_id: record.business_id,
            booking_id: record.id,
            channel: "email",
            status: "sent",
            detail: `Sent to ${toEmail}`,
          });
        }
      } catch (emailErr) {
        console.error(
          "[notify-new-booking] Email exception — booking preserved:",
          emailErr
        );
        results.email = "failed";
      }
    } else {
      results.email = "skipped";
    }

    return new Response(
      JSON.stringify({ ok: true, bookingId: record.id, results }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(
      "[notify-new-booking] Unexpected error — booking preserved:",
      err
    );
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Unknown error",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
});
