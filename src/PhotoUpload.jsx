import { useEffect, useState } from "react";
import { isUpload, photoURL } from "./photoRefs";

async function encode(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 20000000
  )
    throw Error("Choose a JPEG, PNG or WebP file up to 20 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("This image cannot be decoded.");
  });
  try {
    const canvas = document.createElement("canvas");
    for (const [edge, q] of [
      [2400, 0.91],
      [2048, 0.86],
      [1728, 0.83],
      [1280, 0.8],
    ]) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((done) =>
        canvas.toBlob(done, "image/webp", q),
      );
      if (blob?.type === "image/webp" && blob.size <= 1500000) return blob;
    }
    throw Error("Choose a smaller photo.");
  } finally {
    bitmap.close();
  }
}

export default function PhotoUpload({ gallery, patch, busy, setBusy }) {
  const [library, update] = useState([]),
    [error, fail] = useState(""),
    [message, say] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/photos", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const ids = await r.json();
        update((existing) => [...new Set([...existing, ...ids])]);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          fail("Cannot load saved photos. Reopen the editor to retry.");
      });
    return () => controller.abort();
  }, []);
  async function upload(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (!files.length) return;
    fail("");
    say("");
    if (files.length + gallery.length > 100)
      return fail("A listing can have up to 100 photos.");
    const uploaded = [];
    setBusy(true);
    try {
      for (const file of files) {
        say("Uploading " + (uploaded.length + 1) + " of " + files.length + "…");
        const body = await encode(file);
        const r = await fetch("/api/photos", {
          method: "POST",
          body,
          signal: AbortSignal.timeout(60000),
        });
        if (r.status === 401)
          throw Error("Office access expired. Sign in again.");
        if (!r.ok) throw Error("Photo upload failed. Try again.");
        const { id } = await r.json();
        if (!isUpload(id))
          throw Error("No photo confirmation. Check saved uploads.");
        uploaded.push(id);
        update((old) => [id, ...old.filter((k) => k !== id)]);
      }
      say(
        "Saved to the office library. Publish the listing to update the website.",
      );
    } catch (err) {
      say("");
      fail(err.message);
    } finally {
      if (uploaded.length)
        patch({ images: [...new Set([...uploaded, ...gallery])] });
      setBusy(false);
    }
  }
  return (
    <div className="wide">
      <label>
        Upload photos
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={busy}
          onChange={upload}
        />
      </label>
      <small>
        JPEG, PNG or WebP up to 20 MB each. The first upload becomes the cover.
        Only upload images you have permission to share.
      </small>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {!!library.length && (
        <details>
          <summary>Saved uploads ({library.length})</summary>
          <small>
            Removing a photo from a listing keeps it in the office library.
          </small>
          <div className="gallerySelect">
            {library.map((id, i) => (
              <button
                key={id}
                type="button"
                disabled={busy}
                aria-pressed={gallery.includes(id)}
                onClick={() =>
                  patch({
                    images: gallery.includes(id)
                      ? gallery.filter((v) => v !== id)
                      : [...gallery, id],
                  })
                }
              >
                <img
                  loading="lazy"
                  src={photoURL(id)}
                  alt={"Saved upload " + (i + 1)}
                />
                {gallery.includes(id) && <span>{gallery.indexOf(id) + 1}</span>}
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
