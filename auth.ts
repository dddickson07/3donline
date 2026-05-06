// auth.ts
//
// Auth.js v5 configuration. Re-exports `auth`, `signIn`, `signOut`, and
// `handlers` so the rest of the app imports them from a single place.
//
// Provider notes:
//   - Google requires AUTH_GOOGLE_ID + AUTH_GOOGLE_SECRET. Set both before
//     local dev to be useful.
//   - Apple is only registered if AUTH_APPLE_ID + AUTH_APPLE_SECRET are set.
//     The Apple "secret" is a short-lived JWT — generate it with
//     `node scripts/gen-apple-secret.mjs` once you have your .p8 key.
//
// Session strategy: JWT (default in v5). The Drizzle adapter still backs
// account/user storage; sessions live in the JWT to skip a DB read on every
// request. Switch to "database" sessions in `session.strategy` if you ever
// need server-side session invalidation.

import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import Apple from 'next-auth/providers/apple';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { db } from '@/db';
import {
  users,
  accounts,
  sessions,
  verificationTokens,
  authenticators,
} from '@/db/schema';

const providers: NextAuthConfig['providers'] = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    })
  );
}

if (process.env.AUTH_APPLE_ID && process.env.AUTH_APPLE_SECRET) {
  providers.push(
    Apple({
      clientId: process.env.AUTH_APPLE_ID,
      clientSecret: process.env.AUTH_APPLE_SECRET,
    })
  );
}

export const config: NextAuthConfig = {
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
    authenticatorsTable: authenticators,
  }),

  providers,

  session: { strategy: 'jwt' },

  pages: {
    signIn: '/signin',
  },

  callbacks: {
    /**
     * Persist the database user id onto the JWT token.
     * Auth.js writes the adapter user id to `user.id` on first sign-in;
     * we copy it to `token.sub` so it survives across requests.
     */
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },

    /**
     * Expose the user id on the session object that client + server code reads.
     */
    async session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(config);
