import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

const apiBaseUrl = (import.meta.env.VITE_API_URL?.trim() || "/api/v1").replace(
  /\/+$/,
  "",
);
const refreshLockName = "filacero-web-session-refresh";

type RefreshResponse = {
  data: {
    access_token: string;
    expires_in: number;
  };
};

type ErrorEnvelope = {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  request_id?: string;
};

export type ParsedApiError = {
  code: string;
  message: string;
  details: unknown;
  requestId: string | null;
  status: number | null;
};

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

export const api: AxiosInstance = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

let accessToken: string | null = null;
let tokenExpiresAt = 0;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let refreshPromise: Promise<string> | null = null;

const sessionChannel =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel("filacero-web-session");

function csrfToken(): string | null {
  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith("fc_csrf="));

  if (!cookie) return null;
  return decodeURIComponent(cookie.slice("fc_csrf=".length));
}

function updateToken(token: string, expiresIn: number, broadcast: boolean) {
  accessToken = token;
  tokenExpiresAt = Date.now() + expiresIn * 1000;

  if (refreshTimer) clearTimeout(refreshTimer);
  const delay = Math.max(1000, expiresIn * 1000 - 120_000);
  refreshTimer = setTimeout(() => {
    void refreshAccessToken(token).catch((error: unknown) => {
      const parsed = parseApiError(error);
      if (parsed.status !== 401) {
        console.error("No se pudo renovar la sesión de FilaCero.", parsed);
        refreshTimer = setTimeout(() => {
          void refreshAccessToken(accessToken ?? undefined).catch((retryError: unknown) => {
            console.error(
              "Falló el reintento de renovación de la sesión.",
              parseApiError(retryError),
            );
          });
        }, 30_000);
      }
    });
  }, delay);

  if (broadcast) {
    sessionChannel?.postMessage({
      type: "token",
      token,
      expiresIn,
    });
  }
}

export function clearAccessToken(broadcast = true) {
  accessToken = null;
  tokenExpiresAt = 0;
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = null;
  if (broadcast) sessionChannel?.postMessage({ type: "logout" });
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setSessionToken(token: string, expiresIn: number): void {
  updateToken(token, expiresIn, true);
}

export function parseApiError(error: unknown): ParsedApiError {
  const axiosError = axios.isAxiosError<ErrorEnvelope>(error) ? error : null;
  const envelope = axiosError?.response?.data;

  return {
    code: envelope?.error?.code ?? "NETWORK_ERROR",
    message:
      envelope?.error?.message ??
      (error instanceof Error ? error.message : "Ocurrió un error inesperado."),
    details: envelope?.error?.details ?? null,
    requestId: envelope?.request_id ?? null,
    status: axiosError?.response?.status ?? null,
  };
}

function requestCsrfHeaders(): Record<string, string> {
  const token = csrfToken();
  return token ? { "X-CSRF-Token": token } : {};
}

async function requestRefresh(): Promise<string> {
  const response = await axios.post<RefreshResponse>(
    `${apiBaseUrl}/auth/web/refresh`,
    null,
    {
      withCredentials: true,
      headers: requestCsrfHeaders(),
    },
  );
  const { access_token: token, expires_in: expiresIn } = response.data.data;
  updateToken(token, expiresIn, true);
  return token;
}

async function refreshUnderLock(failedToken?: string): Promise<string> {
  if (accessToken && accessToken !== failedToken && tokenExpiresAt > Date.now()) {
    return accessToken;
  }

  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(refreshLockName, async () => {
      if (accessToken && accessToken !== failedToken && tokenExpiresAt > Date.now()) {
        return accessToken;
      }

      // Let a token broadcast from the tab that just released the lock arrive first.
      await new Promise((resolve) => setTimeout(resolve, 40));
      if (accessToken && accessToken !== failedToken && tokenExpiresAt > Date.now()) {
        return accessToken;
      }

      return requestRefresh();
    });
  }

  return requestRefresh();
}

function sharedRefresh(failedToken?: string): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = refreshUnderLock(failedToken).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export function refreshAccessToken(failedToken?: string): Promise<string> {
  return sharedRefresh(failedToken).catch((error: unknown) => {
    const parsed = parseApiError(error);
    if (parsed.status === 401) {
      clearAccessToken();
      window.location.assign("/login");
    }
    throw error;
  });
}

export async function restoreWebSession(): Promise<boolean> {
  if (!csrfToken()) {
    clearAccessToken();
    return false;
  }

  try {
    await sharedRefresh();
    return true;
  } catch (error) {
    const parsed = parseApiError(error);
    if (parsed.status === 401 || parsed.status === 403) {
      clearAccessToken();
      return false;
    }
    throw error;
  }
}

export async function logoutWebSession(): Promise<void> {
  try {
    await axios.post(`${apiBaseUrl}/auth/web/logout`, null, {
      withCredentials: true,
      headers: requestCsrfHeaders(),
    });
  } finally {
    clearAccessToken();
  }
}

sessionChannel?.addEventListener("message", (event: MessageEvent) => {
  const message: { type?: string; token?: string; expiresIn?: number } = event.data;
  if (message.type === "token" && message.token && message.expiresIn) {
    updateToken(message.token, message.expiresIn, false);
  } else if (message.type === "logout") {
    clearAccessToken(false);
  }
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.set("Authorization", `Bearer ${accessToken}`);

  const path = config.url ?? "";
  if (
    config.method?.toLowerCase() === "post" &&
    /\/auth\/web\/(refresh|logout)$/.test(path)
  ) {
    const csrf = csrfToken();
    if (csrf) config.headers.set("X-CSRF-Token", csrf);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ErrorEnvelope>) => {
    const config = error.config as RetriableRequestConfig | undefined;
    if (
      error.response?.status !== 401 ||
      error.response.data?.error?.code !== "TOKEN_EXPIRED" ||
      !config ||
      config._retry
    ) {
      return Promise.reject(error);
    }

    config._retry = true;
    const authorization = config.headers.get("Authorization");
    const failedToken =
      typeof authorization === "string" && authorization.startsWith("Bearer ")
        ? authorization.slice("Bearer ".length)
        : undefined;
    try {
      const token = await refreshAccessToken(failedToken);
      config.headers.set("Authorization", `Bearer ${token}`);
      return api.request(config);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);
