// Website, office and desktop builds leave VITE_API_BASE_URL unset and keep same-origin requests.
// The mobile app sets it to the server origin, plus VITE_API_MODE=local for councilServer.mjs.
const env = import.meta.env ?? {};
export const apiBase = (env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
export const apiMode = !apiBase
  ? ""
  : env.VITE_API_MODE === "local"
    ? "local"
    : "hosted";
export const apiURL = (path) => apiBase + "/api/" + path;
export const streamURL = () =>
  apiBase
    ? apiURL("stream").replace(/^http/, "ws")
    : "wss://" + location.host + "/api/stream";

const key = "gp.device.token";
let token, registering;
function savedToken() {
  try {
    token ??= localStorage.getItem(key);
  } catch {}
  return token;
}
function register(signal) {
  registering ??= fetch(apiURL("device"), {
    method: "POST",
    credentials: "omit",
    signal,
  })
    .then(async (r) => {
      if (!r.ok) throw Error("Could not register this device.");
      token = (await r.json()).token;
      try {
        localStorage.setItem(key, token);
      } catch {}
      return token;
    })
    .finally(() => (registering = null));
  return registering;
}
export async function apiFetch(path, init = {}) {
  if (!apiBase) return fetch(apiURL(path), init);
  const send = (bearer) =>
    fetch(apiURL(path), {
      ...init,
      credentials: "omit",
      headers: { ...init.headers, Authorization: "Bearer " + bearer },
    });
  const used = savedToken() || (await register(init.signal));
  const response = await send(used);
  if (response.status !== 401) return response;
  // Expired or unknown token. Another request may already have replaced it.
  if (token === used) token = null;
  return send(token || (await register(init.signal)));
}
