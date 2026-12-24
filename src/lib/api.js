import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// ---------------------------------------------------------------------------
// The one place the browser talks to the API (through this site's /api rewrite).
// Every call returns the API's { data, meta } body, or throws an ApiError whose
// message is ready to show to people.
// ---------------------------------------------------------------------------
class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message ?? "We couldn't reach the server. Please check your connection and try again.");
    this.name = "ApiError";
    this.status = status;
    this.code = body?.error?.code ?? "NETWORK_ERROR";
    this.fields = body?.error?.fields ?? {};
  }
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const isJson = body !== undefined && !(body instanceof FormData);
  let response;

  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      signal,
      headers: isJson ? { "Content-Type": "application/json" } : undefined,
      body: isJson ? JSON.stringify(body) : body,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0, null);
  }

  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    // The session ended while using the app: go to sign-in, then come back here.
    // A full page load (not a client navigation) also clears what the last session left in memory.
    if (response.status === 401 && !path.startsWith("/auth/")) {
      const here = window.location.pathname + window.location.search;
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is the point
      window.location.assign(`/login?next=${encodeURIComponent(here)}`);
    }
    throw new ApiError(response.status, payload);
  }
  return payload;
}

const PATHS = { doctor: "/doctors", pharmacy: "/pharmacies", demo: "/demos" };
const pathFor = (type) => PATHS[type];

// "?status=setup&page=2" from { status: "setup", page: 2, search: "" }: empty values are left out.
function queryString(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== "" && value !== null && value !== undefined) query.set(key, value);
  }
  return query.toString();
}

// ---------------------------------------------------------------------------
// Doctors and pharmacies (the onboarding forms), and demos (before an onboarding): `type` is one of PATHS
// ---------------------------------------------------------------------------

