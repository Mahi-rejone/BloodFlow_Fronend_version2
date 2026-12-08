// Android-app side of emergency alerts: push registration and location
// sharing. Everything here is a no-op in a normal browser.

import { registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";
import Swal from "sweetalert2";
import { isNativeApp } from "./platform";
import { nativeRequest } from "./nativeApi";

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>(
  "BackgroundGeolocation",
);

const TOKEN_KEY = "bf_push_token";
const ASKED_KEY = "bf_push_asked";
const LOCATION_PROMPT_KEY = "bf_location_prompt";
const EMERGENCY_CHANNEL = "emergency";
const REQUESTS_CHANNEL = "blood_requests";

// How often location is sent to the server.
const MIN_INTERVAL_MS = 10 * 60 * 1000; // at most one update per 10 min...
const MOVED_INTERVAL_MS = 2 * 60 * 1000; // ...or per 2 min after a big move
const MOVED_METRES = 1000;
// A donor who hasn't moved produces no location events, so we re-send the
// last known position now and then to show the app is still alive.
const HEARTBEAT_MS = 15 * 60 * 1000;
// The watcher also moves in 200 m steps; the server only needs rough position.
const DISTANCE_FILTER_M = 200;

type Fix = { latitude: number; longitude: number; accuracy?: number };

let watcherId: string | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let lastFix: Fix | null = null;
let lastSent: { at: number; fix: Fix } | null = null;
let listenersAttached = false;
let starting = false;

const metresBetween = (a: Fix, b: Fix) => {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

async function sendLocation(fix: Fix, force = false) {
  const now = Date.now();
  if (!force && lastSent) {
    const elapsed = now - lastSent.at;
    const moved = metresBetween(lastSent.fix, fix);
    const due =
      elapsed >= MIN_INTERVAL_MS ||
      (moved >= MOVED_METRES && elapsed >= MOVED_INTERVAL_MS);
    if (!due) return;
  }
  const res = await nativeRequest("/emergency/location", {
    method: "PUT",
    body: JSON.stringify({
      latitude: fix.latitude,
      longitude: fix.longitude,
      ...(fix.accuracy != null && { accuracy: Math.round(fix.accuracy) }),
    }),
  });
  if (res.ok) lastSent = { at: now, fix };
}

// ---------------------------------------------------------------------------
// Location
// ---------------------------------------------------------------------------

type TrackingResult = { ok: true } | { ok: false; reason: "permission" | "error" };

/**
 * Starts the foreground-service location watcher. Resolves on the first
 * location or error, or after 20 s (a GPS fix can be slow indoors).
 */
function startTracking(askForPermission: boolean): Promise<TrackingResult> {
  if (watcherId || starting) return Promise.resolve({ ok: true });
  starting = true;

  return new Promise<TrackingResult>((resolve) => {
    let settled = false;
    const settle = (r: TrackingResult) => {
      if (settled) return;
      settled = true;
      starting = false;
      resolve(r);
    };
    const timer = setTimeout(() => settle({ ok: true }), 20000);

    BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: "BloodFlow emergency alerts",
        backgroundMessage:
          "Sharing your location so nearby emergencies can reach you.",
        requestPermissions: askForPermission,
        stale: false,
        distanceFilter: DISTANCE_FILTER_M,
      },
      (location, error) => {
        if (error) {
          clearTimeout(timer);
          if (error.code === "NOT_AUTHORIZED") {
            void stopTracking();
            settle({ ok: false, reason: "permission" });
          } else {
            settle({ ok: false, reason: "error" });
          }
          return;
        }
        if (!location) return;
        lastFix = {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
        };
        void sendLocation(lastFix);
        clearTimeout(timer);
        settle({ ok: true });
      },
    )
      .then((id) => {
        watcherId = id;
        if (!heartbeat) {
          heartbeat = setInterval(() => {
            if (lastFix) void sendLocation(lastFix, true);
          }, HEARTBEAT_MS);
        }
      })
      .catch(() => {
        clearTimeout(timer);
        settle({ ok: false, reason: "error" });
      });
  });
}

async function stopTracking() {
  if (heartbeat) {
    clearInterval(heartbeat);
    heartbeat = null;
  }
  const id = watcherId;
  watcherId = null;
  lastFix = null;
  lastSent = null;
  if (id) {
    try {
      await BackgroundGeolocation.removeWatcher({ id });
    } catch {
      /* already gone */
    }
  }
}

// ---------------------------------------------------------------------------
// Push
// ---------------------------------------------------------------------------

const openAlert = (link?: string) => {
  if (link && link.startsWith("/")) window.location.assign(link);
};

async function attachPushListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  await PushNotifications.addListener("registration", async ({ value }) => {
    localStorage.setItem(TOKEN_KEY, value);
    await nativeRequest("/emergency/device-token", {
      method: "POST",
      body: JSON.stringify({ token: value, platform: "android" }),
    });
  });

  await PushNotifications.addListener("registrationError", (err) => {
    console.error("Push registration failed", err);
  });

  // App is open: Android does not show a notification, so show our own.
  await PushNotifications.addListener("pushNotificationReceived", async (n) => {
    const type = n.data?.type;
    if (type !== "EMERGENCY" && type !== "BLOOD_REQUEST") return;
    const result = await Swal.fire({
      icon: type === "EMERGENCY" ? "warning" : "info",
      title: n.title ?? "Blood request",
      text: n.body,
      showCancelButton: true,
      confirmButtonText: "Respond",
      cancelButtonText: "Later",
      confirmButtonColor: "#dc2626",
    });
    if (result.isConfirmed) openAlert(n.data?.link);
  });

  // User tapped the notification (app in background or closed).
  await PushNotifications.addListener(
    "pushNotificationActionPerformed",
    (action) => openAlert(action.notification.data?.link),
  );
}

