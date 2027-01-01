import { test } from "node:test";
import assert from "node:assert/strict";
import { exact, finder, limit, problemOf, quick, slowAfter } from "../src/data/position.js";
import { isRough } from "../src/data/distance.js";

const both = { location: "granted", coarseLocation: "granted" };
const spot = (accuracy = 20) => ({ timestamp: 1234, coords: { latitude: 6.03, longitude: 80.21, accuracy } });
const error = (code) => Object.assign(new Error("x"), { code });
const gloc = (n) => "OS-PLUG-GLOC-" + String(n).padStart(4, "0");
const never = () => new Promise(() => {});
/* Each answer is a position, an error, or a function that returns a promise. */
function fake(answers, permission = both) {
  const calls = [];
  const plugin = {
    asked: 0,
    async requestPermissions() {
      plugin.asked++;
      if (permission instanceof Error) throw permission;
      return typeof permission === "function" ? permission() : permission;
    },
    async getCurrentPosition(options) {
      const answer = answers[calls.push(options) - 1];
      if (answer instanceof Error) throw answer;
      return typeof answer === "function" ? answer() : answer;
    },
  };
  return { plugin, calls, find: finder(plugin, () => true) };
}
const problem = (search) => search.result.then(() => "found", problemOf);
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const clock = (t) => t.mock.timers.enable({ apis: ["setTimeout"] });

test("the two tries have the agreed options", () => {
  assert.deepEqual(quick, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000, enableLocationFallback: true });
  assert.deepEqual(exact, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000, enableLocationFallback: true });
});
test("quick success makes one call and returns accuracy and time", async () => {
  const { find, calls } = fake([spot()]);
  assert.deepEqual(await find().result, { coords: [6.03, 80.21], accuracy: 20, at: 1234 });
  assert.deepEqual(calls, [quick]);
});
test("a timeout or no position leads to one exact try", async () => {
  for (const code of [gloc(10), gloc(2), 2, 3]) {
    const { find, calls } = fake([error(code), spot(8)]);
    assert.equal((await find().result).accuracy, 8);
    assert.deepEqual(calls, [quick, exact]);
  }
});
test("when both tries fail it stops, and a new search can start", async () => {
  const { find, calls } = fake([error(gloc(10)), error(gloc(10)), spot()]);
  assert.equal(await problem(find()), "failed");
  assert.equal(calls.length, 2);
  assert.equal(await problem(find()), "found");
});
test("refused or turned off makes no second call, each with its own message", async () => {
  for (const [code, name] of [[gloc(3), "denied"], [1, "denied"], [gloc(7), "disabled"], [gloc(9), "declined"], [gloc(17), "offline"]]) {
    const { find, calls } = fake([error(code), spot()]);
    assert.equal(await problem(find()), name);
    assert.equal(calls.length, 1);
  }
  const refused = fake([spot()], { location: "denied", coarseLocation: "denied" });
  assert.equal(await problem(refused.find()), "denied");
  const off = fake([spot()], error(gloc(7)));
  assert.equal(await problem(off.find()), "disabled");
  assert.equal(refused.calls.length + off.calls.length, 0);
});
test("approximate only makes one try, never with high accuracy", async () => {
  const only = { location: "denied", coarseLocation: "granted" };
  const normal = fake([error(gloc(10)), spot()], only);
  assert.equal(await problem(normal.find()), "failed");
  assert.deepEqual(normal.calls, [quick]);
  const own = fake([spot()], only);
  await own.find([{ ...exact, maximumAge: 0 }]).result;
  assert.deepEqual(own.calls, [{ ...exact, maximumAge: 0, enableHighAccuracy: false }]);
});
test("two screens share one request, but other options never do", async () => {
  let give;
  const { plugin, find, calls } = fake([() => new Promise((ok) => (give = ok)), spot(5)]);
  const [a, b] = [find(), find()];
  const fresh = find([{ ...exact, maximumAge: 0 }]);
  await settle();
  give(spot(30));
  assert.deepEqual([(await a.result).accuracy, (await b.result).accuracy, (await fresh.result).accuracy], [30, 30, 5]);
  assert.deepEqual([calls.length, plugin.asked], [2, 2]);
  assert.equal(calls[1].maximumAge, 0);
});
test("after Cancel a late answer is ignored and no second try starts", async () => {
  let fail;
  const { find, calls } = fake([() => new Promise((_, no) => (fail = no)), spot()]);
  const search = find();
  const end = problem(search);
  await settle();
  search.cancel();
  assert.equal(await end, "cancelled");
  fail(error(gloc(10)));
  await settle();
  assert.equal(calls.length, 1);
  assert.equal(await problem(find()), "found");
});
test("Cancel during the permission question never reads a position", async () => {
  let allow;
  const { find, calls } = fake([spot()], () => new Promise((ok) => (allow = ok)));
  const search = find();
  const end = problem(search);
  search.cancel();
  assert.equal(await end, "cancelled");
  allow(both);
  await settle();
  assert.equal(calls.length, 0);
});
test("the timers start after permission, and the safety limit always ends it", async (t) => {
  clock(t);
  let allow;
  let slow = 0;
  let end;
  const { find, calls } = fake([never], () => new Promise((ok) => (allow = ok)));
  problem(find(undefined, () => slow++)).then((p) => (end = p));
  await settle();
  t.mock.timers.tick(limit * 2);
  await settle();
  assert.deepEqual([slow, end], [0, undefined]);
  allow(both);
  await settle();
  t.mock.timers.tick(slowAfter);
  assert.equal(slow, 1);
  t.mock.timers.tick(limit - slowAfter - 1);
  await settle();
  assert.equal(end, undefined);
  t.mock.timers.tick(1);
  await settle();
  assert.deepEqual([end, calls.length], ["failed", 1]);
});
test("a position worse than 500 m, or of unknown accuracy, is rough", async () => {
  assert.deepEqual([20, 500, 501, 3000].map(isRough), [false, false, true, true]);
  const { find } = fake([{ timestamp: 1, coords: { latitude: 6, longitude: 80 } }]);
  assert.ok(isRough((await find().result).accuracy));
});
