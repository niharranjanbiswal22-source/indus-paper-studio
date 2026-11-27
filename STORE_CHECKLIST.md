# INDUS PDF — Store Launch & Security Checklist

- **App Name:** INDUS PDF
- **Package / Bundle ID:** `com.niharinduspdf.app`
- **Developer:** Nihar Ranjan Biswal

## Included Security & Store Compliance
- **On-Device Processing:** All PDF generation, merging, splitting, compression, OCR, signing, redaction, and AES-256 encryption execute locally in browser memory.
- **HTTP Security Headers:** `src/server.ts` applies `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy: camera=(self)`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
- **Input & Filename Hardening:** `sanitizeFilename` strips traversal/control characters; empty (`0` byte) and >150 MB PDFs are rejected safely.
- **Account Deletion (Apple 5.1.1(v) & Google Play):** Built-in **Delete Account Permanently** flow in `/auth` (with password / Google re-authentication and optional local wipe) and linked from `/settings`.
- **Legal Pages:** Live `/privacy` (Privacy Policy) and `/terms` (Terms & Conditions) linked in footers, `/auth`, and `/settings`.
- **Store Icons:**
  - `public/icon-1024.png` (1024x1024 24-bit RGB PNG, zero transparency — Apple App Store ready)
  - `public/icon-512.png` (512x512 PNG — Google Play Store & PWA maskable)
  - `public/icon-192.png` (192x192 PNG — PWA)

## Before Uploading Binaries
1. **Deploy Web / Configure Live Domain:** Add your production HTTPS domain in Firebase Console → Authentication → Settings → Authorized domains.
2. **Android (Play Store `.aab`):** Wrap `.output/public` using Capacitor (`npx cap add android`, copy `icon-512.png` / adaptive icons, add camera permission in `AndroidManifest.xml`, build signed `.aab` in Android Studio).
3. **iOS (App Store `.ipa`):** On a Mac with Xcode, run `npx cap add ios`, set `NSCameraUsageDescription` & `NSPhotoLibraryUsageDescription` in `Info.plist`, use `public/icon-1024.png`, and archive via Xcode for App Store Connect.
