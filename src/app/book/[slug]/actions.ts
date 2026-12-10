"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { BookedSlotRange } from "@/lib/format";

export type BookingConfirmation = {
  bookingId: string;
  businessName: string;
  serviceName: string;
  price: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  ownerName: string;
  petName: string;
};

export type PublicBookingState = {
  error?: string;
  confirmation?: BookingConfirmation;
};

export async function fetchBookedSlotsAction(
  businessId: string,
  bookingDate: string
): Promise<{ slots: BookedSlotRange[]; error?: string }> {
  if (!businessId || !bookingDate) {
    return { slots: [] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_booked_slots", {
    p_business_id: businessId,
    p_booking_date: bookingDate,
  });

  if (error) {
    return { slots: [], error: error.message };
  }

  return { slots: (data ?? []) as BookedSlotRange[] };
}

export async function submitPublicBookingAction(
  _prevState: PublicBookingState,
  formData: FormData
): Promise<PublicBookingState> {
  const slug = String(formData.get("slug") ?? "").trim();
  const serviceId = String(formData.get("serviceId") ?? "").trim();
  const bookingDate = String(formData.get("bookingDate") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const contactNote = String(formData.get("contactNote") ?? "").trim();
  const petName = String(formData.get("petName") ?? "").trim();
  const vaccineInfo = String(formData.get("vaccineInfo") ?? "").trim();
  const allergies = String(formData.get("allergies") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!serviceId) {
    return { error: "Please pick a service." };
  }
  if (!bookingDate || !startTime) {
    return { error: "Please pick a date and an available time slot." };
  }
  if (!ownerName || !petName) {
    return { error: "Please enter your name and your pet's name." };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("create_public_booking", {
    p_business_slug: slug,
    p_service_id: serviceId,
    p_booking_date: bookingDate,
    p_start_time: startTime,
    p_owner_name: ownerName,
    p_contact_note: contactNote,
    p_pet_name: petName,
    p_vaccine_info: vaccineInfo,
    p_allergies: allergies,
    p_notes: notes,
  });

  if (error) {
    return { error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { error: "Booking could not be saved. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/customers");

  return {
    confirmation: {
      bookingId: row.booking_id,
      businessName: row.business_name,
      serviceName: row.service_name,
      price: Number(row.price),
      bookingDate,
      startTime: row.start_time,
      endTime: row.end_time,
      ownerName,
      petName,
    },
  };
}
