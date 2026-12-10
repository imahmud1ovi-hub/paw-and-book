"use client";

import { useMemo, useState } from "react";
import { Camera, Film, X } from "lucide-react";
import type { BusinessMedia } from "@/types/database";

export function PublicShopGallery({
  businessName,
  media,
}: {
  businessName: string;
  media: BusinessMedia[];
}) {
  const [photoTab, setPhotoTab] = useState<"all" | "center" | "service">("all");
  const [lightboxItem, setLightboxItem] = useState<BusinessMedia | null>(null);

  const video = useMemo(
    () => media.find((m) => m.category === "video") ?? null,
    [media]
  );
  const photos = useMemo(
    () => media.filter((m) => m.media_type === "image"),
    [media]
  );

  const centerCount = useMemo(
    () => photos.filter((p) => p.category === "center").length,
    [photos]
  );
  const serviceCount = useMemo(
    () => photos.filter((p) => p.category === "service").length,
    [photos]
  );

  const visiblePhotos = useMemo(() => {
    if (photoTab === "all") return photos;
    return photos.filter((p) => p.category === photoTab);
  }, [photos, photoTab]);

  if (!video && photos.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Camera className="h-4 w-4 text-teal-600" />
          Inside {businessName} &amp; Our Work
        </h2>
      </div>

      {/* Featured 30s Service Video */}
      {video && (
        <div className="rounded-xl border border-stone-200 overflow-hidden bg-stone-950">
          <video
            src={video.public_url}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-80 object-contain bg-black"
          />
          <div className="bg-stone-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-stone-700 border-t border-stone-200">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800">
              <Film className="h-3.5 w-3.5" />
              {video.caption || "Quick look at our services"}
            </span>
            {video.duration_seconds ? (
              <span className="text-stone-500 font-medium shrink-0">
                {Math.round(video.duration_seconds)}s video
              </span>
            ) : null}
          </div>
        </div>
      )}

      {/* Photo Gallery Tabs + Grid */}
      {photos.length > 0 && (
        <div className="space-y-3">
          {centerCount > 0 && serviceCount > 0 && (
            <div className="inline-flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: `All (${photos.length})` },
                  { id: "center", label: `Grooming Center (${centerCount})` },
                  { id: "service", label: `Our Services (${serviceCount})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPhotoTab(t.id)}
                  className={`px-3 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    photoTab === t.id
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {visiblePhotos.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group relative rounded-xl overflow-hidden border border-stone-200 bg-stone-100 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.public_url}
                  alt={item.caption || `${businessName} photo`}
                  className="h-32 sm:h-36 w-full object-cover group-hover:scale-105 transition duration-200"
                />
                <div className="absolute top-1.5 left-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold">
                    {item.category === "center" ? "Center" : "Service"}
                  </span>
                </div>
                {item.caption && (
                  <div className="px-2.5 py-1.5 bg-white text-[11px] text-stone-700 truncate">
                    {item.caption}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close preview"
              className="absolute top-3 right-3 z-10 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxItem.public_url}
              alt={lightboxItem.caption || businessName}
              className="w-full max-h-[75vh] object-contain bg-stone-950"
            />
            <div className="px-4 py-3 flex items-center justify-between text-sm text-stone-800">
              <span className="font-medium">
                {lightboxItem.caption ||
                  (lightboxItem.category === "center"
                    ? "Our Grooming Center"
                    : "Service Showcase")}
              </span>
              <span className="text-xs text-stone-500 capitalize">
                {lightboxItem.category === "center"
                  ? "Grooming Center"
                  : "Service"}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
