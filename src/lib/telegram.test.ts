import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTelegramBookingAlert,
  buildTelegramDeepLink,
  buildTelegramStartCommand,
  buildTelegramWebLink,
  extractStartCodeFromTelegramText,
  sanitizeBotUsername,
} from "./telegram.ts";

test("sanitizeBotUsername and buildTelegramDeepLink build clean https://t.me/<bot>?start=<code> URL", () => {
  assert.equal(sanitizeBotUsername("@PawAndBookBot"), "PawAndBookBot");
  assert.equal(
    buildTelegramDeepLink("@PawAndBookBot", "pb_abc123456789"),
    "https://t.me/PawAndBookBot?start=pb_abc123456789"
  );
  assert.equal(buildTelegramDeepLink("", "pb_abc123456789"), "");
  assert.equal(
    buildTelegramWebLink("@PawAndBookBot", "pb_abc123456789"),
    "https://web.telegram.org/k/#?tgaddr=tg%3A%2F%2Fresolve%3Fdomain%3DPawAndBookBot%26start%3Dpb_abc123456789"
  );
  assert.equal(
    buildTelegramStartCommand("pb_abc123456789"),
    "/start pb_abc123456789"
  );
});

test("extractStartCodeFromTelegramText extracts valid one-time link codes and rejects plain /start", () => {
  assert.equal(
    extractStartCodeFromTelegramText("/start pb_1234567890abcdef"),
    "pb_1234567890abcdef"
  );
  assert.equal(
    extractStartCodeFromTelegramText("/start@PawAndBookBot pb_1234567890abcdef"),
    "pb_1234567890abcdef"
  );
  assert.equal(extractStartCodeFromTelegramText("/start"), null);
  assert.equal(extractStartCodeFromTelegramText("hello"), null);
});

test("buildTelegramBookingAlert formats booking details with Open Dashboard and WhatsApp Client buttons", () => {
  const payload = buildTelegramBookingAlert({
    businessName: "Happy Paws",
    serviceName: "Full Grooming",
    bookingDate: "2026-12-12",
    timeRange: "10:00 AM – 11:00 AM",
    priceLabel: "$45.00",
    clientName: "Amina Rahman",
    petName: "Milo",
    petType: "Dog",
    phone: "+351 912 345 678",
    address: "Rua das Flores 12, Lisbon",
    notes: "Shy around dryers",
    paymentStatus: "unpaid",
    dashboardUrl: "https://paw-and-book.netlify.app/dashboard",
  });

  assert.match(payload.text, /Full Grooming \(\$45\.00\)/);
  assert.match(payload.text, /Milo \(Dog\)/);
  assert.match(payload.text, /\+351 912 345 678/);
  assert.match(payload.text, /Rua das Flores 12, Lisbon/);
  assert.match(payload.text, /Unpaid/);

  const row = payload.reply_markup.inline_keyboard[0];
  assert.equal(row.length, 2);
  assert.deepEqual(row[0], {
    text: "Open Dashboard",
    url: "https://paw-and-book.netlify.app/dashboard",
  });
  assert.deepEqual(row[1], {
    text: "WhatsApp Client",
    url: "https://wa.me/351912345678",
  });
});
