import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { supabasePublishableKey, supabaseUrl } from '@/lib/supabase/env';

// Keeps the Supabase session fresh on app routes. Public pages are cached and never touch cookies.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Stops a CDN from caching a response that carries someone's session.
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: [
    // onquest.in/ checks who's signed in to send them to Home.
    '/',
    '/login',
    '/onboarding',
    '/welcome',
    '/home',
    '/explore',
    '/notifications',
    '/quests/:path*',
    '/blogs/:path*',
    '/create',
    '/settings/:path*',
    '/auth/:path*',
  ],
};
