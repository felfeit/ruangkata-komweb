// API client: access token di memory, refresh token via cookie HttpOnly,
// single-flight refresh, tanpa retry tak terbatas (docs/04-frontend.md).
const BASE = (import.meta.env.VITE_API_BASE_URL || "") + "/api/v1";

let accessToken = null;
let refreshing = null;
let onSessionLost = () => {};

export const setAccessToken = (t) => {
  accessToken = t;
};
export const setSessionLostHandler = (fn) => {
  onSessionLost = fn;
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function send(path, { method = "GET", body, auth = true, signal } = {}) {
  const headers = {};
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm)
    headers["Content-Type"] = "application/json";
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    credentials: "include",
    signal,
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* body kosong / bukan JSON */
  }
  return { res, json };
}

// Satu refresh pada satu waktu; request lain menunggu hasil yang sama.
export function refreshSession() {
  if (!refreshing) {
    refreshing = send("/auth/refresh", { method: "POST", auth: false })
      .then(({ res, json }) => {
        if (!res.ok || !json?.data?.accessToken) {
          accessToken = null;
          return null;
        }
        accessToken = json.data.accessToken;
        return json.data;
      })
      .catch(() => {
        accessToken = null;
        return null;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function api(path, opts = {}) {
  const hadToken = opts.auth !== false && !!accessToken;
  let { res, json } = await send(path, opts);

  // 401 pada endpoint ber-token: coba refresh satu kali, ulangi sekali.
  if (res.status === 401 && hadToken) {
    const session = await refreshSession();
    if (!session) {
      onSessionLost();
      throw new ApiError(401, "Sesi berakhir. Silakan login lagi.");
    }
    ({ res, json } = await send(path, opts));
  }
  if (!res.ok)
    throw new ApiError(
      res.status,
      json?.message || "Terjadi kesalahan. Coba lagi.",
    );
  return json;
}

export const get = (p, opts) => api(p, opts);
export const post = (p, body, opts) =>
  api(p, { method: "POST", body, ...opts });
export const put = (p, body) => api(p, { method: "PUT", body });
export const patch = (p, body) => api(p, { method: "PATCH", body });
export const del = (p) => api(p, { method: "DELETE" });
