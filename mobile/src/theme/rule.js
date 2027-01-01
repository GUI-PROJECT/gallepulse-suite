// Auto is Day from 06:00 to 18:00 in Galle. Galle is always UTC+05:30, so the
// phone's own time zone never matters. vite.config.js also prints this function
// into index.html, so it must not use anything outside itself.
export function themeFor(choice, ms) {
  if (choice === "day" || choice === "night") return choice;
  const hour = new Date(ms + 19800000).getUTCHours();
  return hour >= 6 && hour < 18 ? "day" : "night";
}
export const themeKey = "gallepulse.mobile.theme";
