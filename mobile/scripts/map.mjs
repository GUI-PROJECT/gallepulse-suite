// Makes src/map/galle.json, the map the app carries: node scripts/map.mjs
// It asks OpenStreetMap once (Overpass API). Give a saved answer as the first
// argument to use that instead. Data © OpenStreetMap contributors, ODbL.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const wide = [5.98, 80.175, 6.075, 80.285]; // coast, water and main roads: south, west, north, east
const near = [5.99, 80.185, 6.065, 80.275]; // every street. The visitor cannot move outside this.
const fort = [6.0225, 80.2125, 6.0325, 80.2215]; // buildings and the finest lines
const box = (b) => `(${b.join()})`;
const query = `[out:json][timeout:120];(
way["natural"~"^(coastline|water|beach|sand)$"]${box(wide)};
relation["natural"~"^(water|beach)$"]${box(wide)};
way["waterway"~"^(river|canal)$"]${box(wide)};
way["highway"~"^(trunk|primary|secondary|tertiary)(_link)?$"]${box(wide)};
way["highway"~"^(unclassified|residential|living_street|pedestrian|service|track|footway|path|steps)$"]${box(near)};
way["leisure"~"^(park|garden|pitch|stadium|nature_reserve)$"]${box(near)};
way["landuse"~"^(forest|grass|recreation_ground|cemetery)$"]${box(near)};
way["natural"="wood"]${box(near)};
way["barrier"~"^(city_wall|wall)$"]${box(fort)};
relation["historic"="fort"]${box(fort)};
way["man_made"~"^(pier|breakwater)$"]${box(near)};
way["building"]${box(fort)};
node["place"]${box(wide)};
);out geom;`;
const places = { Galle: 1, Unawatuna: 1, Rumassala: 2, Magalle: 2, Kaluwella: 2, Mahamodara: 2, Katugoda: 2, Weliwatta: 2, Karapitiya: 2, Dadalla: 2, "Talbot Town": 3, Talpe: 2, Gintota: 2 };

async function download() {
  const answer = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST", headers: { "User-Agent": "offline-map-build/1.0" }, body: new URLSearchParams({ data: query }),
  });
  if (!answer.ok) throw Error("OpenStreetMap answered " + answer.status);
  return answer.json();
}
const raw = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], "utf8")) : await download();

const inside = ([y, x], [s, w, n, e]) => y >= s && y <= n && x >= w && x <= e;
const metres = ([y, x]) => [y * 110574, x * 110700]; // near enough at 6° north
/* Douglas-Peucker: drops points that nobody could see are missing. */
function simple(line, most) {
  if (line.length < 3) return line;
  const [a, b] = [metres(line[0]), metres(line.at(-1))];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0, at = 0;
  line.forEach((point, i) => {
    const p = metres(point);
    const d = long < 0.01 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / long;
    if (d > far) [far, at] = [d, i];
  });
  return far <= most ? [line[0], line.at(-1)] : [...simple(line.slice(0, at + 1), most).slice(0, -1), ...simple(line.slice(at), most)];
}
const fine = (line) => simple(line, line.some((p) => inside(p, fort)) ? 0.25 : line.some((p) => inside(p, near)) ? 1 : 5);
/* Whole numbers of 1e-6 degrees, each one from the point before it. */
function pack(line) {
  let [y, x] = [0, 0];
  return fine(line).flatMap((p) => {
    const next = p.map((n) => Math.round(n * 1e6));
    const step = [next[0] - y, next[1] - x];
    [y, x] = next;
    return step;
  });
}
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
/* Joins lines that share an end. Lines keep their direction unless `turn` is set. */
function join(lines, turn) {
  const left = lines.map((l) => [...l]), done = [];
  while (left.length) {
    let line = left.pop();
    for (let i = 0; i < left.length; i++) {
      const other = left[i];
      if (same(line.at(-1), other[0])) line = [...line, ...other.slice(1)];
      else if (same(other.at(-1), line[0])) line = [...other, ...line.slice(1)];
      else if (turn && same(line.at(-1), other.at(-1))) line = [...line, ...other.toReversed().slice(1)];
      else if (turn && same(line[0], other[0])) line = [...other.toReversed(), ...line.slice(1)];
      else continue;
      left.splice(i, 1);
      i = -1;
    }
    done.push(line);
  }
  return done;
}
const points = (g) => g.map((p) => [p.lat, p.lon]);
const ways = raw.elements.filter((e) => e.type === "way" && e.geometry).map((e) => ({ tags: e.tags ?? {}, line: points(e.geometry) }));
const relations = raw.elements.filter((e) => e.type === "relation");
const pick = (test) => ways.filter((w) => test(w.tags)).map((w) => w.line);
const closed = (l) => l.length > 3 && same(l[0], l.at(-1));
const rings = (test) => relations.filter((r) => test(r.tags)).flatMap((r) => join(r.members.filter((m) => m.geometry).map((m) => points(m.geometry)), true)).filter(closed);

