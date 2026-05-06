// db/index.ts
//
// Shared Drizzle client.
//
// Uses Vercel's serverless-friendly Postgres pool (`@vercel/postgres`),
// which works locally with the same POSTGRES_URL pulled via `vercel env pull`.

import { drizzle } from 'drizzle-orm/vercel-postgres';
import { sql } from '@vercel/postgres';
import * as schema from './schema';

export const db = drizzle(sql, { schema });

export type Database = typeof db;
export { schema };
