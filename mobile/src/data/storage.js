import { Preferences } from "@capacitor/preferences";

export async function readText(key) {
  try {
    return (await Preferences.get({ key })).value;
  } catch {
    return null;
  }
}
// A full or blocked store must not stop the app. The data stays in memory.
export async function writeText(key, value) {
  try {
    if (value == null) await Preferences.remove({ key });
    else await Preferences.set({ key, value });
    return true;
  } catch {
    return false;
  }
}
export async function readJson(key) {
  try {
    return JSON.parse(await readText(key));
  } catch {
    return null;
  }
}
export const writeJson = (key, value) => writeText(key, value == null ? null : JSON.stringify(value));
