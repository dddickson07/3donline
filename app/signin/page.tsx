// app/signin/page.tsx
//
// Custom sign-in page. Server component — calls signIn() via inline form
// actions so we don't need any client JS for the buttons.

import { redirect } from 'next/navigation';
import { auth, signIn } from '@/auth';

type SearchParams = Promise<{ callbackUrl?: string; error?: string }>;

const ENABLED_GOOGLE = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
);
const ENABLED_APPLE = Boolean(
  process.env.AUTH_APPLE_ID && process.env.AUTH_APPLE_SECRET
);

export default async function SignInPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { callbackUrl, error } = await searchParams;

  // If already signed in, bounce home (or to wherever they were headed).
  const session = await auth();
  if (session?.user) {
    redirect(callbackUrl ?? '/');
  }

  return (
    <div className="flex-1 flex items-center justify-center bg-black text-white px-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-semibold tracking-tight">Sign in to 3DOnline</h1>
          <p className="mt-3 text-sm text-zinc-400">
            Sign in to upload room scans and save your designs.
          </p>
        </div>

        {error && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-red-950/60 text-red-300 text-sm">
            Sign-in failed: {error}
          </div>
        )}

        <div className="space-y-3">
          {ENABLED_GOOGLE && (
            <form
              action={async () => {
                'use server';
                await signIn('google', {
                  redirectTo: callbackUrl ?? '/',
                });
              }}
            >
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-full bg-white text-black text-sm font-medium hover:bg-zinc-200 transition-colors"
              >
                <GoogleGlyph />
                Continue with Google
              </button>
            </form>
          )}

          {ENABLED_APPLE && (
            <form
              action={async () => {
                'use server';
                await signIn('apple', {
                  redirectTo: callbackUrl ?? '/',
                });
              }}
            >
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-full bg-zinc-900 border border-white/15 text-white text-sm font-medium hover:bg-zinc-800 transition-colors"
              >
                <AppleGlyph />
                Continue with Apple
              </button>
            </form>
          )}

          {!ENABLED_GOOGLE && !ENABLED_APPLE && (
            <div className="px-4 py-6 rounded-lg border border-yellow-900/60 bg-yellow-950/20 text-yellow-200 text-sm">
              <div className="font-semibold mb-1">No auth providers configured.</div>
              Set <code>AUTH_GOOGLE_ID</code> + <code>AUTH_GOOGLE_SECRET</code> in <code>.env.local</code>
              {' '}to enable Google sign-in. See <code>SETUP.md</code>.
            </div>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-zinc-600">
          By signing in you agree to let us store your scans and designs in your account.
        </p>
      </div>
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.836.86-3.048.86-2.345 0-4.328-1.584-5.036-3.711H.957v2.331A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.331z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962l3.007 2.331C4.672 5.166 6.655 3.58 9 3.58z"
      />
    </svg>
  );
}

function AppleGlyph() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden fill="currentColor">
      <path d="M13.04 9.59c-.02-2.05 1.67-3.04 1.75-3.09-.95-1.4-2.44-1.59-2.97-1.6-1.26-.13-2.46.74-3.1.74-.65 0-1.64-.73-2.7-.7-1.39.02-2.67.81-3.39 2.05C1.18 9.5 2.27 13.21 3.7 15.24c.7.99 1.53 2.1 2.62 2.06 1.05-.04 1.45-.68 2.72-.68 1.27 0 1.62.68 2.73.66 1.13-.02 1.85-1 2.54-2 .8-1.15 1.13-2.27 1.15-2.33-.02-.01-2.21-.85-2.42-3.36zM10.95 3.66c.58-.7.97-1.68.86-2.66-.83.03-1.84.55-2.45 1.25-.54.62-1.02 1.62-.89 2.58.93.07 1.89-.47 2.48-1.17z" />
    </svg>
  );
}
