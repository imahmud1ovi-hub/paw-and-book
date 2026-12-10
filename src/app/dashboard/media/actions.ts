"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import {
  MAX_CENTER_PHOTOS,
  MAX_SERVICE_PHOTOS,
  MAX_VIDEO_DURATION_SECONDS,
  isValidVideoDuration,
} from "@/lib/pet-types";
import type { BusinessMedia, BusinessMediaCategory } from "@/types/database";

export type MediaActionResult = {
  error?: string;
  success?: string;
};

export async function saveBusinessMediaAction(input: {
  category: BusinessMediaCategory;
  mediaType: "image" | "video";
  storagePath: string;
  publicUrl: string;
  caption: string;
  durationSeconds?: number | null;
}): Promise<MediaActionResult> {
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

  // Ensure the uploaded file path belongs to this business owner's folder
  if (!input.storagePath.startsWith(`${user.id}/`)) {
    return { error: "Invalid media storage path." };
  }

  const cleanCaption = (input.caption ?? "").trim().slice(0, 140);

  if (input.category === "video") {
    if (input.mediaType !== "video") {
      return { error: "Only video files are allowed in the service video slot." };
    }
    if (
      typeof input.durationSeconds !== "number" ||
      !isValidVideoDuration(input.durationSeconds)
    ) {
      await supabase.storage.from("shop-media").remove([input.storagePath]);
      return {
        error: `Video must be ${MAX_VIDEO_DURATION_SECONDS} seconds or shorter.`,
      };
    }

    // Replace existing video cleanly (max 1 video per shop)
    const { data: existingVideos } = await supabase
      .from("business_media")
      .select("id, storage_path")
      .eq("business_id", user.id)
      .eq("category", "video");

    if (existingVideos && existingVideos.length > 0) {
      const oldPaths = existingVideos.map((v) => v.storage_path);
      await supabase
        .from("business_media")
        .delete()
        .eq("business_id", user.id)
        .eq("category", "video");
      await supabase.storage.from("shop-media").remove(oldPaths);
    }
  } else {
    if (input.mediaType !== "image") {
      return { error: "Please upload an image file (JPG, PNG, or WebP)." };
    }

    const limit =
      input.category === "center" ? MAX_CENTER_PHOTOS : MAX_SERVICE_PHOTOS;
    const { count } = await supabase
      .from("business_media")
      .select("id", { count: "exact", head: true })
      .eq("business_id", user.id)
      .eq("category", input.category);

    if ((count ?? 0) >= limit) {
      await supabase.storage.from("shop-media").remove([input.storagePath]);
      return {
        error: `You can upload up to ${limit} ${
          input.category === "center" ? "grooming center" : "service"
        } photos. Delete an old one to add a new photo.`,
      };
    }
  }

  const { error } = await supabase.from("business_media").insert({
    business_id: user.id,
    category: input.category,
    media_type: input.mediaType,
    storage_path: input.storagePath,
    public_url: input.publicUrl,
    caption: cleanCaption,
    duration_seconds:
      input.category === "video" && typeof input.durationSeconds === "number"
        ? Number(input.durationSeconds.toFixed(2))
        : null,
  });

  if (error) {
    await supabase.storage.from("shop-media").remove([input.storagePath]);
    return { error: error.message };
  }

  revalidatePath("/dashboard/media");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success:
      input.category === "video"
        ? "Service video uploaded!"
        : "Photo uploaded to your booking page!",
  };
}

export async function deleteBusinessMediaAction(
  mediaId: string
): Promise<MediaActionResult> {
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

  const { data: item } = await supabase
    .from("business_media")
    .select("*")
    .eq("id", mediaId)
    .eq("business_id", user.id)
    .maybeSingle<BusinessMedia>();

  if (!item) {
    return { error: "Media item not found." };
  }

  const { error } = await supabase
    .from("business_media")
    .delete()
    .eq("id", mediaId)
    .eq("business_id", user.id);

  if (error) {
    return { error: error.message };
  }

  if (item.storage_path) {
    await supabase.storage.from("shop-media").remove([item.storage_path]);
  }

  revalidatePath("/dashboard/media");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: "Removed from your gallery." };
}
