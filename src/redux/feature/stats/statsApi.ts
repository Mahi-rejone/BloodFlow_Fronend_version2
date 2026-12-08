import { baseApi } from "../../api/baseApi";

export type DashboardMonth = {
  month: string; // "2026-12"
  requests: number;
  donations: number;
  newDonors: number;
  alertsSent: number;
  alertsAccepted: number;
};

export type AdminDashboard = {
  totals: {
    donors: number;
    openRequests: number;
    fulfilledRequests: number;
    liveDonors: number;
  };
  // Percent change, this month against last month; null when last month had none.
  trends: {
    donors: number | null;
    requests: number | null;
    donations: number | null;
  };
  monthly: DashboardMonth[];
  bloodGroups: { group: string; donors: number; openRequests: number }[];
  alerts: {
    sent: number;
    accepted: number;
    acceptanceRate: number | null;
    byRing: { ring: number; sent: number; accepted: number }[];
  };
  generatedAt: string;
};

const statsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminDashboard: builder.query<{ data: AdminDashboard }, void>({
      query: () => "/stats/admin-dashboard",
      providesTags: ["Stats"],
    }),
  }),
});

export const { useGetAdminDashboardQuery } = statsApi;
