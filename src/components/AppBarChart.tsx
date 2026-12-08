"use client";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { monthLabel } from "@/lib/dashboard";
import type { DashboardMonth } from "@/redux/feature/stats/statsApi";

const chartConfig = {
  requests: { label: "Requests created", color: "var(--chart-1)" },
  donations: { label: "Donations confirmed", color: "var(--chart-4)" },
} satisfies ChartConfig;

export default function AppBarChart({
  data,
  loading,
}: {
  data?: DashboardMonth[];
  loading: boolean;
}) {
  const rows = (data ?? []).map((m) => ({ ...m, label: monthLabel(m.month) }));
  const empty = rows.every((r) => r.requests === 0 && r.donations === 0);

  return (
    <div>
      <h1 className="text-lg font-medium mb-1">Requests and donations</h1>
      <p className="mb-5 text-xs text-app-text-light">Last 6 months</p>
      {loading ? (
        <Skeleton className="h-52 w-full" />
      ) : empty ? (
        <p className="py-16 text-center text-sm text-app-text-light">
          No requests or donations in the last 6 months.
        </p>
      ) : (
        <ChartContainer config={chartConfig} className="min-h-50 w-full">
          <BarChart accessibilityLayer data={rows}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} tickMargin={10} axisLine={false} />
            <YAxis tickLine={false} tickMargin={10} axisLine={false} allowDecimals={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="requests" fill="var(--color-requests)" radius={4} />
            <Bar dataKey="donations" fill="var(--color-donations)" radius={4} />
          </BarChart>
        </ChartContainer>
      )}
    </div>
  );
}
