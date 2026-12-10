import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import type { Business, BusinessMedia } from "@/types/database";
import { MediaManager } from "./media-manager";

export default async function MediaPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: business }, { data: media }] = await Promise.all([
    supabase
      .from("businesses")
      .select("*")
      .eq("id", user.id)
      .single<Business>(),
    supabase
      .from("business_media")
      .select("*")
      .eq("business_id", user.id)
      .order("created_at", { ascending: false })
      .returns<BusinessMedia[]>(),
  ]);

  if (!business) return null;

  const isReadOnly = evaluateBusinessAccess(business).isReadOnly;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Photos &amp; Service Video
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Upload photos of your grooming center, examples of services
          you&apos;ve given, and 1 short video (max 30 seconds) for pet owners
          to see.
        </p>
      </div>

      <MediaManager
        businessId={business.id}
        businessSlug={business.slug}
        media={media ?? []}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}
