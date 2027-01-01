import { create } from "zustand";
import { open } from "../shell/nav";
import { addRecent, noFilters } from "./find";
import { readJson, writeJson } from "./storage";

// Lives outside the page, so coming back from a place finds it unchanged.
export const useSearch = create(() => ({ query: "", filters: noFilters, recent: [], typing: false }));
const set = useSearch.setState;

export function openSearch(type = "") {
  set({ query: "", filters: { ...noFilters, type }, typing: !type });
  open("/search");
}
let loaded;
export const loadRecent = () => (loaded ??= readJson("recent").then((list) => Array.isArray(list) && set({ recent: list })));
export function remember() {
  const { query, recent } = useSearch.getState();
  const next = addRecent(recent, query);
  if (next === recent) return;
  set({ recent: next });
  writeJson("recent", next);
}
export function forget() {
  set({ recent: [] });
  writeJson("recent", null);
}
