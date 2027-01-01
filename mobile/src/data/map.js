import { create } from "zustand";

// Lives outside the page, so the map is as the visitor left it after another tab.
// view: { center, zoom }
export const useMap = create(() => ({ type: "", list: false, picked: null, view: null }));
