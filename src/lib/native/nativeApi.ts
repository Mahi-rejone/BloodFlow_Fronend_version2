// A tiny fetch wrapper for the native emergency code.
//
// It deliberately does NOT use RTK Query: the shared base query shows a
// "Session expired" popup and reloads the page when a refresh fails, which is
// wrong for background work that runs when nobody is looking at the screen.
// Here a failure is simply reported back to the caller.

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

export type NativeApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

const send = (path: string, init?: RequestInit) =>
  fetch(`${BASE_URL}${path}`, {
    credentials: "include",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });

export async function nativeRequest<T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<NativeApiResult<T>> {
  try {
    let res = await send(path, init);

    // Access token expired: refresh once and retry, same as the web app does.
    if (res.status === 401) {
      const refreshed = await send("/auth/refresh-token", { method: "POST" });
      if (refreshed.ok) res = await send(path, init);
    }

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: json?.message || json?.errorMessage || "Request failed",
      };
    }
    return { ok: true, data: (json?.data ?? json) as T };
  } catch {
    return { ok: false, status: 0, message: "Network error" };
  }
}
