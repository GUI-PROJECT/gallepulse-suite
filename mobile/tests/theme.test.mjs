import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { themeFor } from "../src/theme/rule.js";

const galle = (time) => Date.parse(`2027-01-01T${time}+05:30`);
test("Auto changes at 06:00 and 18:00 in Galle", () => {
  assert.equal(themeFor("auto", galle("05:59:59")), "night");
  assert.equal(themeFor("auto", galle("06:00:00")), "day");
  assert.equal(themeFor("auto", galle("17:59:59")), "day");
  assert.equal(themeFor("auto", galle("18:00:00")), "night");
  assert.equal(themeFor(null, galle("00:10:00")), "night");
});
test("a chosen theme ignores the clock", () => {
  assert.equal(themeFor("day", galle("23:00:00")), "day");
  assert.equal(themeFor("night", galle("12:00:00")), "night");
});
test("the phone's time zone changes nothing", () => {
  const rule = new URL("../src/theme/rule.js", import.meta.url).href;
  for (const TZ of ["America/Los_Angeles", "Pacific/Auckland"])
    assert.equal(
      execFileSync(process.execPath, ["--input-type=module", "-e",
        `import { themeFor } from "${rule}"; console.log(themeFor("auto", ${galle("18:00:00")}), themeFor("auto", ${galle("06:00:00")}))`,
      ], { env: { ...process.env, TZ }, encoding: "utf8" }).trim(),
      "night day",
    );
});
