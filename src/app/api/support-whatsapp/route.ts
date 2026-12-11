import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const topic = (searchParams.get("topic") ?? "").trim();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const [{ data: digitsData }, { data: business }] = await Promise.all([
    supabase.rpc("get_support_whatsapp_digits"),
    supabase
      .from("businesses")
      .select("name, slug")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const digits = String(
    digitsData || process.env.SUPPORT_WHATSAPP_DIGITS || ""
  ).replace(/\D/g, "");

  if (!digits) {
    return NextResponse.redirect(`${origin}/dashboard/hours`);
  }

  const shopLabel = business?.name
    ? `${business.name} (/book/${business.slug})`
    : user.email || "my shop";

  const message = topic
    ? `Hi Paw&Book Team! I need help with ${topic} for my shop ${shopLabel}.`
    : `Hi Paw&Book Team! I need help with my shop ${shopLabel}.`;

  const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  return NextResponse.redirect(waUrl);
}
