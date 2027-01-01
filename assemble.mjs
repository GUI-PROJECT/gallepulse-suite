import { cpSync, existsSync, rmSync, readFileSync } from "node:fs";
const source = "../gallepulse-admin/.cloud";
for (const name of ["office.html", "index.html", "assets", "office-assets"])
  if (!existsSync(source + "/" + name))
    throw Error("Missing build output " + name);
for (const client of ["web", "admin"]) {
  for (const file of [
    "geo.js",
    "seeds.js",
    "photoRefs.js",
    "photos.json",
    ...(client === "admin" ? ["office.js"] : []),
  ]) {
    const normalize = (path) =>
      readFileSync(path + file, "utf8")
        .replaceAll("\r\n", "\n")
        .replace(' with { type: "json" }', "")
        .replace("visitorData.js", "office.js")
        .split("export const webHref")[0]
        .split(
          client === "web"
            ? "export const galleryIds"
            : "/* end of contract */",
        )[0]
        .trim();
    if (normalize("./src/") !== normalize("../gallepulse-" + client + "/src/"))
      throw Error("Shared contract drift in " + client + "/" + file);
  }
}
rmSync(".cloud", { recursive: true, force: true });
cpSync(source, ".cloud", { recursive: true });
console.log("Web and office assets ready for the shared origin");
