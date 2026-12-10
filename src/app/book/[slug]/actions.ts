"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  isValidInternationalPhone,
  type BookedSlotRange,
} from "@/lib/format";
import { normalizePetType } from "@/lib/pet-types";

export type BookingConfirmation = {
  bookingId: string;
  businessName: string;
  serviceName: string;
  price: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  ownerName: string;
  phone: string;
  address: string;
  petName: string;
  petType: string;
};

export type PublicBookingState = {
  error?: string;
  confirmation?: BookingConfirmation;
};

export async function fetchBookedSlotsAction(
  businessId: string,
  bookingDate: string
): Promise<{
  slots: BookedSlotRange[];
  monthlyCount?: number;
  maxBookingsPerMonth?: number;
  error?: string;
}> {
  if (!businessId || !bookingDate) {
    return { slots: [] };
  }

  const supabase = await createClient();
  const [slotsRes, usageRes] = await Promise.all([
    supabase.rpc("get_booked_slots", {
      p_business_id: businessId,
      p_booking_date: bookingDate,
    }),
    supabase.rpc("get_monthly_booking_usage", {
      p_business_id: businessId,
      p_for_date: bookingDate,
    }),
  ]);

  if (slotsRes.error) {
    return { slots: [], error: slotsRes.error.message };
  }

  const usageRow = Array.isArray(usageRes.data)
    ? usageRes.data[0]
    : usageRes.data;

  return {
    slots: (slotsRes.data ?? []) as BookedSlotRange[],
    monthlyCount:
      typeof usageRow?.monthly_count === "number"
        ? usageRow.monthly_count
        : undefined,
    maxBookingsPerMonth:
      typeof usageRow?.max_bookings_per_month === "number"
        ? usageRow.max_bookings_per_month
        : undefined,
  };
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
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const contactNote = String(formData.get("contactNote") ?? "").trim();
  const petName = String(formData.get("petName") ?? "").trim();
  const selectedPetType = String(formData.get("petType") ?? "Dog").trim();
  const customPetType = String(formData.get("customPetType") ?? "").trim();
  const petType = normalizePetType(
    selectedPetType === "Other" && customPetType
      ? customPetType
      : selectedPetType
  );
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
  if (!isValidInternationalPhone(phone)) {
    return {
      error:
        "Please enter a valid international phone number (e.g. +351 912 345 678).",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("create_public_booking", {
    p_business_slug: slug,
    p_service_id: serviceId,
    p_booking_date: bookingDate,
    p_start_time: startTime,
    p_owner_name: ownerName,
    p_phone: phone,
    p_address: address,
    p_contact_note: contactNote,
    p_pet_name: petName,
    p_pet_type: petType,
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
      phone,
      address,
      petName,
      petType,
    },
  };
}
