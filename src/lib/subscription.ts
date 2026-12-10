import type { Business, SubscriptionStatus } from "@/types/database";

export const TRIAL_DURATION_DAYS = 50;
export const PLAN_PRICE_USD = 14.99;
export const DEFAULT_MONTHLY_BOOKING_LIMIT = 500;
export const TRIAL_REMINDER_DAYS = [40, 47, 49] as const;

export type TrialReminderDay = (typeof TRIAL_REMINDER_DAYS)[number];

export type AccessSummary = {
  effectiveStatus: SubscriptionStatus;
  isReadOnly: boolean;
  isPublicPaused: boolean;
  trialDaysLeft: number;
  trialDayNumber: number;
  reminderStage: TrialReminderDay | null;
  reminderMessage: string | null;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Compute a business's live subscription/trial state, days remaining,
 * read-only / paused lock state, and Day 40 / 47 / 49 reminder stage.
 */
export function evaluateBusinessAccess(
  business: Pick<
    Business,
    "subscription_status" | "trial_started_at" | "trial_ends_at"
  >,
  now = new Date()
): AccessSummary {
  const nowMs = now.getTime();
  const startMs = Date.parse(business.trial_started_at || now.toISOString());
  const endMs = Date.parse(
    business.trial_ends_at ||
      new Date(startMs + TRIAL_DURATION_DAYS * MS_PER_DAY).toISOString()
  );

  const rawDaysLeft = Math.ceil((endMs - nowMs) / MS_PER_DAY);
  const trialDaysLeft = Math.max(0, rawDaysLeft);
  const trialDayNumber = Math.max(
    1,
    Math.floor((nowMs - startMs) / MS_PER_DAY) + 1
  );

  let effectiveStatus: SubscriptionStatus = business.subscription_status;
  if (effectiveStatus === "trial" && nowMs >= endMs) {
    effectiveStatus = "expired";
  }

  const isLocked =
    effectiveStatus === "expired" ||
    effectiveStatus === "suspended" ||
    effectiveStatus === "past_due";

  // Reminder logic ready for Day 40 (10 days left), Day 47 (3 days left), Day 49 (1 day left)
  let reminderStage: TrialReminderDay | null = null;
  let reminderMessage: string | null = null;

  if (effectiveStatus === "trial") {
    if (trialDayNumber >= 49 || trialDaysLeft <= 1) {
      reminderStage = 49;
      reminderMessage =
        "Your 50-day free trial ends tomorrow. Subscribe ($14.99/mo) so your booking page stays open.";
    } else if (trialDayNumber >= 47 || trialDaysLeft <= 3) {
      reminderStage = 47;
      reminderMessage = `Only ${trialDaysLeft} days left in your free trial. Subscribe ($14.99/mo) anytime to avoid pausing your booking page.`;
    } else if (trialDayNumber >= 40 || trialDaysLeft <= 10) {
      reminderStage = 40;
      reminderMessage = `${trialDaysLeft} days left in your 50-day free trial. You can upgrade to the $14.99/mo plan anytime.`;
    }
  }

  return {
    effectiveStatus,
    isReadOnly: isLocked,
    isPublicPaused: isLocked,
    trialDaysLeft,
    trialDayNumber,
    reminderStage,
    reminderMessage,
  };
}

export function getEffectiveNotificationEmail(
  business: Pick<Business, "notification_email" | "owner_email">
): string {
  const custom = (business.notification_email ?? "").trim();
  if (custom) return custom;
  return (business.owner_email ?? "").trim();
}
