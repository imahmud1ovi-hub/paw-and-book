"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Camera,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Scissors,
  Trash2,
  Upload,
} from "lucide-react";
import type { BusinessMedia, BusinessMediaCategory } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_CENTER_PHOTOS,
  MAX_IMAGE_SIZE_MB,
  MAX_SERVICE_PHOTOS,
  MAX_VIDEO_DURATION_SECONDS,
  MAX_VIDEO_SIZE_MB,
  isValidVideoDuration,
} from "@/lib/pet-types";
import {
  deleteBusinessMediaAction,
  saveBusinessMediaAction,
  type MediaActionResult,
} from "./actions";

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error("Could not read video length. Try an MP4 or WebM file."));
      } else {
        resolve(duration);
      }
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this video file. Please use MP4 or WebM."));
    };
    video.src = url;
  });
}

function getSafeFileExtension(file: File, fallback: string): string {
  const nameExt = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (nameExt && nameExt.length <= 5) return nameExt;
  return fallback;
}

export function MediaManager({
  businessId,
  businessSlug,
  media,
  isReadOnly,
}: {
  businessId: string;
  businessSlug: string;
  media: BusinessMedia[];
  isReadOnly: boolean;
}) {
  const [uploadingCategory, setUploadingCategory] =
    useState<BusinessMediaCategory | null>(null);
  const [feedback, setFeedback] = useState<MediaActionResult | null>(null);
  const [centerCaption, setCenterCaption] = useState("");
  const [serviceCaption, setServiceCaption] = useState("");
  const [videoCaption, setVideoCaption] = useState("");
  const [isPending, startTransition] = useTransition();

  const centerInputRef = useRef<HTMLInputElement>(null);
  const serviceInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const centerPhotos = useMemo(
    () => media.filter((m) => m.category === "center"),
    [media]
  );
  const servicePhotos = useMemo(
    () => media.filter((m) => m.category === "service"),
    [media]
  );
  const serviceVideo = useMemo(
    () => media.find((m) => m.category === "video") ?? null,
    [media]
  );

  async function handleFileUpload(
    category: BusinessMediaCategory,
    file: File | undefined
  ) {
    if (!file || isReadOnly) return;
    setFeedback(null);

    const isVideo = category === "video";
    const maxMb = isVideo ? MAX_VIDEO_SIZE_MB : MAX_IMAGE_SIZE_MB;

    if (isVideo && !file.type.startsWith("video/")) {
      setFeedback({ error: "Please choose a video file (MP4, WebM, or MOV)." });
      return;
    }
    if (!isVideo && !file.type.startsWith("image/")) {
      setFeedback({ error: "Please choose a photo file (JPG, PNG, or WebP)." });
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setFeedback({
        error: `File is too large. Max size is ${maxMb} MB.`,
      });
      return;
    }

    let durationSeconds: number | null = null;
    if (isVideo) {
      try {
        durationSeconds = await readVideoDuration(file);
      } catch (err) {
        setFeedback({
          error:
            err instanceof Error
              ? err.message
              : "Could not read video duration.",
        });
        return;
      }

      if (!isValidVideoDuration(durationSeconds)) {
        setFeedback({
          error: `Video is ${Math.ceil(durationSeconds)} seconds long. Please trim it to ${MAX_VIDEO_DURATION_SECONDS} seconds or shorter.`,
        });
        return;
      }
    }

    setUploadingCategory(category);

    try {
      const supabase = createClient();
      const ext = getSafeFileExtension(file, isVideo ? "mp4" : "jpg");
      const uniqueId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const storagePath = `${businessId}/${category}-${uniqueId}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("shop-media")
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        setFeedback({
          error: `Upload failed: ${uploadError.message}`,
        });
        return;
      }

      const { data: urlData } = supabase.storage
        .from("shop-media")
        .getPublicUrl(storagePath);

      const caption =
        category === "center"
          ? centerCaption
          : category === "service"
          ? serviceCaption
          : videoCaption;

      const res = await saveBusinessMediaAction({
        category,
        mediaType: isVideo ? "video" : "image",
        storagePath,
        publicUrl: urlData.publicUrl,
        caption,
        durationSeconds,
      });

      setFeedback(res);

      if (!res.error) {
        if (category === "center") setCenterCaption("");
        if (category === "service") setServiceCaption("");
        if (category === "video") setVideoCaption("");
      }
    } catch (err) {
      setFeedback({
        error: err instanceof Error ? err.message : "Upload failed.",
      });
    } finally {
      setUploadingCategory(null);
      if (centerInputRef.current) centerInputRef.current.value = "";
      if (serviceInputRef.current) serviceInputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  }

  function handleDelete(item: BusinessMedia) {
    if (isReadOnly) return;
    if (!confirm("Remove this item from your public booking page?")) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteBusinessMediaAction(item.id);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-950">
        <span>
          Photos and your 30-second video appear right on your public booking
          page so pet owners can trust your center before booking.
        </span>
        <Link
          href={`/book/${businessSlug}`}
          target="_blank"
          className="inline-flex items-center gap-1 font-semibold text-teal-800 hover:underline shrink-0"
        >
          Preview booking page
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {feedback?.error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {feedback.error}
        </div>
      )}
      {feedback?.success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {feedback.success}
        </div>
      )}

      {/* 1. Service Video (Max 1 video, Max 30 seconds) */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Film className="h-4 w-4 text-teal-600" />
              Service Video (1 video max, up to {MAX_VIDEO_DURATION_SECONDS}{" "}
              seconds)
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Show a quick tour of your grooming center or a happy groomed pet
              (MP4/WebM, max {MAX_VIDEO_DURATION_SECONDS}s, max{" "}
              {MAX_VIDEO_SIZE_MB} MB). Uploading a new video replaces the old
              one.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
            {serviceVideo ? "1 / 1 uploaded" : "0 / 1 uploaded"}
          </span>
        </div>

        {serviceVideo && (
          <div className="rounded-xl border border-stone-200 overflow-hidden bg-stone-950">
            <video
              src={serviceVideo.public_url}
              controls
              playsInline
              preload="metadata"
              className="w-full max-h-80 object-contain bg-black"
            />
            <div className="bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200">
              <div className="text-xs text-stone-700">
                {serviceVideo.duration_seconds ? (
                  <span className="font-semibold text-teal-700 mr-2">
                    {Math.round(serviceVideo.duration_seconds)}s
                  </span>
                ) : null}
                <span>{serviceVideo.caption || "Service tour video"}</span>
              </div>
              {!isReadOnly && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(serviceVideo)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove video
                </button>
              )}
            </div>
          </div>
        )}

        {!isReadOnly && (
          <div className="flex flex-wrap items-end gap-3 pt-1">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="video-caption"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Video caption (optional)
              </label>
              <input
                id="video-caption"
                type="text"
                value={videoCaption}
                onChange={(e) => setVideoCaption(e.target.value)}
                placeholder="e.g. Quick look inside Happy Paws Grooming"
                maxLength={140}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) =>
                  handleFileUpload("video", e.target.files?.[0])
                }
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCategory !== null}
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                {uploadingCategory === "video"
                  ? "Uploading video..."
                  : serviceVideo
                  ? "Replace video (≤ 30s)"
                  : "Upload video (≤ 30s)"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Grooming Center Photos */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Camera className="h-4 w-4 text-teal-600" />
              Grooming Center Photos
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Show your clean grooming tables, bathing area, waiting room, or
              play space (JPG/PNG/WebP, max {MAX_IMAGE_SIZE_MB} MB each).
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
            {centerPhotos.length} / {MAX_CENTER_PHOTOS} photos
          </span>
        </div>

        {!isReadOnly && centerPhotos.length < MAX_CENTER_PHOTOS && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="center-caption"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Photo caption (optional)
              </label>
              <input
                id="center-caption"
                type="text"
                value={centerCaption}
                onChange={(e) => setCenterCaption(e.target.value)}
                placeholder="e.g. Clean bathing & drying room"
                maxLength={140}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <input
                ref={centerInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) =>
                  handleFileUpload("center", e.target.files?.[0])
                }
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCategory !== null}
                onClick={() => centerInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                <ImageIcon className="h-4 w-4" />
                {uploadingCategory === "center"
                  ? "Uploading..."
                  : "Upload center photo"}
              </button>
            </div>
          </div>
        )}

        {centerPhotos.length === 0 ? (
          <p className="text-sm text-stone-500 bg-stone-50 rounded-xl p-4 border border-stone-200/70">
            No grooming center photos yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {centerPhotos.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 overflow-hidden bg-stone-50 flex flex-col"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.public_url}
                  alt={item.caption || "Grooming center"}
                  className="h-36 w-full object-cover"
                />
                <div className="p-2.5 flex items-center justify-between gap-2 bg-white flex-1">
                  <span className="text-xs text-stone-700 truncate">
                    {item.caption || "Center photo"}
                  </span>
                  {!isReadOnly && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(item)}
                      className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                      title="Delete photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Past Services / Grooming Work Photos */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Scissors className="h-4 w-4 text-teal-600" />
              Services We&apos;ve Given (Work Showcase)
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Upload photos of happy pets after haircuts, baths, or sitting
              sessions (JPG/PNG/WebP, max {MAX_IMAGE_SIZE_MB} MB each).
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
            {servicePhotos.length} / {MAX_SERVICE_PHOTOS} photos
          </span>
        </div>

        {!isReadOnly && servicePhotos.length < MAX_SERVICE_PHOTOS && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="service-caption"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Service caption (optional)
              </label>
              <input
                id="service-caption"
                type="text"
                value={serviceCaption}
                onChange={(e) => setServiceCaption(e.target.value)}
                placeholder="e.g. Golden Retriever full grooming & nail trim"
                maxLength={140}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <input
                ref={serviceInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) =>
                  handleFileUpload("service", e.target.files?.[0])
                }
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCategory !== null}
                onClick={() => serviceInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                <ImageIcon className="h-4 w-4" />
                {uploadingCategory === "service"
                  ? "Uploading..."
                  : "Upload service photo"}
              </button>
            </div>
          </div>
        )}

        {servicePhotos.length === 0 ? (
          <p className="text-sm text-stone-500 bg-stone-50 rounded-xl p-4 border border-stone-200/70">
            No service showcase photos yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {servicePhotos.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 overflow-hidden bg-stone-50 flex flex-col"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.public_url}
                  alt={item.caption || "Grooming service"}
                  className="h-36 w-full object-cover"
                />
                <div className="p-2.5 flex items-center justify-between gap-2 bg-white flex-1">
                  <span className="text-xs text-stone-700 truncate">
                    {item.caption || "Service photo"}
                  </span>
                  {!isReadOnly && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(item)}
                      className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                      title="Delete photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
