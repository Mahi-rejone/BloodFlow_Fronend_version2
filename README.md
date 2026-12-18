# BloodFlow Frontend

Web app and Android app for **BloodFlow**, a blood donation platform. Built with Next.js; the Android app is a Capacitor shell around the same website.

- Live site: https://bloodflow-kappa.vercel.app
- API: see the backend repository (`https://bloodflowbackend.vercel.app/api/v1`)

## Features

- **Donors:** register with a district, browse blood requests and other donors, pledge blood, confirm a donation with a one-time code, view history.
- **Requesters:** create a request with a **hospital search and map pin**. The hospital name, district, town and address fill in automatically; the district comes from a list of the 64 districts of Bangladesh. See which donors were notified and who accepted.
- **Notifications:** donors registered in the hospital's district are notified of every matching request. In emergencies (blood needed within 24 hours) the requester can alert donors by live location in rings of 5, 10 and 25 km. Tapping an alert opens a screen to **accept or decline**.
- **Donor controls** (Profile > Alerts and location): turn notifications off, share live location (Android app), or pause alerts for 24 hours or 7 days.
- **Admin dashboard:** live counts, monthly requests and donations, donors by blood group, and alert statistics.
- **Also:** blogs, events, money donations (SSLCommerz), contact form, eligibility checker, FAQ.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Redux Toolkit with RTK Query and redux-persist, Ant Design 6, Tailwind CSS 4, shadcn/ui, Recharts, Leaflet with react-leaflet (map), Capacitor 9 (Android).

## Project structure

```
src/
  app/
    (AuthPage)/         login, register, verify, forgot/reset password
    (MainPage)/
      (withnav)/        public and donor pages (requests, donors, blogs, events,
                        profile, emergency alert screen, ...)
      (withoutnav)/     admin area (dashboard, users, blogs, events, donations)
  components/           shared components (map picker, alert settings, charts, ...)
  const/                static data (the 64 districts)
  lib/
    geocoding.ts        hospital search and pin lookup
    native/             Android-only code: push, location sharing, prompts
  redux/                store, base API, one API slice per feature
android/                Capacitor Android project
```

## Getting started

**Requirements:** Node.js 22 or newer (Node 24 or newer for the Android steps below) and a running backend.

```bash
npm install
```

Copy `.env.example` to `.env.local` (or create it):

```
NEXT_PUBLIC_BASE_URL=http://localhost:5000/api/v1
# Optional: nicer map tiles (a public Mapbox token restricted to your site URL)
NEXT_PUBLIC_MAPBOX_TOKEN=
```

`NEXT_PUBLIC_BASE_URL` must point at the backend's `/api/v1`. The backend's `ORIGIN` must be this site's URL (for example `http://localhost:3000`), because the app uses cookies.

```bash
npm run dev          # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (downloads Google Fonts, so it needs internet) |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |

Type-check without building: `npx tsc --noEmit`.

### Maps and hospital search

Search and address lookup use free OpenStreetMap services (**Photon** for search and **Nominatim** for the pin). They need no account or key. They are public services with fair-use limits, which is fine for a project this size; for heavy use, replace the two functions in `src/lib/geocoding.ts` with a paid or self-hosted geocoder. Small hospitals missing from OpenStreetMap will not appear in search; tap the map to place the pin and type the name instead.

### Districts

`src/const/bdDistricts.ts` holds the 64 districts and alternative spellings. Keep it in sync with the backend list (`src/app/modules/emergency/districts.ts`), because donors are matched on the district.

## Android app

The Android app is a Capacitor shell that loads the live website (`server.url` in `capacitor.config.ts`), so **web changes appear in the app without a new APK**. A new APK is only needed when native code changes (plugins, permissions, icons).

What the app adds over the website: push notifications, live location sharing (a foreground service with a visible notification), and a one-time prompt after sign-in asking donors to share location.

### Build the APK

1. Create a Firebase project, add an Android app with package name `com.mahi.bloodflow`, and put the downloaded `google-services.json` in `android/app/`.
2. With Node 24 or newer:
   ```bash
   npm install
   npx cap sync android
   ```
3. Open the `android/` folder in Android Studio and build the APK.

### Testing on a phone

- Many phones (Xiaomi, Oppo, Vivo, Samsung and others) stop apps in the background. For testing, set BloodFlow to **Unrestricted** in the phone's battery settings.
- The profile shows when your location was last updated, which is the easiest way to check that background sharing works.
- The background location plugin (`@capacitor-community/background-geolocation`) officially lists support up to Capacitor 7, while this project uses Capacitor 9. If the Android build fails inside that plugin, that is the likely cause.

## Deployment (Vercel)

1. Import the repository in Vercel.
2. Set `NEXT_PUBLIC_BASE_URL` (and optionally `NEXT_PUBLIC_MAPBOX_TOKEN`).
3. The backend's `ORIGIN` must be the deployed site's URL.

## Troubleshooting

- **Logged out right after login, or API calls fail with a CORS error:** `ORIGIN` on the backend does not match this site's URL, or `NEXT_PUBLIC_BASE_URL` is wrong.
- **`npm run build` fails fetching Google Fonts:** you are offline; fonts are downloaded at build time.
- **`npx cap sync` says it needs Node 24:** upgrade Node for that command.
- **District or address fields stay empty after dropping a pin:** the lookup service may be busy or rate limited; wait a moment and try again, or fill them in by hand.
- **Notifications don't arrive on the phone:** check the backend's `FIREBASE_SERVICE_ACCOUNT`, that notifications are allowed for the app in Android settings, and that `google-services.json` is in `android/app/`.
