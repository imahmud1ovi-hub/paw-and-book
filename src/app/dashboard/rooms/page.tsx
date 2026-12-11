import Link from "next/link";
import { BedDouble, Scissors } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { getTodayDateString } from "@/lib/format";
import { hasRoomEligibleServices } from "@/lib/fostering";
import type { BoardingRoom, Business, Service } from "@/types/database";
import { RoomsManager, type ActiveRoomBooking } from "./rooms-manager";

export default async function RoomsPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const today = getTodayDateString();

  const [businessRes, servicesRes, roomsRes, bookingsRes] = await Promise.all([
    supabase
      .from("businesses")
      .select("*")
      .eq("id", user.id)
      .single<Business>(),
    supabase
      .from("services")
      .select("id, name, service_type, is_active")
      .eq("business_id", user.id)
      .returns<Pick<Service, "id" | "name" | "service_type" | "is_active">[]>(),
    supabase
      .from("boarding_rooms")
      .select("*")
      .eq("business_id", user.id)
      .order("created_at", { ascending: true })
      .returns<BoardingRoom[]>(),
    supabase
      .from("bookings")
      .select(
        `
        id,
        room_id,
        cell_number,
        booking_date,
        check_in_date,
        check_out_date,
        status,
        customer:customers ( owner_name, pet_name, pet_type )
      `
      )
      .eq("business_id", user.id)
      .not("room_id", "is", null)
      .neq("status", "cancelled")
      .returns<ActiveRoomBooking[]>(),
  ]);

  const business = businessRes.data;
  if (!business) return null;

  const services = servicesRes.data ?? [];
  const rooms = roomsRes.data ?? [];
  const roomBookings = bookingsRes.data ?? [];
  const isReadOnly = evaluateBusinessAccess(business).isReadOnly;
  const roomsUnlocked = hasRoomEligibleServices(services);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2">
          <BedDouble className="h-6 w-6 text-teal-600" />
          Fostering &amp; Sitting Rooms
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Configure AC / Non-AC and Premium / Economy rooms, set how many cells
          are available, and manage live cell availability on the hall-seat
          booking board.
        </p>
      </div>

      {!roomsUnlocked ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center max-w-xl">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <BedDouble className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-stone-900">
            Rooms unlock when you offer Fostering or Pet Sitting
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Add at least one <strong>Fostering / Boarding</strong> or{" "}
            <strong>Pet Sitting</strong> service first. Once added, you can set
            up AC/Non-AC &amp; Premium/Economy rooms and let clients pick
            available cells on your booking page.
          </p>
          <Link
            href="/dashboard/services"
            className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition"
          >
            <Scissors className="h-4 w-4" />
            Add a Fostering / Sitting service
          </Link>
        </div>
      ) : (
        <RoomsManager
          rooms={rooms}
          bookings={roomBookings}
          currency={business.currency}
          initialToday={today}
          isReadOnly={isReadOnly}
        />
      )}
    </div>
  );
}
