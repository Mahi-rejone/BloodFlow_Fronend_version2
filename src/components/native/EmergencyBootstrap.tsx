"use client";

import { useEffect } from "react";
import { bootstrapEmergencyAlerts } from "@/lib/native/emergencyAlerts";
import { isNativeApp } from "@/lib/native/platform";

// Mounted once in the root layout. Does nothing outside the Android app.
export default function EmergencyBootstrap() {
  useEffect(() => {
    if (!isNativeApp()) return;

    void bootstrapEmergencyAlerts();

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void bootstrapEmergencyAlerts();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return null;
}
