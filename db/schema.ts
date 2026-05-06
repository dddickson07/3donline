// db/schema.ts
//
// Drizzle ORM schema for 3DOnline.
//
// Two groups of tables:
//   1) Auth.js tables (user, account, session, verificationToken, authenticator) —
//      shapes mirror @auth/drizzle-adapter so we can pass them to PostgresDrizzleAdapter.
//   2) App tables (scans, designs, designVersions, shareLinks).
//
// Whenever you change this file, regenerate migrations:
//   npm run db:generate
//   npm run db:migrate

import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { AdapterAccountType } from '@auth/core/adapters';

// ─── Auth.js tables ──────────────────────────────────────────────────────────

export const users = pgTable('user', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text('name'),
  email: text('email').unique(),
  emailVerified: timestamp('emailVerified', { mode: 'date' }),
  image: text('image'),
});

export const accounts = pgTable(
  'account',
  {
    userId: text('userId')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<AdapterAccountType>().notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('providerAccountId').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (account) => [
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ]
);

export const sessions = pgTable('session', {
  sessionToken: text('sessionToken').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
});

export const verificationTokens = pgTable(
  'verificationToken',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { mode: 'date' }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })]
);

export const authenticators = pgTable(
  'authenticator',
  {
    credentialID: text('credentialID').notNull().unique(),
    userId: text('userId')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    providerAccountId: text('providerAccountId').notNull(),
    credentialPublicKey: text('credentialPublicKey').notNull(),
    counter: integer('counter').notNull(),
    credentialDeviceType: text('credentialDeviceType').notNull(),
    credentialBackedUp: boolean('credentialBackedUp').notNull(),
    transports: text('transports'),
  },
  (a) => [primaryKey({ columns: [a.userId, a.credentialID] })]
);

// ─── App tables ──────────────────────────────────────────────────────────────

/**
 * A room scan uploaded from the iOS companion app or the browser.
 * One blob in Vercel Blob storage = one row here.
 */
export const scans = pgTable(
  'scans',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Display name. Defaults to the original filename. */
    name: text('name').notNull(),
    /** Public Vercel Blob URL — what the viewer fetches. */
    blobUrl: text('blob_url').notNull(),
    /** Path within the Blob store, used for deletion. */
    blobPathname: text('blob_pathname').notNull(),
    /** MIME type — usually model/vnd.usdz+zip or model/gltf-binary. */
    contentType: text('content_type'),
    sizeBytes: integer('size_bytes'),
    /** When the scan was captured on-device (if known). */
    capturedAt: timestamp('captured_at', { mode: 'date' }),
    createdAt: timestamp('created_at', { mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('scans_blob_url_idx').on(t.blobUrl)]
);

/**
 * A design = a layout of placed virtual objects on top of a scan.
 * Each design has many versions (history); the "current" version is the
 * design_versions row with the matching id stored on the design (or just
 * the most recent, if currentVersionId is null).
 */
export const designs = pgTable('designs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  scanId: text('scan_id')
    .notNull()
    .references(() => scans.id, { onDelete: 'cascade' }),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull().default('Untitled design'),
  /** Most recent version. Null until first save. */
  currentVersionId: text('current_version_id'),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date' }).notNull().defaultNow(),
});

/**
 * One snapshot of a design. Created on every Save; lets the user
 * restore prior iterations.
 *
 * `sceneJson` shape (target — Phase 3 will define exactly):
 *   {
 *     placedObjects: [
 *       {
 *         id: string,
 *         libraryItemId: string,
 *         position: [x, y, z],
 *         rotation: [x, y, z, w],   // quaternion
 *         scale: [x, y, z],
 *       }
 *     ]
 *   }
 */
export const designVersions = pgTable('design_versions', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  designId: text('design_id')
    .notNull()
    .references(() => designs.id, { onDelete: 'cascade' }),
  /** Optional human label (e.g. "with the blue couch"). */
  label: text('label'),
  sceneJson: jsonb('scene_json').notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
});

/**
 * A token-based read-only share link for a design.
 * Anyone with the URL can view the design without signing in.
 */
export const shareLinks = pgTable(
  'share_links',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    designId: text('design_id')
      .notNull()
      .references(() => designs.id, { onDelete: 'cascade' }),
    /** The opaque token used in the share URL. */
    token: text('token').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Null = never expires. */
    expiresAt: timestamp('expires_at', { mode: 'date' }),
    revokedAt: timestamp('revoked_at', { mode: 'date' }),
    createdAt: timestamp('created_at', { mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('share_links_token_idx').on(t.token)]
);

// ─── Type helpers ────────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type Scan = typeof scans.$inferSelect;
export type NewScan = typeof scans.$inferInsert;
export type Design = typeof designs.$inferSelect;
export type DesignVersion = typeof designVersions.$inferSelect;
export type ShareLink = typeof shareLinks.$inferSelect;
