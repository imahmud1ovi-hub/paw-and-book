"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";

export async function toggleBookingPaymentAction(
  bookingId: string,
  nextPaymentStatus: "paid" | "unpaid"
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return;

  await supabase
    .from("bookings")
    .update({ payment_status: nextPaymentStatus, is_seen: true })
    .eq("id", bookingId)
    .eq("business_id", user.id);

  revalidatePath("/dashboard");
}

export async function updateBookingStatusAction(
  bookingId: string,
  nextStatus: "confirmed" | "completed" | "cancelled"
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return;

  await supabase
    .from("bookings")
    .update({ status: nextStatus, is_seen: true })
    .eq("id", bookingId)
    .eq("business_id", user.id);

  revalidatePath("/dashboard");
}

export async function markBookingSeenAction(bookingId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase
    .from("bookings")
    .update({ is_seen: true })
    .eq("id", bookingId)
    .eq("business_id", user.id)
    .eq("is_seen", false);

  revalidatePath("/dashboard");
}

export async function markAllBookingsSeenAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase
    .from("bookings")
    .update({ is_seen: true })
    .eq("business_id", user.id)
    .eq("is_seen", false);

  revalidatePath("/dashboard");
}

export async function assignBookingStaffAction(
  bookingId: string,
  staffId: string | null
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return;

  await supabase
    .from("bookings")
    .update({ staff_id: staffId || null, is_seen: true })
    .eq("id", bookingId)
    .eq("business_id", user.id);

  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/staff");
  revalidatePath("/staff/bill");
}
