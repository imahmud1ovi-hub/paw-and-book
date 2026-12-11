import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGoogleMapsLink,
  calculateFosteringTotal,
  calculateStayDays,
  formatRoomBadge,
  formatRoomCellCode,
  hasRoomEligibleServices,
  resolvePriceForPetType,
  sanitizeExternalUrl,
} from "./fostering.ts";

test("resolvePriceForPetType returns custom Dog, Cat, Other prices with base fallback", () => {
  const pricing = {
    price: 20,
    price_dog: 25,
    price_cat: 18,
    price_other: 15,
  };
  assert.equal(resolvePriceForPetType(pricing, "Dog"), 25);
  assert.equal(resolvePriceForPetType(pricing, "Cat"), 18);
  assert.equal(resolvePriceForPetType(pricing, "Rabbit"), 15);
  assert.equal(resolvePriceForPetType(pricing, "Other"), 15);
  assert.equal(
    resolvePriceForPetType({ price: 20, price_dog: 25, price_cat: null }, "Cat"),
    20
  );
});

test("calculateStayDays and calculateFosteringTotal compute per-day cost for 1 to many days", () => {
  assert.equal(calculateStayDays("2026-12-12", "2026-12-12"), 1);
  assert.equal(calculateStayDays("2026-12-12", "2026-12-13"), 1);
  assert.equal(calculateStayDays("2026-12-12", "2026-12-17"), 5);

  const result = calculateFosteringTotal({
    servicePricing: { price: 15, price_dog: 18, price_cat: 12 },
    roomPricing: {
      price_per_day: 25,
      price_dog: 30,
      price_cat: 22,
      price_other: 20,
    },
    petType: "Cat",
    checkInDate: "2026-12-12",
    checkOutDate: "2026-12-16",
  });

  assert.equal(result.days, 4);
  assert.equal(result.dailyRate, 22);
  assert.equal(result.total, 88);
});

test("hasRoomEligibleServices enables room features only when fostering or sitting exists", () => {
  assert.equal(
    hasRoomEligibleServices([{ service_type: "grooming" }, { service_type: "walking" }]),
    false
  );
  assert.equal(
    hasRoomEligibleServices([{ service_type: "grooming" }, { service_type: "fostering" }]),
    true
  );
  assert.equal(
    hasRoomEligibleServices([{ service_type: "sitting" }]),
    true
  );
  assert.equal(formatRoomCellCode("ap", 3), "AP-3");
  assert.equal(formatRoomBadge("ac", "premium"), "AC • Premium");
  assert.equal(formatRoomBadge("non_ac", "economy"), "Non-AC • Economy");
});

test("sanitizeExternalUrl and buildGoogleMapsLink normalize URLs safely", () => {
  assert.equal(sanitizeExternalUrl("instagram.com/happypaws"), "https://instagram.com/happypaws");
  assert.equal(sanitizeExternalUrl("javascript:alert(1)"), "");
  assert.equal(
    buildGoogleMapsLink("https://maps.google.com/?q=Dhaka", "Dhaka"),
    "https://maps.google.com/?q=Dhaka"
  );
  assert.match(
    buildGoogleMapsLink("", "Banani, Dhaka"),
    /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Banani/
  );
});
