# Setup checklist

This file lists everything **you (David)** need to set up outside the codebase to run 3DOnline locally and in production. Work through it once and you're done.

I (Claude) write the code. You click the consoles.

---

## 1. Vercel Postgres database (required)

Phase 1 needs a real database. Vercel Postgres is the path of least resistance.

1. Open the Vercel dashboard → your project → **Storage** tab → **Create Database** → **Postgres**.
2. Name it `3donline-db`, pick the region closest to you, click **Create**.
3. After it provisions, click **Connect Project** → select your `3DOnline` project → all environments.
4. Vercel auto-injects these env vars into your project: `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_USER`, `POSTGRES_HOST`, `POSTGRES_PASSWORD`, `POSTGRES_DATABASE`.
5. To pull them into your local `.env.local`:

   ```bash
   npx vercel env pull .env.local
   ```

That's it. No table creation needed — Drizzle migrations handle that.

---

## 2. Vercel Blob (already done — verify)

You presumably already have this since the existing demo uploads to Blob. If not:

1. Vercel dashboard → **Storage** → **Create Database** → **Blob**.
2. Connect to the `3DOnline` project.
3. `npx vercel env pull .env.local` (refreshes the local file).

You should now have `BLOB_READ_WRITE_TOKEN` in `.env.local`.

---

## 3. NextAuth secret (required, 30 seconds)

Generate a random secret used to sign session cookies:

```bash
openssl rand -base64 32
```

Add the output to `.env.local`:

```
AUTH_SECRET=<paste-the-output-here>
```

---

## 4. Google OAuth client (required for Phase 1)

Free, no payment required.

1. Go to https://console.cloud.google.com → create a new project (or pick an existing one).
2. **APIs & Services → OAuth consent screen** → **External** → fill in app name "3DOnline", support email, your email under developer contact. Save.
3. **APIs & Services → Credentials** → **Create Credentials → OAuth client ID**.
4. Application type: **Web application**. Name: "3DOnline local".
5. **Authorized JavaScript origins:**
   - `http://localhost:3000`
   - `https://your-vercel-domain.vercel.app` (add when you deploy)
6. **Authorized redirect URIs:**
   - `http://localhost:3000/api/auth/callback/google`
   - `https://your-vercel-domain.vercel.app/api/auth/callback/google` (add when you deploy)
7. Click Create. Copy the Client ID and Client Secret into `.env.local`:

   ```
   AUTH_GOOGLE_ID=<client-id>
   AUTH_GOOGLE_SECRET=<client-secret>
   ```

---

## 5. Apple Sign In (optional for now — needed before iOS app ships)

Skip this for Phase 1 if you want — Google sign-in is enough to test. Required before the iOS companion app can sign people in.

Requires an **Apple Developer account ($99/year)**. Once you have one:

1. https://developer.apple.com/account → **Certificates, Identifiers & Profiles**.
2. **Identifiers** → `+` → **App IDs** → create one for the iOS app (e.g. `com.dddickson.threedonline`). Enable **Sign In with Apple** capability.
3. **Identifiers** → `+` → **Services IDs** → create one for the web (e.g. `com.dddickson.threedonline.web`). Enable **Sign In with Apple**, configure with:
   - Primary App ID: the App ID from step 2.
   - Domains: `your-vercel-domain.vercel.app` (and `localhost` is *not* accepted — for local dev, use a tunnel like `ngrok` or skip Apple locally).
   - Return URL: `https://your-vercel-domain.vercel.app/api/auth/callback/apple`.
4. **Keys** → `+` → name it "3DOnline Sign In with Apple" → enable **Sign In with Apple** → Configure → primary App ID → Save → Continue → Register. **Download the .p8 file (you only get one chance)**. Note the Key ID.
5. Note your **Team ID** (top right of the developer portal).
6. Add to `.env.local`:

   ```
   AUTH_APPLE_ID=<services-id>             # e.g. com.dddickson.threedonline.web
   AUTH_APPLE_TEAM_ID=<team-id>
   AUTH_APPLE_KEY_ID=<key-id>
   AUTH_APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
   ...contents of the .p8 file...
   -----END PRIVATE KEY-----"
   ```

   (The `\n` line breaks inside the key matter — keep the literal newlines.)

---

## 6. Verify

```bash
npm install
npm run db:migrate
npm run dev
```

Open http://localhost:3000, click Sign in, pick Google. You should land back on the app signed in. Upload a scan from the gallery — it should appear only when you're signed in as you.

---

## What's in `.env.local` when you're done

```
# DB (from `vercel env pull`)
POSTGRES_URL=...
POSTGRES_URL_NON_POOLING=...
POSTGRES_PRISMA_URL=...
POSTGRES_USER=...
POSTGRES_HOST=...
POSTGRES_PASSWORD=...
POSTGRES_DATABASE=...

# Blob (from `vercel env pull`)
BLOB_READ_WRITE_TOKEN=...

# Auth
AUTH_SECRET=<openssl rand -base64 32>
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...

# Apple (optional)
AUTH_APPLE_ID=...
AUTH_APPLE_TEAM_ID=...
AUTH_APPLE_KEY_ID=...
AUTH_APPLE_PRIVATE_KEY="..."
```

When you deploy to Vercel, mirror all of these into the project's environment variables (Vercel dashboard → Settings → Environment Variables), and add the production callback URLs to the Google + Apple consoles.
