import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const url = process.argv[2] || "http://127.0.0.1:5176/web";
try {
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(4500);
  const tap = (selector) => p.locator(selector).first().tap();
  const btn = (name) =>
    p.getByRole("button", { name, exact: true }).first().tap();
  const shot = (name) =>
    p.screenshot({ path: "review/visitor-" + name + ".jpg", quality: 92 });
  await p.goto(url + "/food");
  await p.locator(".card").first().waitFor();
  await shot("food");
  await tap(".save");
  async function account() {
    await tap(".hamb");
    await tap("nav .mobileExtra");
  }
  await account();
  await btn("New visitor? Sign up");
  await shot("signup");
  async function fill(pin) {
    await p.fill("[name=alias]", "coast");
    await p.fill("[name=pin]", pin);
    await tap(".visitor .primary");
  }
  await fill("3681");
  await p.getByText("Welcome, coast").waitFor();
  await btn("Close");
  await p.getByLabel("Saved places, 0").waitFor();
  await tap(".card a");
  await btn("Add to trip");
  await btn("Back");
  await p.waitForFunction(
    () => document.activeElement.closest(".card") !== null,
  );
  await account();
  await btn("Sign out");
  await p.getByLabel("Saved places, 1").waitFor();
  await account();
  await fill("0000");
  await p.locator(".visitor [role=alert]").waitFor();
  await fill("3681");
  await btn("My trip");
  await p.locator(".stop").first().waitFor();
  await btn("Close");
  await tap(".hamb");
  await btn("Ask Galle");
  await btn("Vegetarian food open now");
  await shot("guide");
  await btn("Open restaurants");
  await p.waitForURL(/diet=vegetarian/);
  assert.equal(await p.locator(".card").count(), 2);
  await p.goto(url + "/contact");
  await btn("Save enquiry");
  assert.equal(await p.locator("small[role=alert]").count(), 3);
  await p.fill("[name=name]", "visitor");
  await p.fill("[name=email]", "demo@example.com");
  await p.fill("textarea", "A sample question about food");
  await btn("Save enquiry");
  await account();
  await p.getByText("A sample question about food").waitFor();
  const desk = await ctx.newPage();
  await desk.goto(url + "/food");
  await desk.evaluate(async () => {
    const { readInbox, replyToEnquiry } = await import("/src/enquiries.js");
    replyToEnquiry(readInbox()[0].id, "Example response");
  });
  await p.getByText(/Example response/).waitFor({ timeout: 1000 });
  await desk.close();
  await p.goto(url);
  await p.locator(".quick").waitFor();
  for (const w of [320, 360, 390, 768, 821, 844, 960, 1024, 1280]) {
    await p.setViewportSize({ width: w, height: w === 320 ? 568 : 780 });
    await p.waitForTimeout(200);
    const size = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      document.querySelector(".actions").getBoundingClientRect().right,
      document.querySelector(".bar").scrollWidth,
    ]);
    console.log(w, size);
    await shot("home" + w);
    assert.ok(size[0] <= w && size[1] <= w);
  }
  await p.setViewportSize({ width: 320, height: 568 });
  await tap(".hamb");
  await btn("Ask Galle");
  await p.setViewportSize({ width: 320, height: 340 });
  await p.fill("[name=question]", "Where is the lighthouse?");
  await btn("Send question");
  await p
    .locator(".conversation")
    .getByText("Galle Lighthouse", { exact: true })
    .waitFor();
  await shot("compact");
  assert.ok(
    await p.evaluate(
      () =>
        document.querySelector(".guide form").getBoundingClientRect().bottom <=
        innerHeight,
    ),
  );
  await btn("Close");
  const editor = await ctx.newPage();
  await editor.goto(url + "/food");
  await p.goto(url + "/food");
  await editor.evaluate(async () => {
    const { updateCatalog } = await import("/src/data.js");
    await updateCatalog((d) =>
      d.listings.unshift({
        ...d.listings.find((v) => v.type === "food"),
        id: "cafe-test",
        name: "Test Café",
        status: "draft",
      }),
    );
  });
  assert.equal(await p.getByText("Test Café").count(), 0);
  async function status(value) {
    await editor.evaluate(async (value) => {
      const { updateCatalog } = await import("/src/data.js");
      await updateCatalog((d) => {
        d.listings[0].status = value;
      });
    }, value);
  }
  await editor.evaluate(async () => {
    const { updateCatalog } = await import("/src/data.js");
    await updateCatalog((d) => {
      d.time = "22:30";
      d.coast[0] = "High tide";
      d.origin = { x: 50, y: 50 };
    });
  });
  await p.getByText(/22:30/).waitFor({ timeout: 1000 });
  await status("published");
  await p.getByText("Test Café").waitFor({ timeout: 1000 });
  await p.getByText("Test Café").click();
  await p.locator(".detail").waitFor();
  await status("hidden");
  await p.getByText("Place unavailable").waitFor({ timeout: 1000 });
  await editor.evaluate(async () => {
    const { resetCatalog } = await import("/src/data.js");
    await resetCatalog();
  });
  assert.deepEqual(errors, []);
  console.log("Visitor tests passed");
} finally {
  await browser.close();
}
