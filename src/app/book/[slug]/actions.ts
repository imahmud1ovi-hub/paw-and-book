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
  checkInDate?: string | null;
  checkOutDate?: string | null;
  totalDays: number;
  roomLabel?: string;
  serviceNote?: string;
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

export type BookedRoomCell = {
  room_id: string;
  cell_number: number;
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

export async function fetchBookedRoomCellsAction(
  businessId: string,
  checkInDate: string,
  checkOutDate: string
): Promise<{
  bookedCells: BookedRoomCell[];
  monthlyCount?: number;
  maxBookingsPerMonth?: number;
  error?: string;
}> {
  if (!businessId || !checkInDate || !checkOutDate) {
    return { bookedCells: [] };
  }

  const supabase = await createClient();
  const [cellsRes, usageRes] = await Promise.all([
    supabase.rpc("get_booked_room_cells", {
      p_business_id: businessId,
      p_check_in: checkInDate,
      p_check_out: checkOutDate,
    }),
    supabase.rpc("get_monthly_booking_usage", {
      p_business_id: businessId,
      p_for_date: checkInDate,
    }),
  ]);

  if (cellsRes.error) {
    return { bookedCells: [], error: cellsRes.error.message };
  }

  const usageRow = Array.isArray(usageRes.data)
    ? usageRes.data[0]
    : usageRes.data;

  return {
    bookedCells: (cellsRes.data ?? []) as BookedRoomCell[],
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
  const pricingUnit = String(formData.get("pricingUnit") ?? "per_session").trim();
  const bookingDate = String(formData.get("bookingDate") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  const checkInDate = String(formData.get("checkInDate") ?? "").trim();
  const checkOutDate = String(formData.get("checkOutDate") ?? "").trim();
  const roomId = String(formData.get("roomId") ?? "").trim();
  const rawCellNumber = String(formData.get("cellNumber") ?? "").trim();
  const cellNumber = rawCellNumber ? Number(rawCellNumber) : null;
  const serviceNote = String(formData.get("serviceNote") ?? "").trim();

  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const clientEmail = String(formData.get("clientEmail") ?? "").trim().toLowerCase();
  const bookingConsent = formData.get("bookingConsent") === "on";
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

  const isMultiDay = pricingUnit === "per_day";

  if (!serviceId) {
    return { error: "Please pick a service." };
  }
  if (isMultiDay) {
    if (!checkInDate || !checkOutDate) {
      return { error: "Please choose your check-in and check-out dates." };
    }
    if (checkOutDate < checkInDate) {
      return { error: "Check-out date must be on or after check-in date." };
    }
  } else {
    if (!bookingDate || !startTime) {
      return { error: "Please pick a date and an available time slot." };
    }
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
  if (!bookingConsent) {
    return {
      error:
        "Please check the consent box agreeing that your name and phone will be shared with this shop for your booking.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("create_public_booking", {
    p_business_slug: slug,
    p_service_id: serviceId,
    p_booking_date: isMultiDay ? checkInDate : bookingDate,
    p_start_time: isMultiDay ? "09:00" : startTime,
    p_owner_name: ownerName,
    p_phone: phone,
    p_address: address,
    p_contact_note: contactNote,
    p_pet_name: petName,
    p_pet_type: petType,
    p_vaccine_info: vaccineInfo,
    p_allergies: allergies,
    p_notes: notes,
    p_check_in_date: isMultiDay ? checkInDate : null,
    p_check_out_date: isMultiDay ? checkOutDate : null,
    p_room_id: isMultiDay && roomId ? roomId : null,
    p_cell_number:
      isMultiDay && roomId && cellNumber && Number.isInteger(cellNumber)
        ? cellNumber
        : null,
    p_service_note: serviceNote,
    p_client_email: clientEmail,
    p_consent_accepted: bookingConsent,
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
  revalidatePath("/dashboard/rooms");

  return {
    confirmation: {
      bookingId: row.booking_id,
      businessName: row.business_name,
      serviceName: row.service_name,
      price: Number(row.price),
      bookingDate: isMultiDay ? checkInDate : bookingDate,
      startTime: row.start_time,
      endTime: row.end_time,
      checkInDate: row.check_in_date ?? null,
      checkOutDate: row.check_out_date ?? null,
      totalDays: Number(row.total_days ?? 1),
      roomLabel: row.room_label ?? "",
      serviceNote,
      ownerName,
      phone,
      address,
      petName,
      petType,
    },
  };
}
