// drizzle.config.ts
//
// Drizzle Kit configuration. Used by:
//   npm run db:generate  — diff schema.ts → write SQL migration
//   npm run db:migrate   — apply pending migrations to the database
//   npm run db:studio    — open the in-browser DB explorer

import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

// Next.js auto-loads .env.local for the dev server, but standalone CLI tools
// like drizzle-kit don't — so do it ourselves here.
config({ path: '.env.local' });

if (!process.env.POSTGRES_URL) {
  throw new Error(
    'POSTGRES_URL is not set. Run `vercel env pull .env.local` first (see SETUP.md).'
  );
}

export default defineConfig({
  schema: './db/schema.ts',
  out: './db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.POSTGRES_URL,
  },
  // Strict + verbose surface schema diffs clearly in the terminal.
  strict: true,
  verbose: true,
});
