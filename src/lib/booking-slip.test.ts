import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBookingQrPayload,
  encodeCode39Modules,
  formatBookingRef,
} from "./booking-slip.ts";

test("formatBookingRef creates a consistent PB-XXXXXXXX reference code", () => {
  assert.equal(
    formatBookingRef("8f3a12c9-4e11-4abc-9def-1234567890ab"),
    "PB-8F3A12C9"
  );
  assert.equal(formatBookingRef(""), "PB-00000000");
});

test("buildBookingQrPayload includes verified booking proof fields", () => {
  const payload = buildBookingQrPayload(
    {
      bookingId: "8f3a12c9-4e11-4abc-9def-1234567890ab",
      businessName: "Happy Paws Grooming",
      serviceName: "Pet Fostering",
      bookingDate: "2026-12-12",
      startTime: "09:00:00",
      endTime: "18:00:00",
      checkInDate: "2026-12-12",
      checkOutDate: "2026-12-15",
      totalDays: 3,
      roomLabel: "AC Premium Suite (AC • Premium) — Cell AP-2",
      ownerName: "Amina Rahman",
      phone: "+880 1712 345678",
      petName: "Milo",
      petType: "Cat",
      priceLabel: "$66.00",
      paymentStatus: "unpaid",
    },
    "2026-12-12 → 2026-12-15 (3 days)"
  );

  assert.match(payload, /Ref: PB-8F3A12C9/);
  assert.match(payload, /Happy Paws Grooming/);
  assert.match(payload, /Cell AP-2/);
  assert.match(payload, /Milo \(Cat\)/);
  assert.match(payload, /\$66\.00/);
});

test("encodeCode39Modules produces valid alternating bars/spaces with start & stop guards", () => {
  const modules = encodeCode39Modules("PB-8F3A12C9");
  assert.ok(modules.length > 50);
  assert.equal(modules[0].isBar, true);
  assert.equal(modules[modules.length - 1].isBar, true);
  for (const mod of modules) {
    assert.ok(mod.width === 1 || mod.width === 3);
  }
});
