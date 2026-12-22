import { uiError } from "./ui-error";
import axios, { type InternalAxiosRequestConfig } from "axios";

/*
 * Session storage model
 * - The access token (15 minutes) lives only in this module's memory.
 * - The refresh token lives in an httpOnly cookie that the API sets on
 *   sign-in and rotates on refresh. Page scripts, including an injected one,
 *   cannot read it. A reload restores the session through /auth/refresh.
 */

type SessionRequest = InternalAxiosRequestConfig & {
  sessionVersion?: number;
  retried?: boolean;
};

type SignInResult = {
  access_token: string;
  user: { id: string; email: string; role: string };
};

const baseURL = process.env.NEXT_PUBLIC_API_URL;
// Credentials let the browser send and store the refresh cookie cross-origin.
const api = axios.create({ baseURL, withCredentials: true });
const authApi = axios.create({ baseURL, withCredentials: true });

let accessToken: string | undefined;
let sessionVersion = 0;
let restoreAttempted = false;
let refreshInFlight: Promise<boolean> | undefined;

// Tokens were kept in localStorage before this change; remove any left behind.
if (typeof window !== "undefined") {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
}

export function clearTokens() {
  sessionVersion += 1;
  accessToken = undefined;
  restoreAttempted = true;
}

function requestRefresh(version: number) {
  return authApi
    .post<{ access_token?: unknown }>(
      "/auth/refresh",
      {},
      { headers: { "X-Requested-With": "XMLHttpRequest" } },
    )
    .then(({ data }) => {
      if (typeof data?.access_token !== "string" || !data.access_token) {
        throw new Error("Invalid refresh response");
      }
      if (version !== sessionVersion) return false;
      accessToken = data.access_token;
      return true;
    });
}

/**
 * Get a new access token from the refresh cookie. Tabs share one cookie and
 * each refresh rotates it, so tabs take turns through a Web Lock: a tab that
 * waited then refreshes with the cookie the previous tab just received.
 */
function refreshSession(redirectOnFailure: boolean) {
  if (refreshInFlight) return refreshInFlight;
  const version = sessionVersion;
  const run = () => requestRefresh(version);
  const locked =
    typeof navigator !== "undefined" && navigator.locks
      ? // The lock is held until run() settles; request() resolves to its value.
        (navigator.locks.request("easyapartment-refresh", run) as unknown as Promise<boolean>)
      : run();
  const promise = locked
    .catch((error: unknown) => {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if ((status === 401 || status === 403) && version === sessionVersion) {
        clearTokens();
        if (redirectOnFailure && window.location.pathname !== "/login") {
          window.location.replace("/login");
        }
        return false;
      }
      throw error;
    })
    .finally(() => {
      if (refreshInFlight === promise) refreshInFlight = undefined;
    });
  refreshInFlight = promise;
  return promise;
}

api.interceptors.request.use(async (config: SessionRequest) => {
  if (typeof window === "undefined") return config;
  if (config.retried && config.sessionVersion !== sessionVersion) {
    throw new Error("Session changed before retry");
  }
  // First request after a page load: restore the session from the cookie.
  // Requests sent while that is running wait for the same restore.
  if (!accessToken && (!restoreAttempted || refreshInFlight)) {
    restoreAttempted = true;
    await refreshSession(false).catch(() => false);
  }
  config.sessionVersion = sessionVersion;
  if (accessToken) config.headers.set("Authorization", `Bearer ${accessToken}`);
  else config.headers.delete("Authorization");
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (
      typeof window === "undefined" ||
      !axios.isAxiosError(error) ||
      error.response?.status !== 401
    ) {
      throw error;
    }
    const config: SessionRequest | undefined = error.config;
    // Only an expired token is renewed: a request sent without one is
    // simply unauthenticated.
    if (
      !config ||
      config.retried ||
      config.sessionVersion !== sessionVersion ||
      !config.headers.has("Authorization")
    ) {
      throw error;
    }
    config.retried = true;
    if (!(await refreshSession(true))) throw error;
    if (config.sessionVersion !== sessionVersion) throw error;
    return api.request(config);
  },
);

export async function signIn(email: string, password: string) {
  try {
    const { data } = await authApi.post<SignInResult>("/auth/signin", { email, password });
    if (typeof data?.access_token !== "string" || !data.access_token || !data.user) {
      return { error: "Login response ไม่ถูกต้อง" };
    }
    sessionVersion += 1;
    restoreAttempted = true;
    accessToken = data.access_token;
    return { user: data.user };
  } catch (error: unknown) {
    return { error: axios.isAxiosError(error) && error.response?.status === 401
      ? "อีเมลหรือรหัสผ่านไม่ถูกต้อง" : uiError(error, "เข้าสู่ระบบไม่สำเร็จ") };
  }
}

export async function logout() {
  // Nothing to end if the page never had or restored a session.
  if (!accessToken && restoreAttempted) return clearTokens();
  const version = sessionVersion;
  try {
    // The API also clears the refresh cookie in this response.
    await api.post("/auth/logout");
  } finally {
    if (version === sessionVersion) clearTokens();
  }
}

export default api;
