// Tickets, the QR code and the real Admin check-in, on a copy of the local data.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { start, tab } from "./browser.mjs";
import { localBackend, ready, relay } from "./local.mjs";

const skip = !ready && "no Web build";
const id = "rampart-walk";
let app, desk, admin;
before(async () => {
  if (skip) return;
  [app, desk] = await Promise.all([start(), localBackend((d) => {
    const event = d.listings.find((p) => p.id === id);
    Object.assign(event, { status: "published", capacity: 400, sea: "" });
    for (const k of ["off", "stop"]) d.listings.push({ ...event, id: k, name: "Event " + k, area: "Hall " + k });
  })]);
  admin = await app.page({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
  await admin.goto(desk.url + "/admin");
  await admin.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await admin.getByText("Local server", { exact: true }).waitFor();
});
after(async () => { await app?.stop(); await desk?.stop(); });
const menu = (name) => admin.locator("aside").getByRole("button", { name, exact: true }).click();
// One Admin window, so the tests take turns.
let turn = Promise.resolve();
const alone = (work) => (turn = turn.catch(() => {}).then(work));
const checkIn = (text) => alone(async () => {
  const said = [];
  await menu("Tickets");
  await admin.locator("button.line", { hasText: text.split(":").pop() }).waitFor();
  const used = admin.locator("button.line", { hasText: text.split(":").pop() }).getByText("used");
  // Admin refuses to save over a booking that arrived in the same moment. Staff press again.
  for (let i = 0; i < 4 && !(await used.count()); i++) {
    await admin.getByLabel("Ticket code").fill(text);
    await admin.getByRole("button", { name: "Check in", exact: true }).click();
    await used.waitFor({ timeout: 2500 }).catch(async () => said.push(await admin.locator("[role=alert], [role=status], .toast").allInnerTexts()));
  }
  if (said.length) console.log("# Admin said: " + JSON.stringify(said));
  await used.waitFor();
});
async function withTicket(t, name, theme = "day", event = id) {
  const line = await relay(desk);
  const page = await app.page({ deviceScaleFactor: 2 });
  page.setDefaultTimeout(30000);
  await page.addInitScript(([u, c]) => { localStorage.setItem("CapacitorStorage.server", u); localStorage.setItem("gallepulse.mobile.theme", c); }, [line.url, theme]);
  await page.goto(app.base + "/place/" + event, { timeout: 45000 });
  await page.getByRole("button", { name: "Book", exact: true }).click();
  await page.getByRole("button", { name: /^Next/ }).click();
  await page.getByLabel("Name for the ticket").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Book", exact: true }).click();
  await page.getByRole("dialog", { name: "Your ticket" }).getByRole("button", { name: "Show QR" }).click();
  await page.locator(".qr svg").waitFor();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  t.after(async () => { await page.context().close().catch(() => {}); await line.stop(); });
  return { page, line, ticket: desk.tickets(name)[0] };
}
/* Reads the squares only from the pixels of a screenshot. With GP_SHOTS set, the
   screenshots are also kept there for another decoder. */
async function pixels(page) {
  const shot = (await page.screenshot()).toString("base64");
  const box = await page.locator(".qr svg").boundingBox();
  const seen = await page.evaluate(async ([png, box, scale]) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const c = document.createElement("canvas");
    [c.width, c.height] = [image.width, image.height];
    const pen = c.getContext("2d");
    pen.drawImage(image, 0, 0);
    const at = (x, y) => [...pen.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data].slice(0, 3).join();
    const unit = box.width / 33, colours = new Set();
    const rows = Array.from({ length: 33 }, (_, y) => Array.from({ length: 33 }, (_, x) => {
      const colour = at(box.x + (x + 0.5) * unit, box.y + (y + 0.5) * unit);
      colours.add(colour);
      return colour === "0,0,0" ? 1 : 0;
    }));
    const all = pen.getImageData(box.x * scale, box.y * scale, box.width * scale, box.height * scale).data;
    for (let i = 0; i < all.length; i += 4) colours.add([all[i], all[i + 1], all[i + 2]].join());
    return { rows, colours: [...colours].sort() };
  }, [shot, box, 2]);
  return { ...seen, box, shot };
}
/* A small decoder for the codes this app makes: version 2, level Q, one block. */
function decode(rows) {
  const n = 25, m = rows.slice(4, 29).map((r) => r.slice(4, 29));
  const format = [0, 1, 2, 3, 4, 5, 7, 8].map((x) => m[8][x]).concat([7, 5, 4, 3, 2, 1, 0].map((y) => m[y][8]));
  const bits = format.map((b, i) => b ^ +"101010000010010"[i]);
  assert.equal(bits.slice(0, 2).join(""), "11", "error correction level Q, a quarter may be damaged");
  const mask = parseInt(bits.slice(2, 5).join(""), 2);
  const flip = [(y, x) => (y + x) % 2, (y) => y % 2, (_, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2, (y, x) => ((y * x) % 2) + ((y * x) % 3), (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2, (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2][mask];
  const fixed = (y, x) => (y < 9 && x < 9) || (y < 9 && x >= n - 8) || (y >= n - 8 && x < 9) || y === 6 || x === 6 || (y >= 16 && y <= 20 && x >= 16 && x <= 20);
  const stream = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < n; i++) for (const x of [right, right - 1]) {
      const y = up ? n - 1 - i : i;
      if (!fixed(y, x)) stream.push(m[y][x] ^ (flip(y, x) === 0 ? 1 : 0));
    }
  }
  let at = 0;
  const take = (k) => parseInt(stream.slice(at, (at += k)).join(""), 2);
  const letters = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
  let text = "";
  for (let mode; (mode = take(4)); ) {
    if (mode === 2) {
      let left = take(9);
      for (; left > 1; left -= 2) { const v = take(11); text += letters[Math.floor(v / 45)] + letters[v % 45]; }
      if (left) text += letters[take(6)];
    } else if (mode === 4) {
      for (let left = take(8); left > 0; left--) text += String.fromCharCode(take(8));
    } else throw Error("Unknown part in the code: " + mode);
  }
  return text;
}

describe("wallet", { skip, concurrency: 3 }, () => {
for (const theme of ["day", "night"])
  test(`${theme}: the QR is large, pure black on white, and Admin accepts what it says`, async (t) => {
    const { page, ticket } = await withTicket(t, "Scan " + theme, theme);
    await page.getByText("Ready to use").waitFor();
    await page.waitForTimeout(400);
    const { rows, colours, box, shot } = await pixels(page);
    assert.deepEqual(colours, ["0,0,0", "255,255,255"], "no third colour, not even at the edges");
    assert.ok((box.width * 25) / 33 >= 240, `the code is ${(box.width * 25) / 33} px wide`);
    for (let i = 0; i < 33; i++) for (const k of [0, 1, 2, 3, 29, 30, 31, 32]) assert.ok(!rows[i][k] && !rows[k][i], "4 white squares on every side");
    const text = decode(rows);
    assert.equal(text, "GALLEPULSE:TICKET:" + ticket.id);
    if (process.env.GP_SHOTS) writeFileSync(`${process.env.GP_SHOTS}/qr-${theme}-${ticket.id}.png`, Buffer.from(shot, "base64"));
    await checkIn(text);
    await page.getByText("Used at 16:10").waitFor();
    assert.equal(desk.tickets("Scan " + theme)[0].status, "used");
    assert.equal(await page.locator(".qr.off svg").evaluate((s) => +getComputedStyle(s).opacity < 0.2), true);
  });
test("the app is closed, and opens offline with the ticket and its QR", async (t) => {
  const { page, line, ticket } = await withTicket(t, "Offline");
  // An empty answer and a failed one: the ticket stays.
  for (const mode of ["empty", "fail"]) {
    line.my = mode;
    desk.edit(() => {});
    await page.reload();
    await tab(page, "My Trip");
    await page.getByRole("button", { name: new RegExp("Show QR.*" + ticket.id) }).first().waitFor();
    if (mode === "fail") await page.getByText(/^Saved copy\. Last checked \d\d:\d\d$/).waitFor();
    line.my = "ok";
    await page.reload();
    await tab(page, "My Trip");
    await page.getByText("Ready to use").waitFor();
  }
  const context = page.context();
  await page.close();
  line.cut();
  const again = await context.newPage();
  again.setDefaultTimeout(30000);
  await again.addInitScript((u) => localStorage.setItem("CapacitorStorage.server", u), line.url);
  await again.goto(app.base + "/");
  await tab(again, "My Trip");
  await again.getByText(/^Saved copy\. Last checked \d\d:\d\d$/).waitFor();
  await again.getByRole("button", { name: /Show QR/ }).click();
  await again.getByText(/^Saved copy\. Last checked \d\d:\d\d$/).waitFor();
  await again.waitForTimeout(400);
  await again.evaluate(() => (document.querySelector("main").scrollTop = 0));
  assert.equal(decode((await pixels(again)).rows), "GALLEPULSE:TICKET:" + ticket.id);
  await tab(again, "Map");
  await again.locator(".pin").first().waitFor();
});
test("Admin suspends and cancels events while their QR codes are open", async (t) => {
  const [stop, off] = await Promise.all([withTicket(t, "Stop", "day", "stop"), withTicket(t, "Off", "night", "off")]);
  for (const [which, action, words] of [[stop, "Suspend", "Event suspended"], [off, "Cancel", "Event cancelled"]]) {
    await alone(async () => {
      await menu("Events");
      await admin.locator("tr").filter({ hasText: which === stop ? "Event stop" : "Event off" }).getByRole("button", { name: action, exact: true }).click();
      await admin.getByRole("button", { name: "Apply change" }).click();
    });
    await which.page.locator(".qr.off").getByText(words).waitFor();
  }
});
});
