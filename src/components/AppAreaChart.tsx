"use client";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { monthLabel } from "@/lib/dashboard";
import type { AdminDashboard } from "@/redux/feature/stats/statsApi";

const chartConfig = {
  alertsSent: { label: "Alerts sent", color: "var(--chart-2)" },
  alertsAccepted: { label: "Accepted", color: "var(--chart-1)" },
} satisfies ChartConfig;

export default function AppAreaChart({
  data,
  alerts,
  loading,
}: {
  data?: AdminDashboard["monthly"];
  alerts?: AdminDashboard["alerts"];
  loading: boolean;
}) {
  const rows = (data ?? []).map((m) => ({ ...m, label: monthLabel(m.month) }));
  const empty = rows.every((r) => r.alertsSent === 0);

  return (
    <div>
      <h1 className="text-lg font-medium mb-1">Donor alerts</h1>
      <p className="mb-5 text-xs text-app-text-light">
        Alerts sent and accepted, last 6 months
        {alerts && alerts.sent > 0 && (
          <>
            {" "}· last 30 days: {alerts.sent} sent
            {alerts.acceptanceRate !== null && `, ${alerts.acceptanceRate}% accepted`}
          </>
        )}
      </p>
      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : empty ? (
        <p className="py-14 text-center text-sm text-app-text-light">
          No alerts have been sent yet.
        </p>
      ) : (
        <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
          <AreaChart accessibilityLayer data={rows}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} tickMargin={10} axisLine={false} />
            <YAxis tickLine={false} tickMargin={10} axisLine={false} allowDecimals={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <defs>
              <linearGradient id="fillSent" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-alertsSent)" stopOpacity={0.8} />
                <stop offset="95%" stopColor="var(--color-alertsSent)" stopOpacity={0.1} />
              </linearGradient>
              <linearGradient id="fillAccepted" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-alertsAccepted)" stopOpacity={0.8} />
                <stop offset="95%" stopColor="var(--color-alertsAccepted)" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <Area dataKey="alertsSent" type="natural" fill="url(#fillSent)" stroke="var(--color-alertsSent)" />
            <Area dataKey="alertsAccepted" type="natural" fill="url(#fillAccepted)" stroke="var(--color-alertsAccepted)" />
          </AreaChart>
        </ChartContainer>
      )}
    </div>
  );
}
