"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SubscriptionStatus } from "@/types/database";

export type AdminActionResult = {
  error?: string;
  success?: string;
  data?: unknown;
};

export async function adminExtendTrialAction(
  businessId: string,
  extraDays: 7 | 14 | 30
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_extend_trial", {
    p_business_id: businessId,
    p_extra_days: extraDays,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/providers");
  revalidatePath("/dashboard");
  return {
    success: `Extended trial for "${data ?? "shop"}" by +${extraDays} days.`,
  };
}

export async function adminSetStatusAction(
  businessId: string,
  status: SubscriptionStatus
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_status", {
    p_business_id: businessId,
    p_status: status,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/providers");
  revalidatePath("/providers");
  revalidatePath("/dashboard");
  return {
    success: `Updated "${data ?? "shop"}" status to ${status}.`,
  };
}

export async function adminUpdateLimitsAction(
  businessId: string,
  limits: {
    maxBookingsPerMonth: number;
    maxServices: number;
    maxCustomers: number;
  }
): Promise<AdminActionResult> {
  const { maxBookingsPerMonth, maxServices, maxCustomers } = limits;
  if (
    !Number.isInteger(maxBookingsPerMonth) ||
    maxBookingsPerMonth < 1 ||
    !Number.isInteger(maxServices) ||
    maxServices < 1 ||
    !Number.isInteger(maxCustomers) ||
    maxCustomers < 1
  ) {
    return { error: "All limits must be whole numbers of 1 or higher." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_update_limits", {
    p_business_id: businessId,
    p_max_bookings: maxBookingsPerMonth,
    p_max_services: maxServices,
    p_max_customers: maxCustomers,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/providers");
  revalidatePath("/dashboard");
  return {
    success: `Updated limits for "${data ?? "shop"}" (${maxBookingsPerMonth} bookings/mo, ${maxServices} services, ${maxCustomers} customers).`,
  };
}

export async function adminDeleteShopAction(
  businessId: string
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_delete_shop", {
    p_business_id: businessId,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/providers");
  revalidatePath("/admin/clients");
  revalidatePath("/providers");
  return {
    success: `Deleted shop "${data ?? businessId}".`,
  };
}

export async function adminLogAuditAction(params: {
  action: string;
  targetType: string;
  targetId?: string;
  detail?: string;
}): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_log_audit_event", {
    p_action: params.action,
    p_target_type: params.targetType,
    p_target_id: params.targetId ?? "",
    p_detail: params.detail ?? "",
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/providers");
  revalidatePath("/admin/clients");
  return { success: "Audit event logged." };
}

export async function adminExportClientDataAction(
  customerId: string
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_export_client_data", {
    p_customer_id: customerId,
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/clients");
  return {
    success: "Client data package exported and logged in audit trail.",
    data,
  };
}

export async function adminDeleteClientDataAction(
  customerId: string
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_delete_client_data", {
    p_customer_id: customerId,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/providers");
  revalidatePath("/admin/clients");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/customers");
  return {
    success: `Deleted client data & booking history for "${data ?? "client"}" (logged in audit trail).`,
  };
}

export async function adminUpdateSupportWhatsappAction(
  phone: string
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_support_whatsapp", {
    p_phone: phone,
  });

  if (error) return { error: error.message };
  revalidatePath("/admin");
  return {
    success:
      "Support WhatsApp contact updated! Providers clicking 'Help' will connect directly.",
  };
}
