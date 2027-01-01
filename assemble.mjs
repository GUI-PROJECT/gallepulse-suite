import { cpSync, existsSync, rmSync, readFileSync } from "node:fs";
const source = "../gallepulse-admin/.cloud";
for (const name of ["office.html", "index.html", "assets", "office-assets"])
  if (!existsSync(source + "/" + name))
    throw Error("Missing build output " + name);
for (const name of ["office.js", "seeds.js", "photos.json"]) {
  const canonical = readFileSync("./src/" + name, "utf8").replaceAll(
    "\r\n",
    "\n",
  );
  const client = readFileSync(
    "../gallepulse-admin/src/" + name,
    "utf8",
  ).replaceAll("\r\n", "\n");
  if (canonical !== client)
    throw Error("Check shared demo data before deploying: " + name);
}
rmSync(".cloud", { recursive: true, force: true });
cpSync(source, ".cloud", { recursive: true });
console.log("Web and office assets ready for the shared origin");
