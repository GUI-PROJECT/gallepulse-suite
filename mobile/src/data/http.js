import { serverBase } from "./server";
import { readText, writeText } from "./storage";

export class ApiError extends Error {
  constructor(code, message, status = 0, body = {}) {
    super(message);
    Object.assign(this, { code, status, body });
  }
}
export async function request(path, { method = "GET", body, token, base = serverBase() } = {}) {
  let response, answer;
  try {
    response = await fetch(base + "/api/" + path, {
      method,
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
      headers: {
        ...(method !== "GET" && { "Content-Type": "application/json" }),
        ...(token && { Authorization: "Bearer " + token }),
      },
      ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }),
    });
    answer = await response.json();
  } catch {
    // No answer, or one that is not ours (a Wi-Fi sign-in page, a proxy error).
    throw new ApiError("network", "Cannot reach GallePulse.", response?.status);
  }
  if (!response.ok)
    // The enquiry desk puts its sentence in `error`. The others send a code and a message.
    throw new ApiError(answer?.error ?? "server_error", answer?.message ?? (/\s/.test(answer?.error) ? answer.error : "GallePulse could not answer."), response.status, answer);
  return answer;
}

let token, tokenFor, registering, renewed;
let beforeNewDevice = async () => {};
/* Called before a new device replaces an old one, so old tickets can be kept. */
export const onNewDevice = (keep) => (beforeNewDevice = keep);

// Every caller shares one registration, however many ask together. Each server
// address has its own token. `rejected` skips the saved token the server refused.
function device(base, rejected) {
  if (!rejected && token && tokenFor === base) return Promise.resolve(token);
  if (registering?.base === base) return registering.work;
  const key = "token@" + base;
  const work = (async () => {
    let value = rejected ? null : await readText(key);
    if (!value) {
      await beforeNewDevice();
      if (rejected) await writeText(key, null);
      value = (await request("device", { method: "POST", base })).token;
      if (!/^[0-9a-f]{64}$/.test(value ?? "")) throw new ApiError("server_error", "GallePulse could not register this phone.");
      await writeText(key, value);
    }
    token = value;
    tokenFor = base;
    return value;
  })().finally(() => {
    if (registering?.work === work) registering = null;
  });
  registering = { base, work };
  return work;
}
/* Tells two registrations of this phone apart, without giving the token away. */
export const deviceMark = async () => (await device(serverBase())).slice(0, 8);
// Requests for this phone's own data. Only a 401 means the token was rejected.
// With `sameDevice` a rejected token is an answer, never a reason to send it again as
// a new device: the server would save a booking twice.
export async function privateRequest(path, { sameDevice, ...options } = {}) {
  const base = serverBase();
  const used = await device(base);
  const send = async (bearer) => {
    const answer = await request(path, { ...options, base, token: bearer });
    renewed = false;
    return answer;
  };
  try {
    return await send(used);
  } catch (error) {
    if (sameDevice || error.status !== 401 || base !== serverBase()) throw error;
    // Another request may already have replaced this token.
    if (token !== used) return send(await device(base));
    // One new registration only. A second refusal is shown, not repeated.
    if (renewed) throw error;
    renewed = true;
    token = null;
    return send(await device(base, true));
  }
}
