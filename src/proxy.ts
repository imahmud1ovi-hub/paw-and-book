import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { isAdminEmail } from "@/lib/admin-auth";

export async function proxy(request: NextRequest) {
  const env = getSupabaseEnv();
  if (!env) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const isProtected =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/expenses") ||
    pathname.startsWith("/staff") ||
    pathname.startsWith("/billing") ||
    pathname.startsWith("/admin");

  if (!user && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  async function checkIsAdmin(): Promise<boolean> {
    if (!user) return false;
    if (isAdminEmail(user.email)) return true;
    const { data } = await supabase.rpc("admin_check_access");
    return data === true;
  }

  // Team-only /admin route: return real HTTP 403 Forbidden for non-admin users
  if (user && pathname.startsWith("/admin")) {
    const allowed = await checkIsAdmin();
    if (!allowed) {
      return new NextResponse(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>403 Forbidden — Paw&amp;Book</title></head><body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#faf8f5;color:#1c1917;margin:0;padding:16px"><div style="max-width:420px;background:#fff;border:1px solid #fecdd3;border-radius:16px;padding:28px;text-align:center"><h1 style="margin:0 0 8px;font-size:22px">403 — Forbidden</h1><p style="margin:0 0 20px;color:#57534e;font-size:14px">This admin page is restricted to the Paw&amp;Book team.</p><a href="/dashboard" style="display:inline-block;background:#0d9488;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-size:14px;font-weight:600">Go to dashboard</a></div></body></html>`,
        {
          status: 403,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }
      );
    }
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    const isAdmin = await checkIsAdmin();
    const targetUrl = request.nextUrl.clone();
    targetUrl.search = "";
    targetUrl.pathname = isAdmin ? "/admin" : "/dashboard";
    return NextResponse.redirect(targetUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/reports/:path*",
    "/expenses/:path*",
    "/staff/:path*",
    "/billing",
    "/admin/:path*",
    "/login",
    "/signup",
  ],
};
