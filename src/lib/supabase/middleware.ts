/**
 * Supabase Middleware Client
 * For use in Next.js middleware to refresh sessions
 */

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  // Expose the current path to Server Components (dashboard layout uses it to
  // enforce role → page access centrally).
  request.headers.set('x-pathname', request.nextUrl.pathname);

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session if expired - important for Server Components
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Define public routes that don't require authentication.
  // /api/cron is not user-facing: Vercel Cron calls it with no session, so it
  // must bypass the login redirect. Those routes authenticate themselves with
  // CRON_SECRET (Vercel sends it as `Authorization: Bearer <secret>`).
  // /offline holds no data; the service worker stores it at install time, which
  // can happen before login. A stored redirect cannot be shown offline.
  // /api/ingest de oturum tasimaz: dis servis (Grok) cerezle degil,
  // Authorization: Bearer <INGEST_TOKEN> ile kendini dogrular.
  const publicRoutes = ['/login', '/auth/callback', '/api/cron', '/offline', '/api/ingest'];
  const isPublicRoute = publicRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  // Redirect to login if not authenticated and trying to access protected route
  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Redirect to dashboard if authenticated and trying to access login
  if (user && request.nextUrl.pathname === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
