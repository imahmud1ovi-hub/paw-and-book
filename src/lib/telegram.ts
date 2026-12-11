/**
 * Pure helpers for Telegram bot deep-linking & payload formatting.
 * NOTE: Never put TELEGRAM_BOT_TOKEN here — only the public bot username is used client-side.
 */

export function sanitizeBotUsername(raw: string | undefined | null): string {
  return (raw ?? "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9_]/g, "");
}

export function buildTelegramDeepLink(
  botUsername: string,
  linkCode: string
): string {
  const cleanBot = sanitizeBotUsername(botUsername);
  const cleanCode = linkCode.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanBot || !cleanCode) return "";
  return `https://t.me/${cleanBot}?start=${cleanCode}`;
}

export function buildTelegramWebLink(
  botUsername: string,
  linkCode: string
): string {
  const cleanBot = sanitizeBotUsername(botUsername);
  const cleanCode = linkCode.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanBot || !cleanCode) return "";
  const tgAddr = `tg://resolve?domain=${cleanBot}&start=${cleanCode}`;
  return `https://web.telegram.org/k/#?tgaddr=${encodeURIComponent(tgAddr)}`;
}

export function buildTelegramStartCommand(linkCode: string): string {
  const cleanCode = linkCode.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  return cleanCode ? `/start ${cleanCode}` : "";
}

export function extractStartCodeFromTelegramText(text: string): string | null {
  const match = text.trim().match(/^\/start(?:@[a-zA-Z0-9_]+)?\s+([a-zA-Z0-9_-]{8,64})$/);
  return match ? match[1] : null;
}

export function buildTelegramBookingAlert(params: {
  businessName: string;
  serviceName: string;
  bookingDate: string;
  timeRange: string;
  priceLabel: string;
  clientName: string;
  petName: string;
  petType: string;
  phone: string;
  address?: string;
  vaccineInfo?: string;
  allergies?: string;
  notes?: string;
  paymentStatus: string;
  dashboardUrl: string;
}): {
  text: string;
  reply_markup: {
    inline_keyboard: Array<Array<{ text: string; url: string }>>;
  };
} {
  const lines = [
    `🐾 New Booking — ${params.businessName}`,
    ``,
    `✂️ Service: ${params.serviceName} (${params.priceLabel})`,
    `📅 Date & Time: ${params.bookingDate}, ${params.timeRange}`,
    `👤 Client: ${params.clientName}`,
    `🐶 Pet: ${params.petName} (${params.petType || "Dog"})`,
    `📞 Phone: ${params.phone || "Not provided"}`,
    params.address ? `📍 Address: ${params.address}` : null,
    params.vaccineInfo ? `💉 Vaccine: ${params.vaccineInfo}` : null,
    params.allergies ? `⚠️ Allergies: ${params.allergies}` : null,
    params.notes ? `📝 Notes: ${params.notes}` : null,
    `💳 Payment: ${params.paymentStatus === "paid" ? "Paid" : "Unpaid (pay at shop)"}`,
  ].filter((line): line is string => line !== null);

  const waDigits = (params.phone ?? "").replace(/\D/g, "");
  const buttons: Array<{ text: string; url: string }> = [
    { text: "Open Dashboard", url: params.dashboardUrl },
  ];
  if (waDigits) {
    buttons.push({
      text: "WhatsApp Client",
      url: `https://wa.me/${waDigits}`,
    });
  }

  return {
    text: lines.join("\n"),
    reply_markup: {
      inline_keyboard: [buttons],
    },
  };
}
