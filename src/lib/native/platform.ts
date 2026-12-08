import { Capacitor } from "@capacitor/core";

// True only inside the Android app (the Capacitor WebView), never in a browser.
export const isNativeApp = () =>
  typeof window !== "undefined" && Capacitor.isNativePlatform();
