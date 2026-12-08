"use client";

import { useState, useSyncExternalStore } from "react";
import { Button, Switch, message } from "antd";
import { format, formatDistanceToNow } from "date-fns";
import {
  useGetEmergencyPreferenceQuery,
  useSetEmergencyPreferenceMutation,
} from "@/redux/feature/emergency/emergencyApi";
import {
  disableEmergencyAlerts,
  enableEmergencyAlerts,
  stopLocationSharing,
} from "@/lib/native/emergencyAlerts";
import { isNativeApp } from "@/lib/native/platform";
import { apiErrorMessage } from "@/lib/apiError";

const REASONS: Record<string, string> = {
  notifications:
    "Notifications are blocked. Allow them in your phone's app settings to get alerts.",
  location:
    "Location access is needed to find emergencies near you. Allow it in your phone's app settings.",
  server: "Couldn't turn it on. Check your connection and try again.",
};

function Row({
  title,
  text,
  control,
}: {
  title: string;
  text: React.ReactNode;
  control: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#1B1A17]">{title}</p>
        <p className="mt-0.5 text-xs text-[#5B554F]">{text}</p>
      </div>
      {control}
    </div>
  );
}

export default function EmergencyAlertsSettings() {
  const { data, refetch } = useGetEmergencyPreferenceQuery(undefined);
  const [save] = useSetEmergencyPreferenceMutation();
  const [busy, setBusy] = useState<string | null>(null);

  // false on the server and during hydration, then the real answer, so the
  // server and browser render the same HTML.
  const native = useSyncExternalStore(
    () => () => {},
    isNativeApp,
    () => false,
  );

  const pref = data?.data;
  const notifications = pref?.notificationsEnabled !== false;
  const sharing = Boolean(pref?.enabled);
  const pausedUntil: string | null = pref?.pausedUntil ?? null;
  const lastLocationAt: string | null = pref?.lastLocationAt ?? null;

  const run = async (key: string, task: () => Promise<void>) => {
    setBusy(key);
    try {
      await task();
    } catch (err) {
      message.error(apiErrorMessage(err, "Couldn't save that. Try again."));
    } finally {
      await refetch();
      setBusy(null);
    }
  };

  const toggleNotifications = (next: boolean) =>
    run("notifications", async () => {
      // Turning notifications off also turns location sharing off (the server
      // does the same), so stop the phone's location service here too.
      if (!next && native) await stopLocationSharing();
      await save({ notificationsEnabled: next }).unwrap();
    });

  const toggleSharing = (next: boolean) =>
    run("sharing", async () => {
      if (next) {
        const result = await enableEmergencyAlerts();
        if (!result.ok) message.error(REASONS[result.reason] ?? REASONS.server);
      } else {
        await disableEmergencyAlerts();
      }
    });

  const pause = (hours: 0 | 24 | 168) =>
    run("pause", async () => {
      await save({ pauseHours: hours }).unwrap();
    });

  return (
    <div className="mt-4 min-w-0 rounded-2xl border border-[#E4E0D8] bg-white p-5 sm:p-6">
      <h3 className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A6192E]">
        Alerts and location
      </h3>

      <div className="divide-y divide-[#E4E0D8]">
        <Row
          title="Blood request notifications"
          text="Hear about requests for your blood group in the district you registered with."
          control={
            <Switch
              checked={notifications}
              loading={busy === "notifications"}
              onChange={toggleNotifications}
              aria-label="Blood request notifications"
            />
          }
        />

        <Row
          title="Share live location"
          text={
            <>
              Get urgent alerts when a hospital near where you are now needs
              your blood group. Your exact location is never shown to anyone.
              {!native && " Available in the BloodFlow Android app."}
              {native && sharing && (
                <>
                  {" "}
                  {lastLocationAt
                    ? `Last updated ${formatDistanceToNow(new Date(lastLocationAt), { addSuffix: true })}.`
                    : "Waiting for your first location update…"}{" "}
                  A small notification stays visible while sharing is on.
                </>
              )}
            </>
          }
          control={
            <Switch
              checked={sharing}
              loading={busy === "sharing"}
              disabled={!native || !notifications}
              onChange={toggleSharing}
              aria-label="Share live location"
            />
          }
        />

        <Row
          title="Pause alerts"
          text={
            pausedUntil
              ? `Paused until ${format(new Date(pausedUntil), "d MMM, h:mm a")}. You won't get any requests until then.`
              : "Away or recently donated? Pause all request alerts for a while."
          }
          control={
            pausedUntil ? (
              <Button size="small" loading={busy === "pause"} onClick={() => pause(0)}>
                Resume
              </Button>
            ) : (
              <div className="flex shrink-0 gap-2">
                <Button size="small" loading={busy === "pause"} onClick={() => pause(24)}>
                  24 hours
                </Button>
                <Button size="small" loading={busy === "pause"} onClick={() => pause(168)}>
                  7 days
                </Button>
              </div>
            )
          }
        />
      </div>

      <p className="mt-4 text-xs text-[#5B554F]">
        To keep your phone quiet, ordinary requests are not pushed between 10
        pm and 7 am, and at most 3 a day. Urgent emergency alerts always come
        through.
      </p>
    </div>
  );
}
