"use client";

import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, InputNumber, Spin, Tag, message } from "antd";
import { HospitalIcon, MapPinIcon, ClockIcon, NavigationIcon } from "lucide-react";
import {
  useGetMyEmergencyAlertQuery,
  useRespondToEmergencyMutation,
} from "@/redux/feature/emergency/emergencyApi";
import { useGetMeQuery } from "@/redux/feature/user/userApi";
import { apiErrorMessage } from "@/lib/apiError";

const LocationMap = dynamic(() => import("@/components/map/LocationMap"), {
  ssr: false,
});

const label = (v?: string) =>
  v ? v.replace("_POS", "+").replace("_NEG", "-") : "-";

export default function EmergencyAlertPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, isLoading, error } = useGetMyEmergencyAlertQuery(id, {
    skip: !id,
  });
  const { data: me } = useGetMeQuery(undefined);
  const [respond, { isLoading: responding }] = useRespondToEmergencyMutation();
  const [units, setUnits] = useState(1);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  const alert = data?.data;
  if (error || !alert) {
    return (
      <div className="max-w-xl mx-auto mt-10 px-4">
        <Alert
          type="warning"
          showIcon
          title="This alert isn't available."
          description="It may have been sent to someone else, or the request was removed."
        />
      </div>
    );
  }

  const request = alert.request;
  const role = String(me?.data?.role ?? "user").toLowerCase();
  const stillOpen = request.status === "PENDING";
  const canAnswer = alert.status === "SENT" && stillOpen;
  const hasPin = request.latitude != null && request.longitude != null;

  const answer = async (decision: "ACCEPT" | "DECLINE") => {
    try {
      await respond({
        requestId: id,
        decision,
        units: decision === "ACCEPT" ? units : undefined,
      }).unwrap();
      if (decision === "ACCEPT") {
        message.success("Thank you! The requester has been told you're coming.");
        router.push(`/${role}/profile/pending`);
      } else {
        message.info("Alert declined.");
      }
    } catch (err) {
      message.error(apiErrorMessage(err, "Couldn't send your answer."));
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <Card className="rounded-2xl border-red-200">
        <div className="flex items-center gap-4">
          <div className="size-16 shrink-0 rounded-full bg-red-50 flex items-center justify-center text-2xl font-bold text-red-600">
            {label(request.bloodGroup)}
          </div>
          <div>
            <h1 className="text-xl font-bold text-red-600">
              {alert.urgent ? "Urgent blood request" : "Blood request"}
            </h1>
            <p className="text-sm text-app-text-light">
              {request.unitsNeeded} unit{request.unitsNeeded > 1 ? "s" : ""} needed ·{" "}
              {alert.distanceKm != null
                ? `${alert.distanceKm.toFixed(1)} km from you`
                : `in ${request.district}`}
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-3 text-sm">
          <p className="flex gap-2 items-start">
            <HospitalIcon size={18} className="mt-0.5 shrink-0" />
            {request.hospital}
          </p>
          <p className="flex gap-2 items-start">
            <MapPinIcon size={18} className="mt-0.5 shrink-0" />
            {request.address}, {request.town}, {request.district}
          </p>
          <p className="flex gap-2 items-start">
            <ClockIcon size={18} className="mt-0.5 shrink-0" />
            Needed by {new Date(request.neededAt).toLocaleString()}
          </p>
        </div>

        {hasPin && (
          <div className="mt-5 space-y-2">
            <LocationMap
              height={200}
              value={{ latitude: request.latitude, longitude: request.longitude }}
            />
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${request.latitude},${request.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm text-app-primary"
            >
              <NavigationIcon size={14} /> Get directions
            </a>
          </div>
        )}

        <div className="mt-6 border-t pt-5">
          {alert.status === "ACCEPTED" && (
            <Alert
              type="success"
              showIcon
              title="You accepted this request."
              description="Open your pending contributions to see the verification code details."
              action={
                <Button size="small" onClick={() => router.push(`/${role}/profile/pending`)}>
                  Open
                </Button>
              }
            />
          )}
          {alert.status === "EXPIRED" && (
            <Alert
              type="info"
              showIcon
              title="This request no longer needs donors."
              description="It has been fully pledged or fulfilled. Thank you for being ready to help!"
            />
          )}
          {alert.status === "DECLINED" && (
            <Alert type="info" showIcon title="You declined this alert." />
          )}
          {alert.status === "SENT" && !stillOpen && (
            <Alert
              type="info"
              showIcon
              title="This request is no longer waiting for donors."
            />
          )}

          {canAnswer && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-sm">Units you can give</span>
                <InputNumber
                  min={1}
                  max={request.unitsNeeded}
                  value={units}
                  onChange={(v) => setUnits(v ?? 1)}
                />
                <Tag color="gold">Needed: {request.unitsNeeded}</Tag>
              </div>
              <div className="flex gap-3">
                <Button
                  type="primary"
                  size="large"
                  loading={responding}
                  onClick={() => answer("ACCEPT")}
                  style={{ backgroundColor: "#dc2626" }}
                  className="flex-1"
                >
                  I can donate
                </Button>
                <Button
                  size="large"
                  disabled={responding}
                  onClick={() => answer("DECLINE")}
                  className="flex-1"
                >
                  Can&apos;t make it
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
