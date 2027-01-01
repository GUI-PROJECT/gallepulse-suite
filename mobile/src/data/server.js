import { Capacitor } from "@capacitor/core";
import { readText, writeText } from "./storage";

// __DEBUG__ is true in development and in the debug APK, never in a release build.
const built = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "" : __DEBUG__ ? "http://127.0.0.1:5180" : ""))
  .replace(/\/+$/, "");
let base = built;

/* "" means the same address as the page, which the development server passes on. */
export const serverBase = () => base;
export const serverReady = () => import.meta.env.DEV || !!base;
export const defaultServer = built;

export function cleanServer(text) {
  let url;
  try {
    url = new URL(text.trim());
  } catch {
    throw Error("Type a full address, such as http://127.0.0.1:5180");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw Error("The address must start with http or https.");
  // The debug APK allows plain HTTP to this one address only.
  if (Capacitor.isNativePlatform() && url.protocol === "http:" && url.hostname !== "127.0.0.1")
    throw Error("Plain http works only with 127.0.0.1. Use adb reverse, or an https address.");
  return url.origin;
}
export async function loadServer() {
  if (__DEBUG__) base = (await readText("server")) ?? built;
}
export async function saveServer(address) {
  if (!__DEBUG__) return;
  base = address ?? built;
  await writeText("server", address);
}
// The hosted server sends live updates by WebSocket, councilServer.mjs by SSE.
export function usesSocket() {
  const mode = import.meta.env.VITE_API_MODE;
  if (mode === "local" || mode === "hosted") return mode === "hosted";
  const host = base ? new URL(base).hostname : "localhost";
  return !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
}
