"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import type { RoomAcType, RoomTier } from "@/types/database";

export type RoomActionState = {
  error?: string;
  success?: string;
};

function parseOptionalPrice(raw: FormDataEntryValue | null): {
  value: number | null;
  invalid: boolean;
} {
  const str = String(raw ?? "").trim();
  if (!str) return { value: null, invalid: false };
  const n = Number(str);
  if (!Number.isFinite(n) || n < 0) return { value: null, invalid: true };
  return { value: Math.round(n * 100) / 100, invalid: false };
}

function parseRoomForm(formData: FormData): {
  error?: string;
  payload?: {
    name: string;
    ac_type: RoomAcType;
    room_tier: RoomTier;
    cell_prefix: string;
    total_cells: number;
    price_per_day: number;
    price_dog: number | null;
    price_cat: number | null;
    price_other: number | null;
    description: string;
  };
} {
  const name = String(formData.get("name") ?? "").trim();
  const rawAc = String(formData.get("acType") ?? "ac").trim();
  const acType: RoomAcType = rawAc === "non_ac" ? "non_ac" : "ac";
  const rawTier = String(formData.get("roomTier") ?? "economy").trim();
  const roomTier: RoomTier = rawTier === "premium" ? "premium" : "economy";

  const defaultPrefix = `${acType === "ac" ? "A" : "N"}${
    roomTier === "premium" ? "P" : "E"
  }`;
  const rawPrefix = String(formData.get("cellPrefix") ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
  const cellPrefix = rawPrefix || defaultPrefix;

  const totalCells = Number(formData.get("totalCells") ?? 4);
  const pricePerDay = Number(formData.get("pricePerDay") ?? 0);
  const description = String(formData.get("description") ?? "").trim();

  if (!name) return { error: "Please enter a room name (e.g. AC Premium Suite)." };
  if (!Number.isInteger(totalCells) || totalCells < 1 || totalCells > 100) {
    return { error: "Number of cells/rooms must be between 1 and 100." };
  }
  if (!Number.isFinite(pricePerDay) || pricePerDay < 0) {
    return { error: "Per-day price must be 0 or higher." };
  }

  const dogPrice = parseOptionalPrice(formData.get("priceDog"));
  const catPrice = parseOptionalPrice(formData.get("priceCat"));
  const otherPrice = parseOptionalPrice(formData.get("priceOther"));

  if (dogPrice.invalid || catPrice.invalid || otherPrice.invalid) {
    return { error: "Custom pet prices must be 0 or higher." };
  }

  return {
    payload: {
      name,
      ac_type: acType,
      room_tier: roomTier,
      cell_prefix: cellPrefix,
      total_cells: totalCells,
      price_per_day: Math.round(pricePerDay * 100) / 100,
      price_dog: dogPrice.value,
      price_cat: catPrice.value,
      price_other: otherPrice.value,
      description,
    },
  };
}

export async function createBoardingRoomAction(
  _prevState: RoomActionState,
  formData: FormData
): Promise<RoomActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const parsed = parseRoomForm(formData);
  if (parsed.error || !parsed.payload) {
    return { error: parsed.error ?? "Invalid room settings." };
  }

  const { error } = await supabase.from("boarding_rooms").insert({
    business_id: user.id,
    ...parsed.payload,
    is_active: true,
  });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success: `Added "${parsed.payload.name}" with ${parsed.payload.total_cells} bookable cells!`,
  };
}

export async function updateBoardingRoomAction(
  _prevState: RoomActionState,
  formData: FormData
): Promise<RoomActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Room ID is missing." };

  const parsed = parseRoomForm(formData);
  if (parsed.error || !parsed.payload) {
    return { error: parsed.error ?? "Invalid room settings." };
  }

  // Keep blocked_cells within the new total_cells bound
  const { data: existing } = await supabase
    .from("boarding_rooms")
    .select("blocked_cells")
    .eq("id", id)
    .eq("business_id", user.id)
    .maybeSingle();

  const prunedBlocked = ((existing?.blocked_cells as number[] | null) ?? []).filter(
    (n) => n >= 1 && n <= parsed.payload!.total_cells
  );

  const { error } = await supabase
    .from("boarding_rooms")
    .update({
      ...parsed.payload,
      blocked_cells: prunedBlocked,
    })
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: `Updated "${parsed.payload.name}".` };
}

export async function toggleCellBlockedAction(
  roomId: string,
  cellNumber: number
): Promise<RoomActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const { data: room } = await supabase
    .from("boarding_rooms")
    .select("id, blocked_cells, total_cells")
    .eq("id", roomId)
    .eq("business_id", user.id)
    .maybeSingle();

  if (!room) return { error: "Room not found." };
  if (cellNumber < 1 || cellNumber > room.total_cells) {
    return { error: "Invalid cell number." };
  }

  const current = new Set<number>((room.blocked_cells as number[] | null) ?? []);
  const wasBlocked = current.has(cellNumber);
  if (wasBlocked) current.delete(cellNumber);
  else current.add(cellNumber);

  const nextBlocked = Array.from(current).sort((a, b) => a - b);

  const { error } = await supabase
    .from("boarding_rooms")
    .update({ blocked_cells: nextBlocked })
    .eq("id", roomId)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success: wasBlocked
      ? `Cell #${cellNumber} reopened for booking.`
      : `Cell #${cellNumber} marked unavailable (maintenance/hold).`,
  };
}

export async function toggleRoomActiveAction(
  roomId: string,
  nextActive: boolean
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;
  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) return;

  await supabase
    .from("boarding_rooms")
    .update({ is_active: nextActive })
    .eq("id", roomId)
    .eq("business_id", user.id);

  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
}

export async function deleteBoardingRoomAction(
  roomId: string
): Promise<RoomActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const { error } = await supabase
    .from("boarding_rooms")
    .delete()
    .eq("id", roomId)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: "Room section deleted." };
}
