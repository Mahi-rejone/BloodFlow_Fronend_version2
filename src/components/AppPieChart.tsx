"use client";

import { Label, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "./ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { groupLabel } from "@/lib/dashboard";
import type { AdminDashboard } from "@/redux/feature/stats/statsApi";

const COLORS = [
  "#dc2626", "#f97316", "#eab308", "#16a34a",
  "#0ea5e9", "#6366f1", "#a855f7", "#64748b",
];

export default function AppPieChart({
  groups,
  loading,
}: {
  groups?: AdminDashboard["bloodGroups"];
  loading: boolean;
}) {
  const rows = (groups ?? []).map((g, i) => ({
    name: groupLabel(g.group),
    donors: g.donors,
    openRequests: g.openRequests,
    fill: COLORS[i % COLORS.length],
  }));
  const total = rows.reduce((sum, r) => sum + r.donors, 0);

  const config = Object.fromEntries(
    rows.map((r) => [r.name, { label: r.name, color: r.fill }]),
  ) satisfies ChartConfig;

  return (
    <div>
      <h1 className="text-lg font-medium mb-1">Donors by blood group</h1>
      <p className="mb-3 text-xs text-app-text-light">All registered donors</p>
      {loading ? (
        <Skeleton className="mx-auto h-56 w-56 rounded-full" />
      ) : total === 0 ? (
        <p className="py-16 text-center text-sm text-app-text-light">
          No donors registered yet.
        </p>
      ) : (
        <>
          <ChartContainer config={config} className="mx-auto aspect-square max-h-[230px]">
            <PieChart>
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
              <Pie data={rows} dataKey="donors" nameKey="name" innerRadius={55} strokeWidth={4}>
                <Label
                  content={({ viewBox }) =>
                    viewBox && "cx" in viewBox && "cy" in viewBox ? (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-3xl font-bold">
                          {total.toLocaleString()}
                        </tspan>
                        <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 24} className="fill-muted-foreground">
                          Donors
                        </tspan>
                      </text>
                    ) : null
                  }
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <ul className="mt-3 grid grid-cols-4 gap-x-2 gap-y-1 text-xs">
            {rows.map((r) => (
              <li key={r.name} className="flex items-center gap-1.5" title={`${r.openRequests} open request(s)`}>
                <span className="size-2 rounded-full" style={{ backgroundColor: r.fill }} />
                <span className="font-medium">{r.name}</span>
                <span className="text-app-text-light">{r.donors}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
