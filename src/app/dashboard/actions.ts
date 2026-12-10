"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function toggleBookingPaymentAction(
  bookingId: string,
  nextPaymentStatus: "paid" | "unpaid"
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase
    .from("bookings")
    .update({ payment_status: nextPaymentStatus })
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

  await supabase
    .from("bookings")
    .update({ status: nextStatus })
    .eq("id", bookingId)
    .eq("business_id", user.id);

  revalidatePath("/dashboard");
}
