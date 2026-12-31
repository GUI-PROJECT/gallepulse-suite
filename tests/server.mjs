import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
process.env.GP_TEST_DB = "memory";
const server = await preview({
  configFile: "backend.config.mjs",
  preview: { port: 5181, strictPort: true },
});
const base = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch({ channel: "chrome" });
const staff = await browser.newPage({ reducedMotion: "reduce" }),
  visitor = await browser.newPage({ reducedMotion: "reduce" });
const errors = [];
for (const p of [staff, visitor]) {
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(7000);
}
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const nav = (name) => click(staff.locator("aside"), name);
try {
  await Promise.all([
    staff.goto(base + "/admin"),
    visitor.goto(base + "/web/place/galle-lighthouse"),
  ]);
  await click(staff, "Sign in");
  await staff.getByText("Local server", { exact: true }).waitFor();
  await nav("Demo controls");
  await click(staff, "Reset demo");
  await click(staff, "Reset all windows");
  await click(staff, "Edit Galle Lighthouse");
  await staff.getByLabel("Listing name").fill("Council test beacon");
  await click(staff, "Save draft");
  await staff.locator(".sheet").waitFor({ state: "detached" });
  const view = () => fetch(base + "/api/state").then((r) => r.json());
  const first = await view();
  assert.ok(
    !first.proposals.length &&
      !first.users.length &&
      !first.listings.some((p) => p.name === "Council test beacon"),
  );
  await click(staff, "Edit Council test beacon");
  await click(staff, "Publish");
  await click(staff, "Publish now");
  await visitor
    .getByRole("heading", { name: "Council test beacon", exact: true })
    .waitFor({ timeout: 1000 });
  await staff
    .getByText(/Visitor site updated/)
    .first()
    .waitFor();
  console.log(
    "Independent browser profiles: private draft, publication within 1 s, visitor receipt",
  );
  await click(visitor, "Sign in / Sign up");
  await click(visitor, "New visitor? Sign up");
  await visitor.fill("[name=alias]", "demo_guest");
  await visitor.fill("[name=pin]", "3681");
  await click(visitor, "Create account");
  await visitor.getByText("Welcome, demo_guest").waitFor();
  await nav("Tickets");
  await staff.getByLabel("Sample visitor").selectOption("demo_guest");
  await click(staff, "Issue ticket");
  await visitor.getByText(/T-1004/).waitFor();
  await click(staff, "Simulate scan");
  await visitor
    .locator("article")
    .filter({ hasText: "T-1004" })
    .getByText(/used/)
    .waitFor();
  console.log("Alias selection, issuing a ticket and live check-in passed");
  await nav("Enquiries");
  await visitor.goto(base + "/web/contact");
  for (const [k, v] of Object.entries({
    name: "Sample Guest",
    email: "guest@example.com",
    message: "Server question about local hours",
  }))
    await visitor.locator("main [name=" + k + "]").fill(v);
  await click(visitor, "Save enquiry");
  const item = staff
    .locator("form")
    .filter({ hasText: "Server question about local hours" });
  await item.getByLabel("Sample reply").fill("This is a sample reply");
  await click(item, "Mark handled");
  await staff.getByLabel("Enquiry status").selectOption("handled");
  await item.getByText("This is a sample reply").waitFor();
  await click(visitor, "My profile");
  await visitor.getByText("This is a sample reply").waitFor();
  await nav("Coastal alerts");
  await staff.getByLabel("Risk").first().selectOption("Red");
  await click(staff, "Update reading");
  await staff.getByText(/Rampart Walk suspended/).waitFor();
  assert.equal(
    (await view()).listings.find((p) => p.id === "rampart-walk").status,
    "suspended",
  );
  const response = await fetch(base + "/api/commit", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gp-view": "office" },
    body: JSON.stringify({
      actionId: "stale",
      staff: 0,
      generation: first.generation,
      revision: first.revision,
    }),
  });
  assert.equal(response.status, 409);
  assert.deepEqual(errors, []);
  console.log(
    "Inbox, reply, coastal suspension and stale revision rejection passed",
  );
} finally {
  await browser.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
