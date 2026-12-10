// Supabase Edge Function: notify-new-booking
// Triggered by a Supabase Database Webhook on INSERT into public.bookings.
//
// IMPORTANT NOTES:
// 1. Store RESEND_API_KEY ONLY as a Supabase secret (`supabase secrets set RESEND_API_KEY=...`).
//    NEVER expose RESEND_API_KEY in Next.js frontend / NEXT_PUBLIC_ env vars.
// 2. For now this defaults to `onboarding@resend.dev` which can ONLY send to your own
//    Resend account email until you verify a custom domain in Resend. Once your domain
//    is verified, set the `RESEND_FROM_EMAIL` Supabase secret (e.g. `Paw&Book <bookings@pawandbook.com>`).
// 3. If sending the email fails for any reason, we NEVER delete or modify the booking —
//    we log the error and return cleanly.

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
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const appUrl =
      Deno.env.get("APP_URL")?.replace(/\/$/, "") ||
      "https://paw-and-book.vercel.app";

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

    if (!resendApiKey) {
      console.error(
        "[notify-new-booking] RESEND_API_KEY secret is not set — skipping email (booking preserved)"
      );
      return new Response(
        JSON.stringify({ ok: false, error: "RESEND_API_KEY not configured" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const [businessRes, serviceRes, customerRes] = await Promise.all([
      supabase
        .from("businesses")
        .select("name, currency, owner_email, notification_email")
        .eq("id", record.business_id)
        .single(),
      supabase
        .from("services")
        .select("name, duration_minutes")
        .eq("id", record.service_id)
        .single(),
      supabase
        .from("customers")
        .select("owner_name, phone, address, pet_name, pet_type, vaccine_info, allergies, notes")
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

    const toEmail =
      (business.notification_email ?? "").trim() ||
      (business.owner_email ?? "").trim();

    if (!toEmail) {
      console.error(
        "[notify-new-booking] No notification_email or owner_email on business:",
        record.business_id
      );
      return new Response(
        JSON.stringify({ ok: false, error: "No recipient email configured" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const serviceName = service?.name ?? "Service";
    const timeLabel = `${formatTime12h(record.start_time)} – ${formatTime12h(record.end_time)}`;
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
    const vaccine = (customer?.vaccine_info ?? "").trim() || "Not listed";
    const allergies = (customer?.allergies ?? "").trim() || "None listed";
    const notes = (customer?.notes ?? "").trim() || "None";
    const paymentLabel =
      record.payment_status === "paid" ? "Paid" : "Unpaid (pay at shop)";
    const dashboardLink = `${appUrl}/dashboard`;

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
          <tr><td style="padding: 6px 0; color: #57534e;"><strong>Vaccine:</strong></td><td style="padding: 6px 0;">${escapeHtml(vaccine)}</td></tr>
          <tr><td style="padding: 6px 0; color: #57534e;"><strong>Allergies:</strong></td><td style="padding: 6px 0;">${escapeHtml(allergies)}</td></tr>
          <tr><td style="padding: 6px 0; color: #57534e;"><strong>Notes:</strong></td><td style="padding: 6px 0;">${escapeHtml(notes)}</td></tr>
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
      `Vaccine: ${vaccine}`,
      `Allergies: ${allergies}`,
      `Notes: ${notes}`,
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
      return new Response(
        JSON.stringify({ ok: false, error: resendBody }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true, to: toEmail, bookingId: record.id }),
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
