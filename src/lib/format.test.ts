import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWhatsAppUrl,
  computeAvailableSlots,
  formatPrice,
  formatTime12h,
  isValidEmail,
  isValidInternationalPhone,
  phoneToWhatsAppDigits,
  slugifyBusinessName,
} from "./format.ts";
import { isValidVideoDuration, normalizePetType } from "./pet-types.ts";

test("computeAvailableSlots hides overlapping bookings and respects closing time", () => {
  const slots = computeAvailableSlots({
    openTime: "09:00:00",
    closeTime: "12:00:00",
    durationMinutes: 60,
    bookedSlots: [{ start_time: "10:00:00", end_time: "11:00:00" }],
  });

  assert.deepEqual(slots, ["09:00", "11:00"]);
});

test("computeAvailableSlots returns empty list if service is longer than open window", () => {
  const slots = computeAvailableSlots({
    openTime: "09:00",
    closeTime: "09:30",
    durationMinutes: 60,
    bookedSlots: [],
  });
  assert.deepEqual(slots, []);
});

test("formatPrice defaults to USD and supports BDT, EUR, INR, AED", () => {
  assert.equal(formatPrice(45), "$45.00");
  assert.equal(formatPrice(25, "USD"), "$25.00");
  assert.equal(formatPrice(1500, "BDT"), "৳1,500");
  assert.equal(formatPrice(30, "EUR"), "€30.00");
  assert.equal(formatPrice(1200, "INR"), "₹1,200");
  assert.equal(formatPrice(150, "AED"), "AED 150.00");
});

test("formatTime12h converts 24h strings cleanly", () => {
  assert.equal(formatTime12h("09:00:00"), "9:00 AM");
  assert.equal(formatTime12h("13:30:00"), "1:30 PM");
  assert.equal(formatTime12h("00:15"), "12:15 AM");
});

test("slugifyBusinessName creates clean URL slugs", () => {
  assert.equal(slugifyBusinessName("Happy Paws & Grooming!"), "happy-paws-grooming");
  assert.equal(slugifyBusinessName("   "), "my-pet-shop");
});

test("isValidInternationalPhone accepts international numbers and rejects invalid ones", () => {
  assert.equal(isValidInternationalPhone("+351 912 345 678"), true);
  assert.equal(isValidInternationalPhone("+1 (555) 010-2030"), true);
  assert.equal(isValidInternationalPhone("+8801700000001"), true);
  assert.equal(isValidInternationalPhone("912345678"), false); // missing +
  assert.equal(isValidInternationalPhone("+123"), false); // too short
  assert.equal(isValidInternationalPhone("+351 abc def"), false); // letters
  assert.equal(isValidInternationalPhone(""), false);
});

test("buildWhatsAppUrl strips +, spaces, dashes, and parentheses", () => {
  assert.equal(phoneToWhatsAppDigits("+351 912-345 (678)"), "351912345678");
  assert.equal(
    buildWhatsAppUrl("+351 912 345 678"),
    "https://wa.me/351912345678"
  );
  assert.equal(buildWhatsAppUrl(""), "");
});

test("isValidEmail allows Gmail, Outlook/Hotmail, Yahoo, iCloud, and custom domains", () => {
  assert.equal(isValidEmail("owner@gmail.com"), true);
  assert.equal(isValidEmail("shop@hotmail.com"), true);
  assert.equal(isValidEmail("groomer@outlook.com"), true);
  assert.equal(isValidEmail("pets@yahoo.com"), true);
  assert.equal(isValidEmail("care@icloud.com"), true);
  assert.equal(isValidEmail("bookings@happypaws.pt"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail("missing@domain"), false);
});

test("normalizePetType defaults to Dog and trims custom types", () => {
  assert.equal(normalizePetType(""), "Dog");
  assert.equal(normalizePetType("  Cat  "), "Cat");
  assert.equal(normalizePetType("Guinea pig"), "Guinea pig");
});

test("isValidVideoDuration enforces max 30 seconds", () => {
  assert.equal(isValidVideoDuration(12.5), true);
  assert.equal(isValidVideoDuration(30), true);
  assert.equal(isValidVideoDuration(30.4), true);
  assert.equal(isValidVideoDuration(31), false);
  assert.equal(isValidVideoDuration(0), false);
  assert.equal(isValidVideoDuration(-5), false);
});
