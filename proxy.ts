// proxy.ts
//
// Next.js 16 renamed `middleware.ts` → `proxy.ts`. Same idea: runs on every
// matched request before the route handler / page renders.
//
// We use it for ONE thing: bouncing un-authed users from protected pages
// to /signin. API routes do their OWN session checks (clearer error codes,
// finer-grained 401 responses) instead of relying on this.

import { auth } from '@/auth';
import { NextResponse } from 'next/server';

export default auth(async (req) => {
  // `auth()` here is the wrapped middleware from Auth.js v5: it injects the
  // session onto req.auth.
  const isAuthed = Boolean(req.auth?.user);

  if (!isAuthed) {
    const signInUrl = new URL('/signin', req.url);
    signInUrl.searchParams.set('callbackUrl', req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
});

export const config = {
  // Protect authed pages here. The landing page (/) and sign-in are
  // intentionally public — landing offers Demo Splats (no scan upload) without
  // requiring an account, and uses client-side guards on the My Scans tab.
  matcher: ['/design/:path*', '/library', '/account/:path*'],
};