async function registerForPush(askForPermission: boolean): Promise<boolean> {
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === "prompt" && askForPermission) {
    perm = await PushNotifications.requestPermissions();
  }
  if (perm.receive !== "granted") return false;

  await attachPushListeners();
  await PushNotifications.createChannel({
    id: EMERGENCY_CHANNEL,
    name: "Emergency blood requests",
    description: "Urgent requests from hospitals near you",
    importance: 5, // max: heads-up and sound
    visibility: 1,
    vibration: true,
  });
  await PushNotifications.createChannel({
    id: REQUESTS_CHANNEL,
    name: "Blood requests in your district",
    description: "New requests in the district you registered with",
    importance: 4, // high: sound, no heads-up takeover
    visibility: 1,
  });
  await PushNotifications.register();
  return true;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export type EnableResult =
  | { ok: true }
  | { ok: false; reason: "not-native" | "notifications" | "location" | "server" };

export async function enableEmergencyAlerts(): Promise<EnableResult> {
  if (!isNativeApp()) return { ok: false, reason: "not-native" };

  // Both permissions are needed: without notifications nothing reaches the
  // donor, and without location nobody can be matched.
  if (!(await registerForPush(true))) {
    return { ok: false, reason: "notifications" };
  }

  const saved = await nativeRequest("/emergency/preferences", {
    method: "PUT",
    body: JSON.stringify({ enabled: true }),
  });
  if (!saved.ok) return { ok: false, reason: "server" };

  const tracking = await startTracking(true);
  if (!tracking.ok) {
    await disableEmergencyAlerts();
    return {
      ok: false,
      reason: tracking.reason === "permission" ? "location" : "server",
    };
  }
  return { ok: true };
}

// Stops the location watcher on this device (the server-side switch is
// changed separately).
export async function stopLocationSharing() {
  await stopTracking();
}

// Turns off live-location alerts only. The device stays registered so the
// donor still hears about requests in their registered district.
export async function disableEmergencyAlerts() {
  await stopTracking();
  await nativeRequest("/emergency/preferences", {
    method: "PUT",
    body: JSON.stringify({ enabled: false }),
  });
}

async function unregisterDevice() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    await nativeRequest("/emergency/device-token/unregister", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    localStorage.removeItem(TOKEN_KEY);
  }
}

/**
 * Called on sign-out, BEFORE the session ends: stop sharing location and
 * detach this device so the next person to sign in here is not sent the
 * previous user's alerts. Never throws.
 */
export async function teardownEmergencyAlerts() {
  if (!isNativeApp()) return;
  try {
    await stopTracking();
    await unregisterDevice();
  } catch {
    /* sign-out must never be blocked by this */
  }
}

const REASONS: Record<string, string> = {
  notifications:
    "Notifications are blocked. Allow them in your phone's app settings to get alerts.",
  location:
    "Location access wasn't allowed. You can turn it on later from your profile.",
  server: "Couldn't turn it on. You can try again from your profile.",
};

/**
 * One-time, explain-first prompt for donors, shown the first time they are
 * signed in to the app. Asking in plain words first (instead of a bare system
 * dialog) makes it clear why, and "Not now" is respected: it is not asked again.
 */
async function offerLocationSharing(userId: string) {
  const key = `${LOCATION_PROMPT_KEY}_${userId}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");

  const answer = await Swal.fire({
    icon: "question",
    title: "Help patients near you",
    html:
      "Share your <b>live location</b> so hospitals close to you can reach you in an emergency.<br/><br/>" +
      "Your exact location is never shown to anyone, and you can turn this off any time in your profile.",
    showCancelButton: true,
    confirmButtonText: "Allow",
    cancelButtonText: "Not now",
    confirmButtonColor: "#dc2626",
    allowOutsideClick: false,
  });
  if (!answer.isConfirmed) return;

  const result = await enableEmergencyAlerts();
  if (!result.ok) {
    await Swal.fire({
      icon: "info",
      text: REASONS[result.reason] ?? REASONS.server,
      confirmButtonColor: "#dc2626",
    });
  }
}

/**
 * Called whenever the app opens or comes back to the foreground, and right
 * after sign-in, for any signed-in user:
 *  - registers this device for push, so district notices reach the donor;
 *    the notification permission is asked for once, the first time;
 *  - if live-location alerts are on, restarts location sharing (the service
 *    can only be started while the app is visible);
 *  - donors who have never been asked get the one-time location prompt.
 */
export async function bootstrapEmergencyAlerts() {
  if (!isNativeApp()) return;

  const pref = await nativeRequest<{
    userId: string;
    role: string;
    enabled: boolean;
    notificationsEnabled: boolean;
  }>("/emergency/preferences");
  // Not signed in (401) or a network problem: nothing to do.
  if (!pref.ok) return;

  try {
    const firstTime = !localStorage.getItem(ASKED_KEY);
    if (firstTime) localStorage.setItem(ASKED_KEY, "1");
    await registerForPush(firstTime);
  } catch (err) {
    console.error("Push setup failed", err);
  }

  if (pref.data.enabled) {
    await startTracking(false);
  } else if (pref.data.role === "USER" && pref.data.notificationsEnabled) {
    await offerLocationSharing(pref.data.userId);
  }
}
