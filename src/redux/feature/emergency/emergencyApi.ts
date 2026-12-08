import { baseApi } from "../../api/baseApi";

const emergencyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Donor: is emergency alerting on, and when was the last location stored?
    getEmergencyPreference: builder.query({
      query: () => "/emergency/preferences",
      providesTags: ["Emergency"],
    }),

    setEmergencyPreference: builder.mutation({
      query: (body: {
        enabled?: boolean;
        notificationsEnabled?: boolean;
        pauseHours?: 0 | 24 | 168;
      }) => ({ url: "/emergency/preferences", method: "PUT", body }),
      invalidatesTags: ["Emergency"],
    }),

    // Requester: which ring is active, who responded, can I widen now?
    getEmergencyStatus: builder.query({
      query: (requestId: string) => `/emergency/requests/${requestId}/status`,
      providesTags: ["Emergency"],
    }),
    startEmergency: builder.mutation({
      query: (requestId: string) => ({
        url: `/emergency/requests/${requestId}/start`,
        method: "POST",
      }),
      invalidatesTags: ["Emergency", "BloodRequest"],
    }),
    escalateEmergency: builder.mutation({
      query: (requestId: string) => ({
        url: `/emergency/requests/${requestId}/escalate`,
        method: "POST",
      }),
      invalidatesTags: ["Emergency"],
    }),

    // Donor: the alert they received, and their answer
    getMyEmergencyAlert: builder.query({
      query: (requestId: string) => `/emergency/requests/${requestId}/my-alert`,
      providesTags: ["Emergency"],
    }),
    respondToEmergency: builder.mutation({
      query: ({
        requestId,
        decision,
        units,
      }: {
        requestId: string;
        decision: "ACCEPT" | "DECLINE";
        units?: number;
      }) => ({
        url: `/emergency/requests/${requestId}/respond`,
        method: "POST",
        body: { decision, units },
      }),
      invalidatesTags: ["Emergency", "BloodRequest", "BloodDonationHistory"],
    }),
  }),
});

export const {
  useGetEmergencyPreferenceQuery,
  useSetEmergencyPreferenceMutation,
  useGetEmergencyStatusQuery,
  useStartEmergencyMutation,
  useEscalateEmergencyMutation,
  useGetMyEmergencyAlertQuery,
  useRespondToEmergencyMutation,
} = emergencyApi;
