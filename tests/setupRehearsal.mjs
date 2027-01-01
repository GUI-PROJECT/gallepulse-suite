import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
const dir = ".test/audit/";
mkdirSync(dir, { recursive: true });
const key = () => randomBytes(32).toString("hex");
const admin = key(),
  editor = key();
const files = {
  devkey: admin,
  editor,
  ".env": "ADMIN_KEY=" + admin + "\nEDITOR_KEY=" + editor + "\n",
};
if (Object.keys(files).some((name) => existsSync(dir + name)))
  throw Error(
    "Rehearsal credentials already exist. Reuse them or choose a fresh workspace.",
  );
for (const [name, value] of Object.entries(files))
  writeFileSync(dir + name, value, { flag: "wx", mode: 0o600 });
