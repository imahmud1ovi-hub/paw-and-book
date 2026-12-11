export type SubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "expired"
  | "suspended";

export type SocialLinks = {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
};

export type Business = {
  id: string;
  name: string;
  slug: string;
  currency: string;
  owner_email: string;
  owner_name?: string;
  notification_email: string;
  country?: string;
  region_city?: string;
  area?: string;
  public_listing_opt_in?: boolean;
  publish_phone_opt_in?: boolean;
  provider_consent_accepted_at?: string | null;
  logo_url?: string;
  shop_phone?: string;
  map_address?: string;
  map_url?: string;
  social_links?: SocialLinks | null;
  trial_started_at: string;
  trial_ends_at: string;
  subscription_status: SubscriptionStatus;
  paddle_customer_id: string | null;
  max_bookings_per_month: number;
  max_services: number;
  max_customers: number;
  telegram_chat_id?: string | null;
  telegram_username?: string | null;
  telegram_connected_at?: string | null;
  last_telegram_notification_at?: string | null;
  created_at: string;
};

export type ServiceType =
  | "grooming"
  | "walking"
  | "sitting"
  | "fostering"
  | "other";

export type PricingUnit = "per_session" | "per_day";

export type Service = {
  id: string;
  business_id: string;
  name: string;
  service_type?: ServiceType;
  service_note?: string;
  pricing_unit?: PricingUnit;
  price: number;
  price_dog?: number | null;
  price_cat?: number | null;
  price_other?: number | null;
  duration_minutes: number;
  is_active: boolean;
  created_at: string;
};

export type RoomAcType = "ac" | "non_ac";
export type RoomTier = "premium" | "economy";

export type BoardingRoom = {
  id: string;
  business_id: string;
  name: string;
  ac_type: RoomAcType;
  room_tier: RoomTier;
  cell_prefix: string;
  total_cells: number;
  blocked_cells: number[];
  price_per_day: number;
  price_dog: number | null;
  price_cat: number | null;
  price_other: number | null;
  description: string;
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
  email?: string;
  address: string;
  contact_note: string;
  pet_name: string;
  pet_type: string;
  vaccine_info: string;
  allergies: string;
  notes: string;
  created_at: string;
};

export type SalaryType = "per_service" | "per_day" | "monthly" | "percent";

export type StaffMember = {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  role: string;
  duty_start: string; // "HH:MM:SS"
  duty_end: string; // "HH:MM:SS"
  working_days: number[]; // 0 = Sunday ... 6 = Saturday
  salary_type: SalaryType;
  salary_amount: number;
  joined_date: string; // "YYYY-MM-DD"
  active: boolean;
  created_at: string;
};

export type AttendanceStatus = "present" | "absent" | "leave" | "late";

export type AttendanceRecord = {
  id: string;
  business_id: string;
  staff_id: string;
  attendance_date: string; // "YYYY-MM-DD"
  status: AttendanceStatus;
  check_in: string | null;
  check_out: string | null;
  created_at: string;
};

export type StaffPayslip = {
  id: string;
  business_id: string;
  staff_id: string;
  bill_month: string; // "YYYY-MM"
  payment_status: "unpaid" | "paid";
  paid_at: string | null;
  created_at: string;
};

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Shampoo",
  "Food",
  "Transport",
  "Electricity",
  "Other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Expense = {
  id: string;
  business_id: string;
  expense_date: string; // "YYYY-MM-DD"
  category: ExpenseCategory;
  amount: number;
  note: string;
  created_at: string;
};

export type Booking = {
  id: string;
  business_id: string;
  service_id: string;
  customer_id: string;
  staff_id: string | null;
  booking_date: string; // "YYYY-MM-DD"
  start_time: string; // "HH:MM:SS"
  end_time: string; // "HH:MM:SS"
  check_in_date?: string | null;
  check_out_date?: string | null;
  total_days?: number;
  room_id?: string | null;
  cell_number?: number | null;
  room_label?: string;
  service_note?: string;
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
  service: Pick<
    Service,
    "id" | "name" | "duration_minutes" | "service_type" | "pricing_unit"
  > | null;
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
  staff?: Pick<StaffMember, "id" | "name" | "role"> | null;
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

export const SHORT_DAY_NAMES = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;
