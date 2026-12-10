"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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

  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const contactNote = String(formData.get("contactNote") ?? "").trim();
  const petName = String(formData.get("petName") ?? "").trim();
  const vaccineInfo = String(formData.get("vaccineInfo") ?? "").trim();
  const allergies = String(formData.get("allergies") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!ownerName || !petName) {
    return { error: "Owner name and pet name are required." };
  }

  const { error } = await supabase.from("customers").insert({
    business_id: user.id,
    owner_name: ownerName,
    contact_note: contactNote,
    pet_name: petName,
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

  const id = String(formData.get("id") ?? "");
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const contactNote = String(formData.get("contactNote") ?? "").trim();
  const petName = String(formData.get("petName") ?? "").trim();
  const vaccineInfo = String(formData.get("vaccineInfo") ?? "").trim();
  const allergies = String(formData.get("allergies") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!id || !ownerName || !petName) {
    return { error: "Owner name and pet name are required." };
  }

  const { error } = await supabase
    .from("customers")
    .update({
      owner_name: ownerName,
      contact_note: contactNote,
      pet_name: petName,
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

export async function deleteCustomerAction(id: string): Promise<CustomerActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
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
