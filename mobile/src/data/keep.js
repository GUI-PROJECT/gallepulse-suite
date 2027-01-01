// What to do with an answer, given the good data already held. No storage or
// network here, so tests/keep.test.mjs can check every case.
const isList = Array.isArray;
export const goodState = (d) =>
  !!d && isList(d.listings) && isList(d.sea) && Number.isFinite(d.revision) && Number.isFinite(d.demoAnchorMs);
export const goodMine = (d) => !!d && isList(d.tickets) && isList(d.alerts) && Number.isFinite(d.revision);

export const isOlder = (next, held) =>
  !!held && (next.generation < held.generation || (next.generation === held.generation && next.revision < held.revision));

/* An empty list never wipes a good one. `placesKept` says the places are old. */
export function joinState(next, held) {
  const placesKept = !next.listings.length && !!held?.listings.length;
  return {
    state: {
      ...next,
      listings: placesKept ? held.listings : next.listings,
      sea: next.sea.length || !held ? next.sea : held.sea,
    },
    placesKept,
  };
}
const own = ["tickets", "alerts", "enquiries", "reviews"];
/* Adds this phone's old things to its saved copy. Newer details win. */
export function intoCopy(copy, mine, at) {
  if (!mine || !own.some((k) => mine[k]?.length)) return copy;
  const joined = { at };
  for (const k of own) {
    const all = new Map((copy?.[k] ?? []).map((x) => [x.id, x]));
    for (const x of mine[k] ?? []) all.set(x.id, { ...x, savedAt: at });
    joined[k] = [...all.values()];
  }
  return joined;
}
/* Tickets the server no longer lists go to the saved copy instead of vanishing. */
export function joinMine(next, held, copy, at) {
  const listed = new Set(next.tickets.map((t) => t.id));
  const gone = (held?.tickets ?? []).filter((t) => !listed.has(t.id));
  const kept = gone.length ? intoCopy(copy, { tickets: gone }, at) : copy;
  // A ticket that is listed again does not need its copy.
  if (!kept?.tickets.some((t) => listed.has(t.id))) return { mine: next, copy: kept };
  return { mine: next, copy: { ...kept, tickets: kept.tickets.filter((t) => !listed.has(t.id)) } };
}
