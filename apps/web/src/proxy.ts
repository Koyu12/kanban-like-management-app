import { NextResponse, type NextRequest } from 'next/server';

// Better Auth's session cookie; it gains a `__Secure-` prefix in production.
const SESSION_COOKIES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
];

// Optimistic check: the cookie's presence only decides the redirect; the API validates the session.
export function proxy(request: NextRequest) {
  if (SESSION_COOKIES.some((name) => request.cookies.has(name))) return;

  const signIn = new URL('/sign-in', request.url);
  signIn.searchParams.set(
    'next',
    request.nextUrl.pathname + request.nextUrl.search,
  );
  return NextResponse.redirect(signIn);
}

export const config = {
  // Every app page except the auth pages, the proxied API and static assets.
  matcher: ['/((?!api|_next|sign-in|sign-up|favicon.ico).*)'],
};