// Land is on the left of a coastline, so the long line closes through the north.
const coast = join(pick((t) => t.natural === "coastline"));
const main = coast.filter((l) => !closed(l)).sort((a, b) => b.length - a.length)[0];
const seen = main.slice(main.findIndex((p) => inside(p, wide)), main.findLastIndex((p) => inside(p, wide)) + 1);
const [s, w, n, e] = [wide[0] - 0.1, wide[1] - 0.1, wide[2] + 0.1, wide[3] + 0.1];
const land = [[...seen, [seen.at(-1)[0], e], [n, e], [n, w], [seen[0][0], w], seen[0]], ...coast.filter(closed)];

const road = (...kinds) => pick((t) => kinds.includes(t.highway?.replace("_link", "")) && t.area !== "yes");
const green = (t) => ["forest", "grass", "recreation_ground", "cemetery"].includes(t.landuse) || ["park", "garden", "pitch", "stadium", "nature_reserve"].includes(t.leisure) || t.natural === "wood";
const english = (t) => [t["name:en"], t.name].find((name) => /^[A-Za-z][\w .'’-]+$/.test(name ?? ""));
const named = new Map();
for (const { tags, line } of ways)
  if (tags.highway && !/service|path|footway|steps|track/.test(tags.highway) && english(tags)) named.set(english(tags), [...(named.get(english(tags)) ?? []), line]);
const long = (line) => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(...metres(p).map((v, k) => v - metres(line[i])[k])), 0);

const layers = {
  land,
  sand: [...pick((t) => ["beach", "sand"].includes(t.natural)), ...rings((t) => t.natural === "beach")].filter(closed),
  green: pick(green).filter(closed),
  water: [...pick((t) => t.natural === "water"), ...rings((t) => t.natural === "water")].filter(closed),
  river: pick((t) => t.waterway),
  pier: pick((t) => ["pier", "breakwater"].includes(t.man_made)).filter(closed),
  building: pick((t) => t.building).filter((l) => closed(l) && inside(l[0], fort)),
  path: road("footway", "path", "steps", "track"),
  street: road("unclassified", "residential", "living_street", "pedestrian", "service"),
  main: road("secondary", "tertiary"),
  trunk: road("trunk", "primary"),
  wall: [...pick((t) => t.barrier === "city_wall"), ...join(pick((t) => t.barrier === "wall"))],
};
const map = {
  source: "© OpenStreetMap contributors, ODbL 1.0",
  date: raw.osm3s.timestamp_osm_base.slice(0, 10),
  box: near,
  layers: Object.fromEntries(Object.entries(layers).map(([name, lines]) => [name, lines.map(pack)])),
  places: raw.elements.filter((p) => p.type === "node" && places[english(p.tags)]).map((p) => [english(p.tags), places[english(p.tags)], p.lat, p.lon]),
  streets: [...named].flatMap(([name, lines]) => join(lines, true).filter((l) => long(l) > 60).sort((a, b) => long(b) - long(a)).slice(0, 2).map((l) => [name, pack(l)])),
};
const text = JSON.stringify(map);
mkdirSync(new URL("../src/map/", import.meta.url), { recursive: true });
writeFileSync(new URL("../src/map/galle.json", import.meta.url), text + "\n");
console.log(Object.entries(map.layers).map(([name, l]) => `${name} ${l.length}`).join(", "));
console.log(`${map.places.length} places, ${map.streets.length} street names, ${(text.length / 1000).toFixed(0)} kB, OpenStreetMap of ${map.date}`);
