/**
 * API client for MATCH/INTEL backend REST endpoints.
 * Automatically attaches CSRF tokens and handles errors.
 */

export interface ApiResponse<T> {
  data: T;
  meta: {
    data_origin: string;
    refreshed_at: string;
    request_id?: string;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface UserSession {
  user_id: string;
  username: string;
  email?: string;
  role: string;
  csrf_token: string;
}

export function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp("(^| )matchintel_csrf=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : "";
}

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = endpoint.startsWith("/api") ? endpoint : `/api/v1${endpoint}`;
  const headers = new Headers(options.headers || {});
  
  headers.set("Content-Type", "application/json");
  const csrf = getCsrfToken();
  if (csrf && !["GET", "HEAD", "OPTIONS"].includes(options.method || "GET")) {
    headers.set("X-CSRF-Token", csrf);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include", // send session cookie
  });

  if (res.status === 401 && !endpoint.includes("/auth/login")) {
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }

  const json = await res.json().catch(() => {
    throw new Error("The API is not reachable. Please try again shortly.");
  });
  if (!res.ok) {
    throw new Error(json.error?.message || `HTTP error ${res.status}`);
  }

  return json;
}
