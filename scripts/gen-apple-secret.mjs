#!/usr/bin/env node
// scripts/gen-apple-secret.mjs
//
// Generates the AUTH_APPLE_SECRET JWT from your Apple Developer .p8 key.
// Apple Sign In requires this JWT as the OAuth client_secret.
// JWTs expire in at most 6 months — re-run this script and update the env var
// on whatever cadence you want.
//
// Usage:
//   AUTH_APPLE_TEAM_ID=ABC123XYZ \
//   AUTH_APPLE_KEY_ID=KEYID45678 \
//   AUTH_APPLE_ID=com.dddickson.threedonline.web \
//   AUTH_APPLE_PRIVATE_KEY="$(cat AuthKey_KEYID45678.p8)" \
//   node scripts/gen-apple-secret.mjs
//
// Then copy the printed JWT into AUTH_APPLE_SECRET.

import { SignJWT, importPKCS8 } from 'jose';

const teamId = process.env.AUTH_APPLE_TEAM_ID;
const keyId = process.env.AUTH_APPLE_KEY_ID;
const clientId = process.env.AUTH_APPLE_ID;
const privateKeyPem = process.env.AUTH_APPLE_PRIVATE_KEY;

if (!teamId || !keyId || !clientId || !privateKeyPem) {
  console.error('Missing one of: AUTH_APPLE_TEAM_ID, AUTH_APPLE_KEY_ID, AUTH_APPLE_ID, AUTH_APPLE_PRIVATE_KEY');
  process.exit(1);
}

const SIX_MONTHS_SECONDS = 60 * 60 * 24 * 180;
const now = Math.floor(Date.now() / 1000);

const privateKey = await importPKCS8(privateKeyPem, 'ES256');

const jwt = await new SignJWT({})
  .setProtectedHeader({ alg: 'ES256', kid: keyId })
  .setIssuer(teamId)
  .setIssuedAt(now)
  .setExpirationTime(now + SIX_MONTHS_SECONDS)
  .setAudience('https://appleid.apple.com')
  .setSubject(clientId)
  .sign(privateKey);

process.stdout.write(jwt + '\n');
