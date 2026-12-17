# CircularChain mobile app

Expo / React Native app for registering returned products by scanning their QR code or barcode, and for checking a product's history. It talks to the same API as the web dashboard. See the [root README](../README.md) for the overall project.

## What it does

- **Sign in / sign up** with email and password (Firebase Auth), plus "Forgot password" reset emails. New accounts get a verification email and can sign in once verified (the API only accepts verified emails).
- **Home:** registry counts by status and your recent products; tap one for its details and full history. Reloads whenever you open it.
- **Scanner:** reads QR codes and common barcodes (EAN-13, UPC-A, Code 128, Code 39 and others) with the back camera, then either **registers** the product or shows its **history**. The camera only runs while this tab is open.

## Run it

```bash
cp .env.example .env      # set EXPO_PUBLIC_API_URL to the API, e.g. https://circularchain-api.onrender.com
npm install
npx expo start            # scan the QR code with Expo Go, or press a / i for an emulator
```

`EXPO_PUBLIC_API_URL` is inlined at build time. For an API running on your computer, use its LAN address (for example `http://192.168.1.6:3001`) so the phone can reach it.

## Checks

```bash
npm run typecheck
npm run lint
../e2e/run-mobile.sh      # 17-step end-to-end test on the web build (see below)
```

The end-to-end test runs the app's web build in a phone-sized browser against a local API and the Firebase Auth emulator. A fake camera shows a QR code, so the real scanning code runs. It covers sign-up, email verification, sign-in errors, password reset, scanning and registering, duplicate scans, product history, the product screen and sign-out. It does not replace trying the app on a real phone (native camera permissions, Expo Go).
