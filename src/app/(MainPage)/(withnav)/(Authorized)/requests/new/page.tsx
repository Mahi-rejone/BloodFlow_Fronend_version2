"use client";

import { DropletsIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import dynamic from "next/dynamic";
import {
  Input,
  Button,
  Select,
  DatePicker,
  InputNumber,
  Form,
  Checkbox,
  message,
} from "antd";
import { HomeOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import { useCreateBloodRequestMutation } from "@/redux/feature/blood/bloodRequestApi";
import { useAppSelector } from "@/redux/hooks";
import { selectCurrentUser } from "@/redux/feature/authSlice";
import type { Place } from "@/lib/geocoding";
import DistrictSelect from "@/components/DistrictSelect";
import { divisionOf, matchDistrict } from "@/const/bdDistricts";

// Leaflet touches `window`, so the map must only load in the browser.
const HospitalPicker = dynamic(() => import("@/components/map/HospitalPicker"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-lg bg-gray-100" />,
});

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const toBloodGroupEnum = (value: string) =>
  value.replace("+", "_POS").replace("-", "_NEG");

export default function RequestBlood() {
  const [createBloodRequest, { isLoading }] = useCreateBloodRequestMutation();
  const router = useRouter();
  const user = useAppSelector(selectCurrentUser);
  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState("");
  // The emergency option only exists when blood is needed within 24 hours.
  const [canEmergency, setCanEmergency] = useState(false);

  const onValuesChange = (changed: Record<string, unknown>) => {
    if (!("neededAt" in changed)) return;
    const at = changed.neededAt as { valueOf: () => number } | null | undefined;
    const within = Boolean(at) && at!.valueOf() - Date.now() <= 24 * 60 * 60 * 1000;
    setCanEmergency(within);
    if (!within) form.setFieldValue("isEmergency", false);
  };

  // Fills the hospital/area fields from a search result or a dropped pin.
  const fillFromPlace = (place: Partial<Place>) => {
    const next: Record<string, string> = {};
    if (place.name) next.hospital = place.name;
    if (place.town) next.town = place.town;
    if (place.address) next.address = place.address;
    // The search result's district is mapped onto the fixed list (so
    // "Chittagong" becomes "Chattogram"); if it isn't recognised, the
    // requester picks it, because donors are matched on it.
    const district =
      matchDistrict(place.district) ?? matchDistrict(place.town);
    if (district) {
      next.district = district;
      next.state = divisionOf(district) ?? "";
    }
    form.setFieldsValue(next);
  };

  const onFinish = async (values: any) => {
    setErrorMsg("");

    const payload = {
      bloodGroup: toBloodGroupEnum(values.bloodGroup),
      unitsNeeded: values.unitsNeeded,
      hospital: values.hospital,
      state: values.state,
      district: values.district,
      town: values.town,
      address: values.address,
      neededAt: values.neededAt?.toISOString(),
      latitude: values.location.latitude,
      longitude: values.location.longitude,
      isEmergency: Boolean(values.isEmergency) && canEmergency,
    };

    try {
      const result = await createBloodRequest(payload).unwrap();
      const created = result?.data;

      const districtCount = created?.district?.notified ?? 0;
      const districtName = created?.district?.district ?? payload.district;

      if (payload.isEmergency) {
        const sent = created?.emergency;
        if (created?.emergencyError) {
          message.warning(created.emergencyError);
        } else if (sent?.notified > 0) {
          message.success(
            `Alerted ${sent.notified} donor(s) within ${sent.radiusKm} km.`,
          );
        } else {
          message.info(
            "Request saved. No eligible donors are nearby yet, you can widen the search from the request page.",
          );
        }
        if (districtCount > 0) {
          message.info(
            `${districtCount} more donor(s) registered in ${districtName} were notified.`,
          );
        }
        // The request page shows who responded and lets you widen the search.
        if (created?.id && user?.role) {
          router.push(`/${user.role.toLowerCase()}/profile/requests/${created.id}`);
          return;
        }
      } else {
        message.success(
          districtCount > 0
            ? `Request created. ${districtCount} donor(s) registered in ${districtName} were notified.`
            : "Request created.",
        );
      }
      router.push("/requests");
    } catch (err: any) {
      setErrorMsg(err?.data?.errorMessage || "Failed to submit request");
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Side */}
      <div className="hidden lg:flex lg:w-1/2 bg-app-dark relative items-center justify-center overflow-hidden">
        <Image
          className="absolute inset-0 object-cover w-full h-full opacity-10"
          src="/assets/login_bg.png"
          alt="BloodFlow Request"
          fill
          priority
          sizes="50vw"
        />
        <div className="relative z-10 text-center px-12">
          <h2 className="text-4xl font-bold text-white mb-5">
            Every Request Matters
          </h2>
          <p className="text-white/70 text-lg max-w-md mx-auto leading-relaxed">
            Tell us what's needed and we'll connect you with nearby donors as
            fast as possible.
          </p>
        </div>
      </div>

      {/* Right Side */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-app-bg">
        <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-lg border border-app-border">
          <div className="text-center mb-8">
            <Link href="/" className="inline-flex items-center gap-2 mb-6">
              <DropletsIcon className="text-app-primary" size={34} />
              <span className="text-3xl font-bold text-app-primary">
                BloodFlow
              </span>
            </Link>
            <h1 className="text-3xl font-bold text-app-text mb-2">
              Request Blood
            </h1>
            <p className="text-app-text-light">
              Fill in the details and we'll notify matching donors nearby.
            </p>
          </div>

          {errorMsg && (
            <p className="text-red-500 text-sm text-center mb-4">{errorMsg}</p>
          )}

          <Form
            form={form}
            name="request_blood"
            layout="vertical"
            onFinish={onFinish}
            onValuesChange={onValuesChange}
          >
            <div className="grid grid-cols-2 gap-4">
              <Form.Item
                name="bloodGroup"
                rules={[{ required: true, message: "Required" }]}
              >
                <Select
                  placeholder="Blood group"
                  options={BLOOD_GROUPS.map((g) => ({ value: g, label: g }))}
                />
              </Form.Item>

              <Form.Item
                name="unitsNeeded"
                rules={[{ required: true, message: "Required" }]}
              >
                <InputNumber
                  min={1}
                  style={{ width: "100%" }}
                  placeholder="Units needed"
                />
              </Form.Item>
            </div>

            <Form.Item
              name="location"
              rules={[
                {
                  required: true,
                  message: "Mark the hospital on the map",
                },
              ]}
            >
              <HospitalPicker onPlace={fillFromPlace} />
            </Form.Item>

            <Form.Item
              name="hospital"
              rules={[
                { required: true, message: "Please input the hospital name!" },
              ]}
            >
              <Input prefix={<HomeOutlined />} placeholder="Hospital Name" />
            </Form.Item>

            <Form.Item
              name="neededAt"
              rules={[
                {
                  required: true,
                  message: "Please select when blood is needed by!",
                },
              ]}
            >
              <DatePicker
                showTime={{ format: "HH" }}
                format="YYYY-MM-DD HH:00"
                style={{ width: "100%" }}
                placeholder="Needed by"
              />
            </Form.Item>

            <Form.Item
              name="district"
              rules={[{ required: true, message: "Please select the district!" }]}
            >
              <DistrictSelect
                placeholder="District of the hospital"
                onChange={(d) => form.setFieldValue("state", divisionOf(d))}
              />
            </Form.Item>

            <div className="grid grid-cols-2 gap-4">
              <Form.Item
                name="state"
                rules={[{ required: true, message: "Choose a district first" }]}
              >
                <Input disabled placeholder="Division" />
              </Form.Item>

              <Form.Item
                name="town"
                rules={[{ required: true, message: "Required" }]}
              >
                <Input placeholder="Town / area" />
              </Form.Item>
            </div>

            <Form.Item
              name="address"
              rules={[
                { required: true, message: "Please input the full address!" },
              ]}
            >
              <Input.TextArea
                rows={2}
                placeholder="Full hospital/ward address"
              />
            </Form.Item>

            <p className="mb-3 text-xs text-app-text-light">
              Donors registered in this district with your blood group are
              notified automatically.
            </p>

            {canEmergency ? (
              <>
                <Form.Item
                  name="isEmergency"
                  valuePropName="checked"
                  className="!mb-2"
                >
                  <Checkbox>
                    <span className="font-medium text-red-600">Emergency</span>:
                    also alert donors near the hospital now
                  </Checkbox>
                </Form.Item>
                <p className="mb-5 text-xs text-app-text-light">
                  Uses donors&apos; live location: within 5 km first, then 10
                  km and 25 km if nobody accepts.
                </p>
              </>
            ) : (
              <p className="mb-5 text-xs text-app-text-light">
                The emergency alert (live location) is available when blood is
                needed within 24 hours.
              </p>
            )}

            <Form.Item>
              <Button
                block
                type="primary"
                htmlType="submit"
                loading={isLoading}
                style={{ backgroundColor: "#dc2626" }}
              >
                Submit Request
              </Button>
            </Form.Item>
          </Form>
        </div>
      </div>
    </div>
  );
}
