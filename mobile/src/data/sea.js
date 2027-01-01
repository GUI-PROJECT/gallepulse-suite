import { now } from "../../../src/office.js";

// Most serious first. An ended level stays above the same look one step down, so
// Red that needs an update still comes before a current "Take care".
const order = ["Red", "Red due", "Amber", "Amber due", "none", "Green due", "Green"];
const rank = (s) => {
  const place = order.indexOf(s.level + (s.due ? " due" : ""));
  return place < 0 ? order.indexOf("none") : place;
};
export function seaLevels(state, ms = now(state)) {
  return state.sea
    .map((s, index) => ({ ...s, index, due: s.expiry <= ms }))
    .sort((a, b) => rank(a) - rank(b));
}
/* The sea level that belongs to a beach or an event, if the desk reports one. */
export function seaFor(place, levels) {
  if (place.type === "events") return levels.find((s) => place.sea !== "" && place.sea != null && s.index === +place.sea);
  if (place.type !== "beaches") return undefined;
  return levels.find((s) => place.name.includes(s.name) || place.area === s.name);
}
