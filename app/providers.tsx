'use client';

// app/providers.tsx
//
// Client-only providers wrapper. Currently just SessionProvider so that
// `useSession()` works inside client components like SceneGallery.

import { SessionProvider } from 'next-auth/react';

export function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
