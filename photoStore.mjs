import { galleryIds, isUpload } from "./src/photoRefs.js";

// Only accept still WebP frames produced by the editor. Allow the canvas colour profile, but no EXIF, XMP or animation.
function webp(buffer) {
  if (buffer.byteLength < 30 || buffer.byteLength > 1500000) return false;
  const v = new DataView(buffer);
  if (
    v.getUint32(0) !== 0x52494646 ||
    v.getUint32(8) !== 0x57454250 ||
    v.getUint32(4, true) !== buffer.byteLength - 8
  )
    return false;
  let frame = false;
  for (let i = 12; i < buffer.byteLength;) {
    if (i + 8 > buffer.byteLength) return false;
    const kind = v.getUint32(i),
      n = v.getUint32(i + 4, true),
      start = i + 8;
    i = start + n + (n % 2);
    if (i > buffer.byteLength || frame) return false;
    if (kind === 0x56503858) {
      // VP8X
      if (start !== 20 || n !== 10 || v.getUint8(start) & ~48) return false;
      if (
        (v.getUint32(start + 4, true) & 0xffffff) >= 2400 ||
        v.getUint32(start + 6, true) >>> 8 >= 2400
      )
        return false;
    } else if (kind === 0x49434350) {
      // ICCP
      if (
        start !== 38 ||
        n < 128 ||
        n > 65536 ||
        v.getUint32(start + 36) !== 0x61637370
      )
        return false;
    } else if (kind === 0x414c5048) {
      if (!n) return false;
    } // ALPH
    else {
      let w, h;
      if (
        kind === 0x56503820 &&
        n >= 10 &&
        (v.getUint32(start + 2) & 0xffffff) === 0x9d012a
      ) {
        w = v.getUint16(start + 6, true) & 16383;
        h = v.getUint16(start + 8, true) & 16383;
      } else if (kind === 0x5650384c && n >= 5 && v.getUint8(start) === 47) {
        const dims = v.getUint32(start + 1, true);
        w = 1 + (dims & 16383);
        h = 1 + ((dims >>> 14) & 16383);
      } else return false;
      frame = w > 0 && h > 0 && w <= 2400 && h <= 2400;
      if (!frame) return false;
    }
  }
  return frame;
}
const limit = 100 * 1024 * 1024;
export function usage(sql) {
  const [{ used, count }] = sql(
    "SELECT coalesce(sum(length(body)),0) AS used,count(*) AS count FROM pictures",
  );
  return { used, count, limit };
}
export async function photosRequest({
  admin = false,
  changed = () => {},
  request,
  route,
  sql,
  staff,
  read,
  json,
}) {
  if (route === "photos") {
    if (!staff) return json({ error: "Unlock the council office." }, 401);
    if (request.method === "GET")
      return json(
        sql("SELECT id FROM pictures ORDER BY rowid DESC").map((row) => row.id),
      );
    if (
      request.method !== "POST" ||
      request.headers.get("content-type") !== "image/webp"
    )
      return json({ error: "WebP image required." }, 415);
    if (Number(request.headers.get("content-length")) > 1500000)
      return json({ error: "Image too large." }, 413);
    const bytes = await request.arrayBuffer();
    if (!webp(bytes))
      return json({ error: "Invalid or oversized photo." }, 422);
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const id =
      "upload-" +
      Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    if (!sql("SELECT 1 FROM pictures WHERE id=?", id).length) {
      const { used, count } = usage(sql);
      if (used + bytes.byteLength > limit || count >= 500)
        return json(
          {
            error:
              "Library full. Ask an administrator to remove unused uploads.",
          },
          413,
        );
      sql("INSERT INTO pictures(id,body) VALUES(?,?)", id, bytes);
      changed();
    }
    return json({ id });
  }
  if (route === "photos/usage" && staff && request.method === "GET")
    return json(usage(sql));
  const id = route.slice("photos/".length);
  if (request.method === "DELETE" && isUpload(id)) {
    if (!admin)
      return json({ error: "Only administrators can delete uploads." }, 403);
    const data = read();
    if (
      [...data.listings, ...data.proposals].some((p) =>
        galleryIds(p).includes(id),
      )
    )
      return json(
        {
          error:
            "Still in use. Remove it from all saved listings and proposals first.",
        },
        409,
      );
    sql("DELETE FROM pictures WHERE id=?", id);
    changed();
    return json({ ok: true });
  }
  if (
    request.method === "GET" &&
    isUpload(id) &&
    (staff ||
      read().listings.some(
        (p) =>
          ["published", "suspended"].includes(p.status) &&
          galleryIds(p).includes(id),
      ))
  ) {
    const [row] = sql("SELECT body FROM pictures WHERE id=?", id);
    if (row)
      return new Response(row.body, {
        headers: {
          "Content-Type": "image/webp",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      });
  }
  return json({ error: "Photo unavailable." }, 404);
}
