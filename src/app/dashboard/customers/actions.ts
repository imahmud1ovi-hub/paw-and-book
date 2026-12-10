"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import { isValidInternationalPhone } from "@/lib/format";
import { normalizePetType } from "@/lib/pet-types";

export type CustomerActionState = {
  error?: string;
  success?: string;
};

export async function createCustomerAction(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const maxCustomers = access.business.max_customers ?? 1000;
  const { count } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", user.id);

  if ((count ?? 0) >= maxCustomers) {
    return {
      error: `You've reached your limit of ${maxCustomers} customer records — contact Paw&Book to increase your limit.`,
    };
  }

  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const contactNote = String(formData.get("contactNote") ?? "").trim();
  const petName = String(formData.get("petName") ?? "").trim();
  const petType = normalizePetType(String(formData.get("petType") ?? "Dog"));
  const vaccineInfo = String(formData.get("vaccineInfo") ?? "").trim();
  const allergies = String(formData.get("allergies") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!ownerName || !petName) {
    return { error: "Owner name and pet name are required." };
  }

  if (phone && !isValidInternationalPhone(phone)) {
    return {
      error:
        "Phone must use international format starting with + (e.g. +351 912 345 678).",
    };
  }

  const { error } = await supabase.from("customers").insert({
    business_id: user.id,
    owner_name: ownerName,
    phone,
    address,
    contact_note: contactNote,
    pet_name: petName,
    pet_type: petType,
    vaccine_info: vaccineInfo,
    allergies,
    notes,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/customers");
  return { success: `Saved record for ${ownerName} & ${petName}.` };
}

export async function updateCustomerAction(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) {
    return { error: access.error ?? "Account is read-only." };
  }

  const id = String(formData.get("id") ?? "");
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const contactNote = String(formData.get("contactNote") ?? "").trim();
  const petName = String(formData.get("petName") ?? "").trim();
  const petType = normalizePetType(String(formData.get("petType") ?? "Dog"));
  const vaccineInfo = String(formData.get("vaccineInfo") ?? "").trim();
  const allergies = String(formData.get("allergies") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!id || !ownerName || !petName) {
    return { error: "Owner name and pet name are required." };
  }

  if (phone && !isValidInternationalPhone(phone)) {
    return {
      error:
        "Phone must use international format starting with + (e.g. +351 912 345 678).",
    };
  }

  const { error } = await supabase
    .from("customers")
    .update({
      owner_name: ownerName,
      phone,
      address,
      contact_note: contactNote,
      pet_name: petName,
      pet_type: petType,
      vaccine_info: vaccineInfo,
      allergies,
      notes,
    })
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");
  return { success: `Updated record for ${ownerName} & ${petName}.` };
}

export async function deleteCustomerAction(
  id: string
): Promise<CustomerActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) {
    return { error: access.error ?? "Account is read-only." };
  }

  const { error } = await supabase
    .from("customers")
    .delete()
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");
  return { success: "Customer record deleted." };
}
