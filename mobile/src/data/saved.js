import { create } from "zustand";
import { serverBase } from "./server";
import { readJson, writeJson } from "./storage";

// Saved places stay on this phone, separately for each server address.
// The name is kept too, so a place that is no longer listed still has one.
export const useSaved = create(() => ({ saved: [] }));
const key = () => "saved@" + serverBase();

export async function loadSaved() {
  const list = await readJson(key());
  useSaved.setState({ saved: Array.isArray(list) ? list.filter((s) => s?.id) : [] });
}
export function toggleSaved({ id, name, type }) {
  const { saved } = useSaved.getState();
  const next = saved.some((s) => s.id === id) ? saved.filter((s) => s.id !== id) : [{ id, name, type }, ...saved];
  useSaved.setState({ saved: next });
  writeJson(key(), next);
}
export const useIsSaved = (id) => useSaved((s) => s.saved.some((x) => x.id === id));
