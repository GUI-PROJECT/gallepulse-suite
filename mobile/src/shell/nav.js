import { create } from "zustand";
import { flushSync } from "react-dom";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

export const tabs = { explore: "/", map: "/map", events: "/events", trip: "/trip", more: "/more" };
const order = Object.keys(tabs);
// Pages that open on top of a tab, and the tab a direct link puts them on.
const pages = { "/sos": "explore", "/place": "explore", "/search": "explore", "/credits": "more", "/ticket": "trip", "/dev/kit": "more", "/dev/server": "more" };

// A page path may end with one more part: /place/galle-fort.
export const pageOf = (path) => (path in pages ? path : "/" + path.split("/")[1]);
export const partOf = (path) => decodeURIComponent(path.split("/")[2] ?? "");

const roots = () => Object.fromEntries(order.map((tab) => [tab, [tabs[tab]]]));
function start() {
  const path = location.pathname;
  const stacks = roots();
  const tab = pages[pageOf(path)] ?? order.find((name) => tabs[name] === path) ?? "explore";
  if (pages[pageOf(path)]) stacks[tab].push(path);
  return { tab, stacks, move: "none" };
}
export const useNav = create(start);
export const currentPath = (s) => s.stacks[s.tab].at(-1);
export const currentKey = (s) => s.tab + s.stacks[s.tab].join(">");

// Each tab and each page under it remembers how far it was scrolled.
const scrolled = new Map();
export const scrollOf = (key) => scrolled.get(key) ?? 0;
export const keepScroll = (key, top) => scrolled.set(key, top);

function setStack(path, move) {
  const { tab, stacks } = useNav.getState();
  useNav.setState({ stacks: { ...stacks, [tab]: path }, move });
}
export function open(path, move = "forward") {
  const state = useNav.getState();
  if (currentPath(state) === path) return;
  const stack = [...state.stacks[state.tab], path];
  scrolled.delete(state.tab + stack.join(">"));
  // SOS appears at once. Everything else shows where it came from.
  setStack(stack, path === "/sos" ? "none" : move);
}
// The card each place page was opened from, so the photo can return to it.
const spots = new Map();
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/* The photo in `card` grows into the next page, or the page's photo shrinks into
   the card that `find` returns. Without View Transitions the page fades in. */
function grow(card, change, find) {
  if (calm() || !document.startViewTransition) return change("fade");
  const name = (box, value) => box?.querySelector(".photo") && (box.querySelector(".photo").style.viewTransitionName = value);
  let target;
  name(card, "place-photo");
  const moving = document.startViewTransition(() => {
    flushSync(() => change("photo"));
    target = find?.();
    name(target, "place-photo");
  });
  const done = () => {
    name(card, "");
    name(target, "");
  };
  moving.finished.then(done, done);
}
export function openPlace(id, card) {
  const path = "/place/" + encodeURIComponent(id);
  if (!card?.dataset.spot) return open(path);
  const { tab, stacks } = useNav.getState();
  spots.set(tab + [...stacks[tab], path].join(">"), card.dataset.spot);
  grow(card, (move) => open(path, move));
}
/* A ticket lies on top of My Trip, from anywhere. */
export function openTicket(id) {
  const { stacks } = useNav.getState();
  useNav.setState({ tab: "trip", stacks: { ...stacks, trip: ["/trip", "/ticket/" + encodeURIComponent(id)] }, move: "forward" });
}
/* To the first page of Explore, from anywhere. */
export function goExplore() {
  const { stacks } = useNav.getState();
  useNav.setState({ tab: "explore", stacks: { ...stacks, explore: ["/"] }, move: "back" });
}
export function selectTab(tab) {
  const state = useNav.getState();
  if (tab !== state.tab)
    return useNav.setState({
      tab,
      move: order.indexOf(tab) > order.indexOf(state.tab) ? "forward" : "back",
    });
  if (state.stacks[tab].length > 1) setStack([tabs[tab]], "back");
  else
    document.querySelector("main")?.scrollTo({
      top: 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
}

const sheets = [];
export function sheetOpened(close) {
  sheets.push(close);
  return () => sheets.splice(sheets.indexOf(close), 1);
}
// One rule for the phone's Back button, the browser's and the one in the header:
// close a sheet, go back a page, return to Explore, then leave.
export function goBack() {
  if (sheets.length) {
    sheets.at(-1)();
    return true;
  }
  const { tab, stacks } = useNav.getState();
  const spot = spots.get(currentKey(useNav.getState()));
  const up = (move) => {
    const now = useNav.getState();
    if (now.stacks[now.tab].length > 1) setStack(now.stacks[now.tab].slice(0, -1), move);
  };
  if (stacks[tab].length > 1 && spot) grow(null, up, () => document.querySelector(`[data-spot="${CSS.escape(spot)}"]`));
  else if (stacks[tab].length > 1) up("back");
  else if (tab !== "explore") selectTab("explore");
  else return false;
  return true;
}
export function startNav() {
  if (Capacitor.isNativePlatform())
    return NativeApp.addListener("backButton", () => {
      if (!goBack()) NativeApp.exitApp();
    });
  // In a browser one spare history entry lets its Back button follow the rule.
  history.replaceState("leave", "");
  history.pushState("app", "");
  addEventListener("popstate", () => {
    if (goBack()) history.pushState("app", "", currentPath(useNav.getState()));
    else history.back();
  });
  useNav.subscribe((s) => history.replaceState("app", "", currentPath(s)));
}
