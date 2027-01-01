import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { openPending } from "./booking";
import { openSaved, refresh, useData } from "./store";
import { saveServer, serverBase, serverReady, usesSocket } from "./server";

const checkEvery = 8000;
let started = false, paused = false, running = false, tries = 0;
let link, retry, check;

const wanted = () => started && serverReady() && !paused && !document.hidden;

function hear(text) {
  // "ready" and {"ready":true} open the line. Something may have changed before that.
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text === "ready" ? { ready: true } : {};
  }
  if (typeof data === "number") data = { revision: data };
  if (data?.ready) {
    tries = 0;
    clearInterval(check);
    check = null;
    refresh();
  } else if (Number.isFinite(data?.revision)) {
    const held = useData.getState().state;
    if (!held || data.revision !== held.revision || (data.generation ?? held.generation) !== held.generation) refresh();
  }
}
function connect() {
  clearTimeout(retry);
  const address = serverBase() + "/api/stream";
  let mine;
  const lost = () => {
    if (link !== mine) return;
    close();
    waitAndRetry();
  };
  try {
    if (usesSocket()) {
      mine = new WebSocket((serverBase() || location.origin).replace(/^http/, "ws") + "/api/stream");
      mine.onclose = lost;
    } else mine = new EventSource(address);
  } catch {
    return waitAndRetry();
  }
  link = mine;
  mine.onerror = lost;
  mine.onmessage = (e) => link === mine && hear(e.data);
}
function close() {
  const old = link;
  link = null;
  old?.close();
}
function waitAndRetry() {
  // 1, 2, 4, 8, 16, then 30 seconds, a little different on each phone.
  const wait = Math.min(1000 * 2 ** tries++, 30000) * (0.85 + Math.random() * 0.3);
  clearTimeout(retry);
  retry = setTimeout(connect, wait);
  check ??= setInterval(refresh, checkEvery);
}
function follow() {
  if (wanted() === running) return;
  running = wanted();
  if (running) {
    tries = 0;
    refresh();
    check = setInterval(refresh, checkEvery);
    connect();
  } else {
    clearTimeout(retry);
    clearInterval(check);
    check = null;
    close();
  }
}
function restart() {
  running = false;
  clearTimeout(retry);
  clearInterval(check);
  check = null;
  close();
  follow();
}
export async function startData() {
  await openSaved();
  openPending();
  started = true;
  document.addEventListener("visibilitychange", follow);
  // The network came back or changed, so the old line may be dead.
  addEventListener("online", () => running && restart());
  addEventListener("offline", () => running && refresh());
  if (Capacitor.isNativePlatform()) {
    NativeApp.addListener("pause", () => { paused = true; follow(); });
    NativeApp.addListener("resume", () => { paused = false; follow(); });
  }
  follow();
}
/* Developer screen only. Each server keeps its own token and saved data. */
export async function changeServer(address) {
  started = false;
  follow();
  await saveServer(address);
  await openSaved();
  openPending();
  started = true;
  restart();
}
