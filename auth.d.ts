// auth.d.ts
//
// Type augmentation: tell TypeScript that `session.user.id` exists.
// (Auth.js's default Session type doesn't include id since it's adapter-specific.)

import 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
