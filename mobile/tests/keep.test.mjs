import { test } from "node:test";
import assert from "node:assert/strict";
import { intoCopy, isOlder, joinMine, joinState } from "../src/data/keep.js";
import { newRequestId } from "../src/data/requestId.js";

const ticket = (id) => ({ id, name: "Walk", status: "active" });
const mine = (...ids) => ({ generation: 0, revision: 1, tickets: ids.map(ticket), alerts: [], enquiries: [], reviews: [] });

test("an empty list never replaces good places or sea levels", () => {
  const held = { listings: [{ id: "a" }], sea: [{ name: "Fort" }] };
  const { state, placesKept } = joinState({ revision: 2, listings: [], sea: [] }, held);
  assert.deepEqual([state.listings, state.sea, state.revision, placesKept], [held.listings, held.sea, 2, true]);
  assert.equal(joinState({ listings: [], sea: [] }, null).placesKept, false);
});
test("tickets the server stops listing move to the saved copy", () => {
  const { copy } = joinMine(mine("T-2"), mine("T-1", "T-2"), null, 50);
  assert.deepEqual(copy.tickets.map((t) => [t.id, t.savedAt]), [["T-1", 50]]);
  assert.equal(joinMine(mine("T-1"), mine("T-2"), copy, 60).copy.tickets.map((t) => t.id).join(), "T-2");
});
test("a saved copy grows and an empty phone makes none", () => {
  const first = intoCopy(null, mine("T-1"), 1);
  assert.deepEqual(intoCopy(first, mine("T-2"), 2).tickets.map((t) => t.id), ["T-1", "T-2"]);
  assert.equal(intoCopy(first, mine(), 2), first);
  assert.equal(intoCopy(null, mine(), 2), null);
});
test("late answers are recognised", () => {
  assert.equal(isOlder({ generation: 1, revision: 4 }, { generation: 1, revision: 5 }), true);
  assert.equal(isOlder({ generation: 2, revision: 1 }, { generation: 1, revision: 5 }), false);
});
test("requestId works where crypto.randomUUID is missing", () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  assert.match(newRequestId(), uuid);
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  const ids = new Set(Array.from({ length: 500 }, newRequestId));
  delete crypto.randomUUID;
  assert.equal(ids.size, 500);
  for (const id of ids) assert.match(id, uuid);
});
