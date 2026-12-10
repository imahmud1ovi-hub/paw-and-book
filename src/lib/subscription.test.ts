import assert from "node:assert/strict";
import test from "node:test";
import {
  TRIAL_DURATION_DAYS,
  evaluateBusinessAccess,
  getEffectiveNotificationEmail,
} from "./subscription.ts";
import { isAdminEmail } from "./admin-auth.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

test("new signup starts with 50-day free trial and no lock", () => {
  const start = new Date("2026-12-10T00:00:00Z");
  const end = new Date(start.getTime() + TRIAL_DURATION_DAYS * DAY_MS);

  const access = evaluateBusinessAccess(
    {
      subscription_status: "trial",
      trial_started_at: start.toISOString(),
      trial_ends_at: end.toISOString(),
    },
    start
  );

  assert.equal(access.effectiveStatus, "trial");
  assert.equal(access.trialDaysLeft, 50);
  assert.equal(access.isReadOnly, false);
  assert.equal(access.isPublicPaused, false);
  assert.equal(access.reminderStage, null);
});

test("trial reminder triggers on Day 40, Day 47, and Day 49", () => {
  const start = new Date("2026-12-10T00:00:00Z");
  const end = new Date(start.getTime() + 50 * DAY_MS);
  const business = {
    subscription_status: "trial" as const,
    trial_started_at: start.toISOString(),
    trial_ends_at: end.toISOString(),
  };

  // Day 40 (10 days left)
  const day40 = evaluateBusinessAccess(
    business,
    new Date(start.getTime() + 40 * DAY_MS)
  );
  assert.equal(day40.reminderStage, 40);
  assert.equal(day40.isReadOnly, false);

  // Day 47 (3 days left)
  const day47 = evaluateBusinessAccess(
    business,
    new Date(start.getTime() + 47 * DAY_MS)
  );
  assert.equal(day47.reminderStage, 47);

  // Day 49 (1 day left)
  const day49 = evaluateBusinessAccess(
    business,
    new Date(start.getTime() + 49 * DAY_MS)
  );
  assert.equal(day49.reminderStage, 49);
});

test("expired trial locks dashboard read-only and pauses public booking page", () => {
  const start = new Date("2026-10-01T00:00:00Z");
  const end = new Date(start.getTime() + 50 * DAY_MS);

  const access = evaluateBusinessAccess(
    {
      subscription_status: "trial",
      trial_started_at: start.toISOString(),
      trial_ends_at: end.toISOString(),
    },
    new Date(end.getTime() + 1000)
  );

  assert.equal(access.effectiveStatus, "expired");
  assert.equal(access.trialDaysLeft, 0);
  assert.equal(access.isReadOnly, true);
  assert.equal(access.isPublicPaused, true);
});

test("active paid subscription stays unlocked even after trial_ends_at", () => {
  const start = new Date("2026-10-01T00:00:00Z");
  const end = new Date(start.getTime() + 50 * DAY_MS);

  const access = evaluateBusinessAccess(
    {
      subscription_status: "active",
      trial_started_at: start.toISOString(),
      trial_ends_at: end.toISOString(),
    },
    new Date(end.getTime() + 10 * DAY_MS)
  );

  assert.equal(access.effectiveStatus, "active");
  assert.equal(access.isReadOnly, false);
  assert.equal(access.isPublicPaused, false);
});

test("suspended shop is read-only and public page is paused", () => {
  const start = new Date("2026-12-10T00:00:00Z");
  const end = new Date(start.getTime() + 50 * DAY_MS);

  const access = evaluateBusinessAccess(
    {
      subscription_status: "suspended",
      trial_started_at: start.toISOString(),
      trial_ends_at: end.toISOString(),
    },
    start
  );

  assert.equal(access.effectiveStatus, "suspended");
  assert.equal(access.isReadOnly, true);
  assert.equal(access.isPublicPaused, true);
});

test("getEffectiveNotificationEmail uses custom notification email or falls back to owner email", () => {
  assert.equal(
    getEffectiveNotificationEmail({
      owner_email: "owner@gmail.com",
      notification_email: "shop@hotmail.com",
    }),
    "shop@hotmail.com"
  );
  assert.equal(
    getEffectiveNotificationEmail({
      owner_email: "owner@gmail.com",
      notification_email: "   ",
    }),
    "owner@gmail.com"
  );
});

test("isAdminEmail matches ADMIN_EMAILS case-insensitively and blocks non-admins", () => {
  const prev = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = "Admin@PawAndBook.com, team@example.com";
  try {
    assert.equal(isAdminEmail("admin@pawandbook.com"), true);
    assert.equal(isAdminEmail("TEAM@EXAMPLE.COM"), true);
    assert.equal(isAdminEmail("shopowner@gmail.com"), false);
    assert.equal(isAdminEmail(""), false);
    assert.equal(isAdminEmail(null), false);
  } finally {
    if (prev === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = prev;
  }
});
