export const PET_TYPE_OPTIONS = [
  "Dog",
  "Cat",
  "Bird",
  "Rabbit",
  "Other",
] as const;

export type PetTypeOption = (typeof PET_TYPE_OPTIONS)[number];

export const MAX_VIDEO_DURATION_SECONDS = 30;
export const MAX_IMAGE_SIZE_MB = 5;
export const MAX_VIDEO_SIZE_MB = 40;
export const MAX_CENTER_PHOTOS = 8;
export const MAX_SERVICE_PHOTOS = 12;

export function normalizePetType(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "Dog";
  return trimmed.slice(0, 40);
}

export function isValidVideoDuration(durationSeconds: number): boolean {
  return (
    Number.isFinite(durationSeconds) &&
    durationSeconds > 0 &&
    durationSeconds <= MAX_VIDEO_DURATION_SECONDS + 0.5
  );
}
