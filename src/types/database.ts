export type SubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "expired"
  | "suspended";

export type Business = {
  id: string;
  name: string;
  slug: string;
  currency: string;
  owner_email: string;
  notification_email: string;
  trial_started_at: string;
  trial_ends_at: string;
  subscription_status: SubscriptionStatus;
  paddle_customer_id: string | null;
  max_bookings_per_month: number;
  max_services: number;
  max_customers: number;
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
  phone: string;
  address: string;
  contact_note: string;
  pet_name: string;
  pet_type: string;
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
  phone: string;
  address: string;
  pet_type: string;
  status: "confirmed" | "completed" | "cancelled";
  payment_status: "unpaid" | "paid";
  is_seen: boolean;
  created_at: string;
};

export type BookingWithDetails = Booking & {
  service: Pick<Service, "id" | "name" | "duration_minutes"> | null;
  customer: Pick<
    Customer,
    | "id"
    | "owner_name"
    | "phone"
    | "address"
    | "contact_note"
    | "pet_name"
    | "pet_type"
    | "vaccine_info"
    | "allergies"
    | "notes"
  > | null;
};

export type BusinessMediaCategory = "center" | "service" | "video";

export type BusinessMedia = {
  id: string;
  business_id: string;
  category: BusinessMediaCategory;
  media_type: "image" | "video";
  storage_path: string;
  public_url: string;
  caption: string;
  duration_seconds: number | null;
  created_at: string;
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
