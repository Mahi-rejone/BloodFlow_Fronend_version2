"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, Steps, Tag, message } from "antd";
import { AlertOutlined } from "@ant-design/icons";
import { apiErrorMessage } from "@/lib/apiError";
import {
  useEscalateEmergencyMutation,
  useGetEmergencyStatusQuery,
  useStartEmergencyMutation,
} from "@/redux/feature/emergency/emergencyApi";

const RING_LABELS = ["5 km", "10 km", "25 km"];

const countdown = (target: number, now: number) => {
  const s = Math.max(0, Math.ceil((target - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default function EmergencyStatusCard({
  requestId,
}: {
  requestId: string;
}) {
  // Polling also lets the server widen the search when it is due.
  const { data, isLoading } = useGetEmergencyStatusQuery(requestId, {
    pollingInterval: 30000,
  });
  const [escalate, { isLoading: escalating }] = useEscalateEmergencyMutation();
  const [startEmergency, { isLoading: starting }] = useStartEmergencyMutation();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const status = data?.data;
  if (isLoading || !status) return null;

  const onStart = async () => {
    try {
      const res = await startEmergency(requestId).unwrap();
      message.success(res?.message || "Emergency alert sent");
    } catch (err) {
      message.error(apiErrorMessage(err, "Couldn't start the emergency alert."));
    }
  };

  // An ordinary request: show who was notified, and the emergency button
  // when blood is needed within 24 hours.
  if (!status.isEmergency) {
    if (status.requestStatus !== "PENDING") return null;
    return (
      <Card className="rounded-2xl mb-5" title="Donor notifications">
        <p className="text-sm">
          {status.districtNotified > 0
            ? `${status.districtNotified} donor(s) registered in your district with this blood group were notified.`
            : "No eligible donors registered in your district were found for this blood group yet."}
        </p>

        {status.canStartEmergency && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-app-text-light">
              Need blood urgently? Alert donors near the hospital right now
              using their live location. We start within 5 km, then widen to 10
              km and 25 km.
            </p>
            <Button type="primary" danger loading={starting} onClick={onStart}>
              Send emergency alert
            </Button>
          </div>
        )}
        {status.startBlockedReason === "NOT_WITHIN_24H" && (
          <p className="mt-3 text-xs text-app-text-light">
            Live-location emergency alerts are available when blood is needed
            within 24 hours.
          </p>
        )}
        {status.startBlockedReason === "NO_LOCATION" && (
          <p className="mt-3 text-xs text-app-text-light">
            This request has no hospital pin on the map, so live-location
            alerts aren&apos;t available.
          </p>
        )}
      </Card>
    );
  }

  const manualAt = status.nextManualAt
    ? new Date(status.nextManualAt).getTime()
    : null;
  const autoAt = status.nextAutoAt ? new Date(status.nextAutoAt).getTime() : null;
  const active = status.requestStatus === "PENDING";
  const canSend =
    active &&
    status.nextRadiusKm !== null &&
    (status.ring === 0 || (manualAt !== null && manualAt <= now));

  const onEscalate = async () => {
    try {
      const res = await escalate(requestId).unwrap();
      message.success(res?.message || "Alerts sent");
    } catch (err) {
      message.error(apiErrorMessage(err, "Couldn't send alerts."));
    }
  };

  return (
    <Card
      className="rounded-2xl mb-5 border-red-200"
      title={
        <span className="flex items-center gap-2 text-red-600">
          <AlertOutlined /> Emergency alerts
        </span>
      }
    >
      <Steps
        size="small"
        current={Math.max(0, status.ring - 1)}
        status={status.ring === 0 ? "wait" : "process"}
        items={RING_LABELS.map((label, i) => ({
          title: label,
          content:
            status.ring > i + 1 ? "Sent" : status.ring === i + 1 ? "Active" : "",
        }))}
      />

      <div className="mt-5 flex flex-wrap gap-2">
        <Tag>Alerted: {status.counts.alerted}</Tag>
        <Tag>In your district: {status.districtNotified}</Tag>
        <Tag color="gold">Waiting: {status.counts.waiting}</Tag>
        <Tag color="green">Accepted: {status.counts.accepted}</Tag>
        <Tag color="default">Declined: {status.counts.declined}</Tag>
      </div>

      {status.ring > 0 && status.counts.alerted === 0 && (
        <p className="mt-3 text-sm text-app-text-light">
          No eligible donors were found within {status.radiusKm} km yet.
        </p>
      )}

      {active && status.nextRadiusKm !== null && (
        <div className="mt-5 space-y-2">
          <Button
            type="primary"
            danger
            disabled={!canSend}
            loading={escalating}
            onClick={onEscalate}
          >
            Alert donors within {status.nextRadiusKm} km
          </Button>
          {status.ring > 0 && manualAt !== null && manualAt > now && (
            <p className="text-xs text-app-text-light">
              You can widen the search in {countdown(manualAt, now)}.
            </p>
          )}
          {status.counts.accepted === 0 && autoAt !== null && autoAt > now && (
            <p className="text-xs text-app-text-light">
              If nobody accepts, we widen it automatically in{" "}
              {countdown(autoAt, now)}.
            </p>
          )}
        </div>
      )}

      {status.exhausted && active && (
        <Alert
          className="mt-4"
          type="info"
          showIcon
          title="Every ring (up to 25 km) has been alerted."
        />
      )}
      {!active && (
        <Alert
          className="mt-4"
          type="success"
          showIcon
          title="This request is no longer waiting for donors."
        />
      )}
    </Card>
  );
}
