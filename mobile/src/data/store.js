import { create } from "zustand";
import { onNewDevice, privateRequest, request } from "./http";
import { goodMine, goodState, intoCopy, isOlder, joinMine, joinState } from "./keep";
import { loadSaved } from "./saved";
import { loadServer, serverBase, serverReady } from "./server";
import { readJson, writeJson } from "./storage";

const empty = {
  opened: false, // the server address is known
  phase: "loading", // loading, ready, or failed when there is nothing to show
  state: null, // the last good public answer
  stateAt: 0,
  placesAt: 0,
  mine: null, // the last good /api/my answer
  mineAt: 0,
  mineFailed: false, // the last /api/my got no good answer
  copy: null, // tickets an older registration owned
  problem: null, // null, "offline" or "server"
};
export const useData = create(() => ({ ...empty }));
const get = useData.getState;
const set = useData.setState;
const key = (name) => name + "@" + serverBase();

// Answers are compared only with others from this run, so a server that was
// reset does not stay hidden behind a higher saved number.
let run = {};

async function loadPublic(mark) {
  const next = await request("state");
  if (!goodState(next)) throw Object.assign(Error("Not a full answer"), { code: "server_error" });
  if (mark !== run || isOlder(next, run.state)) return;
  const at = Date.now();
  const held = get();
  const { state, placesKept } = joinState(next, held.state);
  const placesAt = placesKept ? held.placesAt : at;
  run.state = next;
  set({ state, stateAt: at, placesAt, phase: "ready" });
  await writeJson(key("public"), { state, stateAt: at, placesAt });
}
// Tickets from a booking answer. An /api/my that was asked before them cannot list them.
const issued = new Map();
/* Puts a new ticket on the phone at once, before /api/my is loaded. */
export async function keepTicket(ticket) {
  const { mine, mineAt } = get();
  const own = mine ?? { generation: 0, revision: 0, name: ticket.holder, alerts: [], enquiries: [], reviews: [], tickets: [] };
  const next = { ...own, tickets: [{ eventStatus: "published", ...ticket }, ...own.tickets.filter((t) => t.id !== ticket.id)] };
  issued.set(ticket.id, Date.now());
  const at = mineAt || Date.now();
  set({ mine: next, mineAt: at });
  return writeJson(key("mine"), { mine: next, mineAt: at });
}
async function loadMine(mark) {
  const asked = Date.now();
  const next = await privateRequest("my");
  if (!goodMine(next)) throw Object.assign(Error("Not a full answer"), { code: "server_error" });
  if (mark !== run || isOlder(next, run.mine)) return;
  const at = Date.now();
  const held = get();
  const early = (held.mine?.tickets ?? []).filter((t) => issued.get(t.id) >= asked && !next.tickets.some((n) => n.id === t.id));
  if (early.length) next.tickets = [...early, ...next.tickets];
  const { mine, copy } = joinMine(next, held.mine, held.copy, held.mineAt);
  run.mine = next;
  // The copy is written first, so a ticket is never in neither place.
  if (copy !== held.copy) await writeJson(key("copy"), copy);
  set({ mine, mineAt: at, copy });
  await writeJson(key("mine"), { mine, mineAt: at });
}
onNewDevice(async () => {
  const { mine, mineAt, copy } = get();
  if (!mine) return;
  const next = intoCopy(copy, mine, mineAt);
  if (next !== copy) await writeJson(key("copy"), next);
  run.mine = null;
  set({ mine: null, mineAt: 0, copy: next });
  await writeJson(key("mine"), null);
});

let working, again;
/* One refresh at a time. A change that arrives during it causes one more. */
export function refresh() {
  if (working) {
    again = true;
    return working;
  }
  const mark = run;
  const job = (async () => {
    do {
      again = false;
      const [shared, own] = await Promise.allSettled([loadPublic(mark), loadMine(mark)]);
      if (mark !== run) return;
      const failed = shared.status === "rejected";
      set({
        mineFailed: own.status === "rejected",
        problem: !failed ? null : shared.reason.code === "network" ? "offline" : "server",
        ...(failed && !get().state && { phase: "failed" }),
      });
    } while (again);
  })().finally(() => {
    if (working === job) working = null;
  });
  return (working = job);
}
/* Shows saved data first, so the app opens without a network. */
export async function openSaved() {
  const mark = (run = {});
  working = null;
  set({ ...empty });
  await loadServer();
  set({ opened: true });
  await loadSaved();
  const [shared, own, copy] = await Promise.all(["public", "mine", "copy"].map((n) => readJson(key(n))));
  if (mark !== run) return;
  set({
    ...(goodState(shared?.state) && { ...shared, phase: "ready" }),
    ...(goodMine(own?.mine) && own),
    copy: Array.isArray(copy?.tickets) ? copy : null,
    ...(!serverReady() && !shared && { phase: "failed", problem: "server" }),
  });
}
