export type Business = {
  id: string;
  name: string;
  slug: string;
  currency: string;
  created_at: string;
};

export type Service = {
  id: string;
  business_id: string;
  name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
  created_at: string;
};

export type WorkingHour = {
  id: string;
  business_id: string;
  day_of_week: number; // 0 = Sunday ... 6 = Saturday
  is_open: boolean;
  open_time: string; // "HH:MM:SS"
  close_time: string; // "HH:MM:SS"
};

export type Customer = {
  id: string;
  business_id: string;
  owner_name: string;
  contact_note: string;
  pet_name: string;
  vaccine_info: string;
  allergies: string;
  notes: string;
  created_at: string;
};

export type Booking = {
  id: string;
  business_id: string;
  service_id: string;
  customer_id: string;
  booking_date: string; // "YYYY-MM-DD"
  start_time: string; // "HH:MM:SS"
  end_time: string; // "HH:MM:SS"
  price_at_booking: number;
  status: "confirmed" | "completed" | "cancelled";
  payment_status: "unpaid" | "paid";
  created_at: string;
};

export type BookingWithDetails = Booking & {
  service: Pick<Service, "id" | "name" | "duration_minutes"> | null;
  customer: Pick<
    Customer,
    "id" | "owner_name" | "contact_note" | "pet_name" | "vaccine_info" | "allergies" | "notes"
  > | null;
};

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
