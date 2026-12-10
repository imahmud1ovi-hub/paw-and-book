import assert from "node:assert/strict";
import test from "node:test";
import {
  computeAvailableSlots,
  formatPrice,
  formatTime12h,
  slugifyBusinessName,
} from "./format.ts";

test("computeAvailableSlots hides overlapping bookings and respects closing time", () => {
  const slots = computeAvailableSlots({
    openTime: "09:00:00",
    closeTime: "12:00:00",
    durationMinutes: 60,
    bookedSlots: [{ start_time: "10:00:00", end_time: "11:00:00" }],
  });

  // 09:00-10:00 is free; 09:30-10:30, 10:00-11:00, 10:30-11:30 overlap 10:00-11:00; 11:00-12:00 is free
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

test("formatPrice defaults to USD and supports BDT", () => {
  assert.equal(formatPrice(45), "$45.00");
  assert.equal(formatPrice(25, "USD"), "$25.00");
  assert.equal(formatPrice(1500, "BDT"), "৳1,500");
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
