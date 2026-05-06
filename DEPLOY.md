# Deploying 3DOnline to Vercel

Follow these steps to get the app live on the internet, with cloud storage for your room scans.

---

## Step 1 — Push your code to GitHub

Vercel deploys from GitHub. If you haven't already:

1. Go to [github.com](https://github.com) and create a free account
2. Create a new repository called `3DOnline` (set it to Private)
3. On your Mac, open Terminal and run:

```bash
cd ~/Desktop/Projects/3DOnline
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/3DOnline.git
git push -u origin main
```

---

## Step 2 — Deploy to Vercel

1. Go to [vercel.com](https://vercel.com) and sign up (use "Continue with GitHub")
2. Click **Add New → Project**
3. Find your `3DOnline` repository and click **Import**
4. Leave all settings as default — Vercel auto-detects Next.js
5. Click **Deploy**

Your app will be live at a URL like `https://3d-online-abc123.vercel.app` in about 2 minutes.

---

## Step 3 — Set up Vercel Blob Storage (for room scans)

The "My Room Scans" tab needs cloud storage to save your scans.

1. In Vercel, go to your project dashboard
2. Click the **Storage** tab at the top
3. Click **Create Database → Blob**
4. Name it `3donline-scans` → click **Create**
5. Once created, click **`.env.local`** button — this shows your secret key
6. Copy the `BLOB_READ_WRITE_TOKEN=vercel_blob_rw_...` line

---

## Step 4 — Add the secret key to your project

1. In Vercel, go to your project → **Settings → Environment Variables**
2. Click **Add New**:
   - **Key:** `BLOB_READ_WRITE_TOKEN`
   - **Value:** paste the token you copied above
   - **Environments:** check all three (Production, Preview, Development)
3. Click **Save**
4. Go back to your project and click **Redeploy** (top right) so the new key takes effect

---

## Step 5 — Test it

1. Open your live Vercel URL
2. Click **My Room Scans** tab
3. Click **Upload Scan** and select a `.usdz` file from your iPad scan
4. Once uploaded, click it to open in the 3D viewer

---

## For local development with Blob storage

To test uploads locally (not just on Vercel):

1. Install the Vercel CLI: open Terminal and run `npm install -g vercel`
2. Run `vercel link` in the project folder to connect to your Vercel project
3. Run `vercel env pull .env.local` to download your environment variables
4. Run `npm run dev` as usual — uploads will now work locally too

---

## Updating the app after making changes

Every time you push new code to GitHub, Vercel automatically redeploys:

```bash
git add .
git commit -m "describe what you changed"
git push
```

Vercel picks it up automatically — no manual steps needed.