// One page of the list → { data: records, meta: { counts, page, limit, total, pages } }.
// For demos, `counts` has the late / today / future / done / onboarded / lost numbers.
// `params` are the API's filters: search, status (demos: when, mode), assignee, createdBy, from, to, sort, page, limit.
// While a new page or filter loads, the previous answer stays on screen (no flash of empty list).
// `enabled` is false while the list is still measuring how many rows fit (see usePageSize).
export function useRecords(type, params = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["records", type, params],
    queryFn: () => api(`${pathFor(type)}?${queryString(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRecord(type, id) {
  return useQuery({
    queryKey: ["record", type, id],
    queryFn: async () => (await api(`${pathFor(type)}/${id}`)).data,
    enabled: Boolean(type && id),
  });
}

// Everything on the calendar between two moments (ISO strings).
export function useCalendar(from, to) {
  return useQuery({
    queryKey: ["calendar", from, to],
    queryFn: async () => (await api(`/calendar?${new URLSearchParams({ from, to })}`)).data,
    placeholderData: keepPreviousData,
  });
}

// How many visits each month of a year has → [{ month: "2026-01", doctors, pharmacies, total }, …] (12 entries).
export function useMonthCounts(year) {
  return useQuery({
    queryKey: ["calendar", "months", year],
    queryFn: async () => (await api(`/calendar/months?year=${year}`)).data,
    placeholderData: keepPreviousData,
  });
}

// After any change: refresh lists and the calendar, and keep the changed record.
// Resolves with the API's whole answer, { data: record, meta }: `meta.email` says whether the
// emails to the assigned people went out (see emailSummary in lib/format.js).
function useRecordMutation(type, request) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input) => request(input),
    onSuccess: (payload) => {
      const record = payload?.data;
      if (record) queryClient.setQueryData(["record", type, record.id], record);
      queryClient.invalidateQueries({ queryKey: ["records", type] });
      // A demo and the pharmacy started from it show each other.
      const linked = { pharmacy: "demo", demo: "pharmacy" }[type];
      if (linked) {
        queryClient.invalidateQueries({ queryKey: ["records", linked] });
        queryClient.invalidateQueries({ queryKey: ["record", linked] });
      }
      queryClient.invalidateQueries({ queryKey: ["calendar"] });
      // A Support update can write a support call (see useUpdateStatus).
      queryClient.invalidateQueries({ queryKey: ["support-calls"] });
    },
  });
}

// Submit a new form ({ values }) or save an edited one ({ id, values }).
export const useSaveRecord = (type) =>
  useRecordMutation(type, ({ id, values }) => api(id ? `${pathFor(type)}/${id}` : pathFor(type), { method: id ? "PUT" : "POST", body: values }));

// { id, status, visitDate, visitEndDate, note, implementationSteps?, visitTeam?, supportCall? }
// `supportCall` ({ problemTitle, description, status }) with the Support status also writes a call
// to the call log, linked to the record.
export const useUpdateStatus = (type) =>
  useRecordMutation(type, ({ id, ...change }) => api(`${pathFor(type)}/${id}/status`, { method: "PATCH", body: change }));

// { id, done }: the demo was shown (or not, after all).
export const useMarkDemoDone = () =>
  useRecordMutation("demo", ({ id, done }) => api(`/demos/${id}/done`, { method: "PATCH", body: { done } }));

// { id, lost, reason }: the pharmacy isn't joining (or the demo is open again).
export const useMarkDemoLost = () =>
  useRecordMutation("demo", ({ id, ...body }) => api(`/demos/${id}/lost`, { method: "PATCH", body }));

export const useDeleteRecord = (type) =>
  useRecordMutation(type, (id) => api(`${pathFor(type)}/${id}`, { method: "DELETE" }));

// Admins only: { id, assignees: [{ email, name }] } replaces who is assigned to a record
// (teammates by their address, or any outside address with a name).
export const useAssign = (type) =>
  useRecordMutation(type, ({ id, assignees }) => api(`${pathFor(type)}/${id}/assignees`, { method: "PUT", body: { assignees } }));

// Admins only: { id, day, assignees } chooses who goes on the visit of `day` (a Dhaka day); an empty
// list gives that visit back to the onboarding team.
export const useAssignVisit = (type) =>
  useRecordMutation(type, ({ id, day, assignees }) => api(`${pathFor(type)}/${id}/visits/${day}/assignees`, { method: "PUT", body: { assignees } }));

// ---------------------------------------------------------------------------
// Deleting an update from a record's history (admins only). An update is named by when it was
// made: its `at`, exactly as the API sent it.
// ---------------------------------------------------------------------------
const updatePath = (type, id, at) => `${pathFor(type)}/${id}/history/${encodeURIComponent(at)}`;

// What deleting the update would change, without changing anything (a dry run) →
// { update, onboarding: { before, after, changed }, calendar: { removed, added, changed }, emails }.
// `enabled` while the "Delete update" dialog is open; always asked afresh.
export function useUpdateRemovalPreview(type, id, at, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["update-removal", type, id, at],
    queryFn: async () => (await api(`${updatePath(type, id, at)}?dryRun=true`, { method: "DELETE" })).meta.change,
    enabled: enabled && Boolean(type && id && at),
    gcTime: 0,
    retry: false,
  });
}

// { id, at } deletes the update. The answer's `meta.removal` puts it back (useRestoreUpdate).
export const useDeleteUpdate = (type) => useRecordMutation(type, ({ id, at }) => api(updatePath(type, id, at), { method: "DELETE" }));

// { id, removal } puts back what a delete took away ("Undo").
export const useRestoreUpdate = (type) =>
  useRecordMutation(type, ({ id, removal }) => api(`${pathFor(type)}/${id}/history/restore`, { method: "POST", body: { removal } }));

// ---------------------------------------------------------------------------
// The support call a Support update wrote, edited from the record's history (whoever sees the record).
// ---------------------------------------------------------------------------
// { callId, problemTitle?, description?, status? } changes it. The call log shows the same call, so
// it is refreshed too.
export function useUpdateRecordSupportCall(type, id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ callId, ...change }) => (await api(`${pathFor(type)}/${id}/support-calls/${callId}`, { method: "PATCH", body: change })).data,
    onSuccess: (call) => {
      queryClient.invalidateQueries({ queryKey: ["record", type, id] });
      queryClient.invalidateQueries({ queryKey: ["support-calls"] });
      if (call) queryClient.setQueryData(["support-call", call.id], (old) => (old ? { ...old, ...call } : old));
    },
  });
}

// ---------------------------------------------------------------------------
// Support calls (the support team and admins)
// ---------------------------------------------------------------------------

// One page of the call log → { data: calls, meta: { counts: { all, open, resolved }, page, limit, total, pages } }.
// `params`: search, status, type, createdBy, from, to, sort, page, limit.
export function useSupportCalls(params = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["support-calls", params],
    queryFn: () => api(`/support-calls?${queryString(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSupportCall(id) {
  return useQuery({
    queryKey: ["support-call", id],
    queryFn: async () => (await api(`/support-calls/${id}`)).data,
    enabled: Boolean(id),
  });
}

// "Log a call": the doctors or pharmacies in the database whose name, phone or place matches
// `search` → [{ id, type, name, phone, subtitle }] (20 at most). `enabled` while the list is open.
export function useCallers(type, search, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["callers", type, search],
    queryFn: async () => (await api(`/support-calls/callers?${queryString({ type, search })}`)).data,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
  });
}

// After any change: refresh the log, and keep the changed call. Resolves with the saved call.
// A call linked to a doctor or pharmacy also shows on its page (and in its history), so those follow.
function useSupportCallMutation(request) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) => (await request(input))?.data ?? null,
    onSuccess: (call) => {
      if (call) queryClient.setQueryData(["support-call", call.id], call);
      queryClient.invalidateQueries({ queryKey: ["support-calls"] });
      queryClient.invalidateQueries({ queryKey: ["record"] });
    },
  });
}

