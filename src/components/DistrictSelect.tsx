"use client";

import { Select } from "antd";
import { DISTRICT_OPTIONS } from "@/const/bdDistricts";

// Injected by antd's Form.Item: value / onChange.
export default function DistrictSelect({
  value,
  onChange,
  size,
  placeholder = "Select district",
}: {
  value?: string;
  onChange?: (district: string) => void;
  size?: "small" | "middle" | "large";
  placeholder?: string;
}) {
  return (
    <Select
      showSearch
      allowClear={false}
      size={size}
      placeholder={placeholder}
      value={value || undefined}
      onChange={onChange}
      options={DISTRICT_OPTIONS}
      optionFilterProp="label"
    />
  );
}
