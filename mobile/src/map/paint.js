// Draws src/map/galle.json on a canvas. The whole view is drawn again for every
// small movement, so the map is never grey or half finished.
import L from "leaflet";

const at = 16; // lines are kept in pixels of this zoom, from the north-west corner
const spot = (y, x) => L.CRS.EPSG3857.latLngToPoint(L.latLng(y, x), at);

function unpack(steps) {
  const line = [];
  for (let i = 0, y = 0, x = 0; i < steps.length; i += 2) line.push([(y += steps[i]) / 1e6, (x += steps[i + 1]) / 1e6]);
  return line;
}
/* The straight parts of a street, longest first. A name fits only on these. */
function straights(points) {
  const parts = [];
  let from = 0;
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  for (let i = 1; i < points.length; i++) {
    const next = points[i + 1];
    if (next && Math.abs(Math.sin(angle(points[i], next) - angle(points[from], points[i]))) < 0.16 && points[i].distanceTo(next) > 0) continue;
    const [a, b] = [points[from], points[i]];
    let turn = angle(a, b);
    if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
    parts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, turn, long: a.distanceTo(b) });
    from = i;
  }
  return parts.sort((a, b) => b.long - a.long).slice(0, 2);
}
export function prepare(map) {
  const corner = spot(map.box[2], map.box[1]);
  const place = ([y, x]) => spot(y, x).subtract(corner);
  const shapes = {};
  for (const [name, lines] of Object.entries(map.layers)) {
    const path = (shapes[name] = new Path2D());
    for (const steps of lines)
      unpack(steps).forEach((p, i) => {
        const { x, y } = place(p);
        path[i ? "lineTo" : "moveTo"](x, y);
      });
  }
  return {
    corner, shapes, box: L.latLngBounds([map.box[0], map.box[1]], [map.box[2], map.box[3]]),
    places: map.places.map(([name, rank, y, x]) => ({ name, rank, ...place([y, x]) })),
    streets: map.streets.flatMap(([name, steps]) => straights(unpack(steps).map(place)).map((part) => ({ name, ...part }))).sort((a, b) => b.long - a.long),
  };
}

const names = ["sea", "land", "sand", "green", "building", "road", "casing", "main", "wall", "words", "halo"];
/* The theme's map colours from tokens.css, as plain colours a canvas understands. */
export function colours() {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(names.map((n) => [n, style.getPropertyValue("--map-" + n)]));
}
const between = (n, low, high) => Math.min(high, Math.max(low, n));
const widths = new Map();

/* `left` and `top` are the view's corner in world pixels at `zoom`. */
export function paint(canvas, { shapes, corner, places, streets }, { zoom, left, top, width, height }, colour) {
  const dense = Math.min(devicePixelRatio || 1, 3);
  const [w, h] = [Math.round(width * dense), Math.round(height * dense)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const pen = canvas.getContext("2d", { alpha: false });
  const scale = 2 ** (zoom - at);
  const [dx, dy] = [corner.x * scale - left, corner.y * scale - top];
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = colour.sea;
  pen.fillRect(0, 0, w, h);
  pen.setTransform(dense * scale, 0, 0, dense * scale, dense * dx, dense * dy);
  pen.lineJoin = pen.lineCap = "round";
  const fill = (name, ink) => {
    pen.fillStyle = ink;
    pen.fill(shapes[name], "evenodd");
  };
  const line = (name, ink, size, dash = []) => {
    pen.strokeStyle = ink;
    pen.lineWidth = size / scale;
    pen.setLineDash(dash.map((n) => n / scale));
    pen.stroke(shapes[name]);
  };
  const grow = 1.62 ** (zoom - 15);
  const size = { street: between(3 * grow, 0.8, 15), main: between(5 * grow, 1.8, 19), trunk: between(6.4 * grow, 2.6, 23) };
  fill("land", colour.land);
  fill("sand", colour.sand);
  fill("green", colour.green);
  fill("water", colour.sea);
  line("river", colour.sea, between(3.4 * grow, 1.4, 20));
  fill("pier", colour.building);
  if (zoom > 15.2) fill("building", colour.building);
  if (zoom > 15) line("path", colour.casing, between(1.1 * grow, 1, 2.5), [3, 4]);
  for (const name of ["street", "main", "trunk"]) if (zoom > 14.2 || name !== "street") line(name, colour.casing, size[name] + 1.6);
  line("street", colour.road, size.street);
  line("main", colour.road, size.main);
  line("trunk", colour.main, size.trunk);
  line("wall", colour.wall, between(3 * grow, 2, 9));

  // Words keep the phone's text size.
  pen.setTransform(dense, 0, 0, dense, 0, 0);
  pen.setLineDash([]);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.strokeStyle = colour.halo;
  pen.fillStyle = colour.words;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const used = [];
  const write = (text, x, y, font, turn = 0, room = Infinity) => {
    if (x < -60 || y < -20 || x > width + 60 || y > height + 20) return;
    pen.font = font;
    const key = font + text;
    if (!widths.has(key)) widths.set(key, pen.measureText(text).width);
    const long = widths.get(key);
    if (long > room) return;
    const [halfX, halfY] = [(Math.abs(Math.cos(turn)) * long) / 2 + 8, (Math.abs(Math.sin(turn)) * long) / 2 + 8];
    if (used.some((b) => Math.abs(b.x - x) < b.halfX + halfX && Math.abs(b.y - y) < b.halfY + halfY)) return;
    used.push({ x, y, halfX, halfY });
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.lineWidth = 3.5;
    pen.strokeText(text, 0, 0);
    pen.fillText(text, 0, 0);
    pen.restore();
  };
  if (zoom < 16.4)
    for (const p of places)
      if (p.rank < 3 || zoom > 15)
        write(p.name, p.x * scale + dx, p.y * scale + dy, p.rank === 1 ? `600 ${rem}px "Plus Jakarta Sans Variable"` : `600 ${0.8125 * rem}px "Plus Jakarta Sans Variable"`);
  if (zoom > 15.8)
    for (const s of streets) write(s.name, s.x * scale + dx, s.y * scale + dy, `500 ${0.75 * rem}px "Inter Variable"`, s.turn, s.long * scale - 6);
}
