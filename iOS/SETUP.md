# SpaceCapture iOS App — Setup Instructions

Follow these steps exactly and you'll have the app running on your iPhone/iPad in about 10 minutes.

---

## Step 1 — Create a new Xcode project

1. Open **Xcode** on your Mac
2. From the menu bar: **File → New → Project...**
3. Choose **iOS** at the top, then select **App** → click **Next**
4. Fill in the fields:
   - **Product Name:** `SpaceCapture`
   - **Team:** Select your Apple Developer account from the dropdown
   - **Organization Identifier:** `com.yourname` (e.g. `com.david` — anything works)
   - **Interface:** `SwiftUI`
   - **Language:** `Swift`
5. Click **Next**, then choose where to save it — save it inside the `3DOnline/iOS/` folder
6. Click **Create**

---

## Step 2 — Replace the default files with the SpaceCapture files

Xcode creates a few placeholder files by default. You need to replace them with the files already written for you in `3DOnline/iOS/SpaceCapture/`.

1. In Xcode, look at the left panel (the file navigator)
2. You'll see files like `ContentView.swift` and `SpaceCaptureApp.swift` already there — **delete them**:
   - Right-click each one → **Delete** → **Move to Trash**
3. Now drag all 5 files from `3DOnline/iOS/SpaceCapture/` into the Xcode file navigator:
   - `SpaceCaptureApp.swift`
   - `ContentView.swift`
   - `HomeView.swift`
   - `RoomScannerView.swift`
   - `CompletionView.swift`
4. When Xcode asks, make sure **"Add to target: SpaceCapture"** is checked → click **Finish**

---

## Step 3 — Add camera permission (required by Apple)

Apple requires you to explain why your app needs the camera.

1. In the Xcode file navigator, click on the file called **`Info.plist`**
   - (If you don't see it, go to the project settings: click the top item in the file navigator with the blue Xcode icon)
2. Look for a section called **"Custom iOS Target Properties"** or **"Info"**
3. Click the **+** button to add a new row
4. Type: `Privacy - Camera Usage Description`
5. Set the value to: `SpaceCapture needs camera access to scan your room in 3D.`

---

## Step 4 — Enable RoomPlan capability

RoomPlan is a built-in Apple framework — no installation needed, but you need to make sure your project targets iOS 16+.

1. Click the **blue project icon** at the top of the file navigator (the SpaceCapture project)
2. Click on **SpaceCapture** under **Targets**
3. Go to the **General** tab
4. Under **Minimum Deployments**, set **iOS** to **16.0**

---

## Step 5 — Connect your iPhone/iPad and run the app

1. Plug your iPhone or iPad Pro into your Mac with a cable
2. If prompted on your iPhone, tap **Trust This Computer**
3. At the top of Xcode, click the device selector (it might say "Any iOS Device" or "iPhone 16 Simulator") and select **your actual device** from the list
4. Click the **▶ Play button** (top left of Xcode) to build and run
5. The first time, Xcode may ask you to trust your developer account on your iPhone:
   - On your iPhone: **Settings → General → VPN & Device Management → [your Apple ID] → Trust**
   - Then press Play in Xcode again

---

## What you'll see

When the app launches on your iPhone/iPad:
- A home screen explaining how to scan
- A **Start Scanning** button
- Once scanning, a live camera view with Apple's built-in guidance overlay (similar to Face ID setup) — it highlights walls, furniture, doors, and windows as it detects them
- Live counters showing walls, doors, windows, and objects found
- A **Done** button that activates once enough of the room is captured
- After scanning: a **Preview in 3D** button and a **Share / Export** button to send the file to your Mac

---

## Troubleshooting

**"RoomPlan is not available on this device"**
→ RoomPlan requires a LiDAR sensor. It works on: iPhone 12 Pro, 13 Pro, 14 Pro, 15 Pro, 16 Pro (all variants), and iPad Pro (2020 and later).

**Build fails with signing error**
→ Go to project settings → Targets → SpaceCapture → Signing & Capabilities → make sure your Team is selected and "Automatically manage signing" is checked.

**App crashes immediately**
→ Make sure you added the Camera Privacy description in Step 3. Missing this causes an instant crash.