// Log a new call ({ values }) or save an edited one ({ id, values }).
export const useSaveSupportCall = () =>
  useSupportCallMutation(({ id, values }) => api(id ? `/support-calls/${id}` : "/support-calls", { method: id ? "PUT" : "POST", body: values }));

// { id, status: "open" | "resolved" }
export const useChangeCallStatus = () => useSupportCallMutation(({ id, status }) => api(`/support-calls/${id}/status`, { method: "PATCH", body: { status } }));

export const useDeleteSupportCall = () => useSupportCallMutation((id) => api(`/support-calls/${id}`, { method: "DELETE" }));

// ---------------------------------------------------------------------------
// Demo calls & tracker (the support team and admins)
// ---------------------------------------------------------------------------

// One page of the demo log → { data: calls, meta: { counts: { all, sent, not_sent }, page, limit, total, pages } }.
export function useDemoCalls(params = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["demo-calls", params],
    queryFn: () => api(`/demo-calls?${queryString(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useDemoCall(id) {
  return useQuery({
    queryKey: ["demo-call", id],
    queryFn: async () => (await api(`/demo-calls/${id}`)).data,
    enabled: Boolean(id),
  });
}

function useDemoCallMutation(request) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) => (await request(input))?.data ?? null,
    onSuccess: (call) => {
      if (call) queryClient.setQueryData(["demo-call", call.id], call);
      queryClient.invalidateQueries({ queryKey: ["demo-calls"] });
    },
  });
}

export const useSaveDemoCall = () =>
  useDemoCallMutation(({ id, values }) => api(id ? `/demo-calls/${id}` : "/demo-calls", { method: id ? "PUT" : "POST", body: values }));

export const useToggleDemoSent = () =>
  useDemoCallMutation(({ id, demoSent }) => api(`/demo-calls/${id}/demo-sent`, { method: "PATCH", body: { demoSent } }));

export const useToggleCallAgain = () =>
  useDemoCallMutation(({ id, callAgain }) => api(`/demo-calls/${id}/call-again`, { method: "PATCH", body: { callAgain } }));

export const useDeleteDemoCall = () => useDemoCallMutation((id) => api(`/demo-calls/${id}`, { method: "DELETE" }));

// ---------------------------------------------------------------------------
// Team accounts (admin)
// ---------------------------------------------------------------------------

// One page of the team → { data: users, meta: { counts: { active, deactivated }, page, limit, total, pages } }.
// `params`: search, role, active ("true" / "false"), sort, page, limit. Pass { limit: 100 } for the
// whole team at once (the people pickers). Only admins may ask; `enabled: false` skips the call.
export function useUsers(params = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["users", params],
    queryFn: () => api(`/users?${queryString(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  });
}

function useUserMutation(request) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) => (await request(input)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export const useCreateUser = () => useUserMutation((input) => api("/users", { method: "POST", body: input }));
export const useUpdateUser = () => useUserMutation(({ id, ...changes }) => api(`/users/${id}`, { method: "PATCH", body: changes }));
export const useResetPassword = () => useUserMutation((id) => api(`/users/${id}/reset-password`, { method: "POST" }));
