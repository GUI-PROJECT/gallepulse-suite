import { confirmOffice } from "./officeConfirm";
import { useState } from "react";
import { ArrowUpRight, Check, MapPin, Star, Trash2 } from "lucide-react";
import PhotoUpload from "./PhotoUpload";
import { photoURL, photoLabel } from "./photoRefs";
import { hosted, categories, demo, places, cost } from "./data";
import { assets, validPoint, webHref } from "./geo";
import AreaMap, { LocationLink } from "./AreaMap";
import photos from "./photos.json";
import { now, stamp, validateEvent, spots } from "./office";

export const publicItem = (p) => ["published", "suspended"].includes(p.status);
export function fresh(type) {
  return {
    id: crypto.randomUUID(),
    type,
    name: "",
    area: "",
    tags: "",
    price: "Free",
    hours: "09–18",
    img: { food: 66, hotels: 82, beaches: 54, events: 11 }[type] || 32,
    other: 36,
    x: 50,
    y: 50,
    description: "",
    status: "draft",
    rev: 0,
    room: "Double",
    available: true,
    date: stamp(now(demo)).slice(0, 10),
    slots: ["17:00"],
    duration: 45,
    capacity: 20,
    sea: "",
    spectator: false,
  };
}
export function statusChange(d, p, status) {
  const row = d.listings.find((v) => v.id === p.id);
  if (!row || row.rev !== p.rev)
    throw Error("Listing changed. Reopen it before continuing.");
  if (status === "published" && row.type === "events")
    validateEvent(d, { ...row, status });
  if (
    ["archived", "hidden"].includes(status) &&
    d.tickets.some(
      (t) =>
        t.eventId === row.id && t.status === "active" && t.expiresAt > now(d),
    )
  )
    throw Error("Cancel the event first to invalidate outstanding passes.");
  if (status === "cancelled")
    d.tickets.forEach((t) => {
      if (t.eventId === row.id && t.status === "active") t.status = "cancelled";
    });
  d.proposals = d.proposals.filter((v) => v.id !== row.id);
  row.status = status;
  row.rev++;
}
export default function Listing({ original, admin, save, close, remove }) {
  const [p, set] = useState(original),
    [errors, fail] = useState({}),
    [temp, preview] = useState([]);
  const patch = (obj) => set((old) => ({ ...old, ...obj }));
  const event = p.type === "events",
    existing = demo.listings.find((i) => i.id === p.id),
    locked = !!existing,
    listed = existing && publicItem(existing);
  const [uploading, setUploading] = useState(false);
  const gallery = [...new Set(p.images || [p.img, p.other])];
  const [photoQuery, filterPhotos] = useState("");
  const details =
    p.type === "food"
      ? [p.cuisine, p.menuHighlights, p.dietary]
      : p.type === "hotels"
        ? [p.hotelStars && p.hotelStars + " stars", p.facilities]
        : [];
  const extra = details.filter(Boolean).join(" · ");
  const tags = [p.keywords ?? p.tags, extra].filter(Boolean).join(" · ");
  function field(k, label, opts = {}) {
    return (
      <label>
        {label}
        <input
          value={p[k] ?? ""}
          onChange={(e) => patch({ [k]: e.target.value })}
          {...opts}
        />
        {errors[k] && <small role="alert">{errors[k]}</small>}
      </label>
    );
  }
  function locate(coords) {
    patch({
      coords,
      precision: "Staff pin",
      x: Math.round(((coords[1] - 80.195) / 0.07) * 100),
      y: Math.round(((6.052 - coords[0]) / 0.054) * 100),
    });
  }
  async function submit(action) {
    if (uploading) return;
    const err = {};
    if (p.sampleEmail && !/^[a-z0-9._+-]+@example\.com$/i.test(p.sampleEmail))
      err.sampleEmail = "Use a fictional address ending in @example.com.";
    if (!p.name.trim()) err.name = "Enter a name.";
    if (!p.area.trim()) err.area = "Enter an area or venue.";
    if (!p.description.trim()) err.description = "Describe this listing.";
    if (!/^(Free|\d+|\d{1,3}(,\d{3})+)$/i.test(p.price.trim()))
      err.price = "Enter a whole amount or Free.";
    if (gallery.length > 100) err.images = "Choose up to 100 photos.";
    if (!gallery.length) err.images = "Choose a cover image.";
    if (!validPoint(p.coords) && p.id !== "lloyd-tower")
      err.coords = "Select a pin inside the Galle map.";
    const hours = p.hours.replaceAll("-", "–").replaceAll(" ", "");
    if (
      !event &&
      !/^([01]\d|2[0-3])(:[0-5]\d)?–(([01]\d|2[0-3])(:[0-5]\d)?|24(:00)?)$/.test(
        hours,
      )
    )
      err.hours = "Use 09:00–18:00.";
    if (
      event &&
      (!p.date || p.slots.some((s) => !s) || +p.duration < 1 || +p.capacity < 1)
    )
      err.event = "Choose a date, time, duration and capacity.";
    fail(err);
    if (Object.keys(err).length) {
      requestAnimationFrame(() => {
        const first = document.querySelector(".sheet .editGrid [role=alert]");
        first?.scrollIntoView({ block: "center" });
        first
          ?.closest("label")
          ?.querySelector("input,textarea")
          ?.focus({ preventScroll: true });
      });
      return;
    }
    if (
      action === "published" &&
      !(await confirmOffice(
        "Publish " + p.name + " to the visitor website?",
        "Publish now",
      ))
    )
      return;
    const slots = event ? [...p.slots].sort() : undefined;
    const price = Number(p.price.replaceAll(",", "")) || 0;
    const record = {
      ...p,
      keywords: p.keywords ?? p.tags,
      tags,
      slots,
      price: price ? price.toLocaleString("en-US") : "Free",
      hours: event ? slots.join(" & ") : hours,
      capacity: +p.capacity,
      duration: +p.duration,
      img: gallery[0],
      other: gallery[1] ?? gallery[0],
      images: gallery,
      status: action,
      name: p.name.trim(),
      area: p.area.trim(),
    };
    save(
      action + " · " + p.name,
      (d) => {
        const old = d.listings.find((v) => v.id === p.id);
        if ((old?.rev || 0) !== p.rev)
          throw Error(
            "This listing changed. Reopen it to see the latest version.",
          );
        if (event) validateEvent(d, record);
        d.proposals = d.proposals.filter((v) => v.id !== p.id);
        if (action !== "published" && old && old.status !== "draft") {
          old.rev++;
          record.rev = old.rev;
          d.proposals.unshift(record);
          return;
        }
        if (action === "published") {
          record.isNew = !old || !publicItem(old) || !!old.isNew;
          record.publishedAt = now(d);
        }
        record.rev++;
        if (old) Object.assign(old, record);
        else d.listings.unshift(record);
      },
      action === "published",
    ).then((ok) => {
      if (ok) close();
    });
  }
  return (
    <div className="editGrid">
      <div className="fields">
        {field("name", event ? "Event name" : "Listing name", {
          maxLength: 70,
        })}
        <label>
          Category
          <select
            value={p.type}
            disabled={locked}
            onChange={(e) => patch({ type: e.target.value })}
          >
            {Object.entries(categories).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        {field("area", event ? "Venue" : "Area or address", { maxLength: 80 })}
        {field(
          "price",
          p.type === "hotels" ? "Nightly rate (LKR)" : "Price (LKR or Free)",
        )}
        {!event && field("hours", "Opening hours")}
        {field("keywords", "Additional tags", {
          value: p.keywords ?? p.tags,
          maxLength: 160,
        })}
        {p.type === "food" && (
          <>
            {field("cuisine", "Cuisine", { maxLength: 70 })}
            {field("menuHighlights", "Menu highlights", { maxLength: 150 })}
            {field("dietary", "Dietary options", { maxLength: 100 })}
          </>
        )}
        {["hotels", "food"].includes(p.type) &&
          field("sampleEmail", "Sample contact", {
            placeholder: "office@example.com",
            maxLength: 80,
          })}
        {p.type === "hotels" && (
          <>
            <label>
              Hotel classification
              <select
                value={p.hotelStars || ""}
                onChange={(e) => patch({ hotelStars: e.target.value })}
              >
                <option value="">Unclassified</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} star
                  </option>
                ))}
              </select>
            </label>
            {field("facilities", "Facilities", { maxLength: 170 })}
            {field("room", "Room type")}
            <label className="tick">
              <input
                type="checkbox"
                checked={p.available}
                onChange={(e) => patch({ available: e.target.checked })}
              />
              Available
            </label>
          </>
        )}
        <label className="wide">
          Description
          <textarea
            rows="3"
            maxLength="600"
            value={p.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
          {errors.description && (
            <small role="alert">{errors.description}</small>
          )}
        </label>
        {event && (
          <>
            {field("date", "Date", { type: "date" })}
            {field("duration", "Minutes per slot", { type: "number", min: 1 })}
            {field("capacity", "Seats per slot", { type: "number", min: 1 })}
            <label>
              Coastal zone
              <select
                value={p.sea}
                onChange={(e) => patch({ sea: e.target.value })}
              >
                <option value="">Inland</option>
                {spots.map((s, i) => (
                  <option value={i} key={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            {p.slots.map((slot, i) => (
              <label key={i}>
                Slot {i + 1}
                <div className="tools">
                  <input
                    aria-label={"Start " + (i + 1)}
                    type="time"
                    value={slot}
                    onChange={(e) =>
                      patch({
                        slots: p.slots.map((s, j) =>
                          i === j ? e.target.value : s,
                        ),
                      })
                    }
                  />
                  {p.slots.length > 1 && (
                    <button
                      aria-label="Remove slot"
                      onClick={() =>
                        patch({ slots: p.slots.filter((_, j) => j !== i) })
                      }
                    >
                      ×
                    </button>
                  )}
                </div>
              </label>
            ))}
            <button onClick={() => patch({ slots: [...p.slots, ""] })}>
              + Time slot
            </button>
            <label className="tick">
              <input
                type="checkbox"
                checked={p.spectator}
                disabled={p.id === "flag-rock-jumpers"}
                onChange={(e) => patch({ spectator: e.target.checked })}
              />
              Spectators only
            </label>
            {errors.event && <small role="alert">{errors.event}</small>}
          </>
        )}
        {admin && (
          <label className="tick">
            <input
              type="checkbox"
              checked={p.featured}
              onChange={(e) => patch({ featured: e.target.checked })}
            />
            <Star size={15} /> Featured
          </label>
        )}
        <div className="wide">
          <b>Gallery · {gallery.length} selected</b>
          <div className="coverStrip">
            {gallery.map((id, i) => (
              <div key={id}>
                <img
                  src={photoURL(id)}
                  alt={photoLabel(id, "Uploaded photo " + (i + 1))}
                />
                <button
                  disabled={!i || uploading}
                  onClick={() =>
                    patch({ images: [id, ...gallery.filter((v) => v !== id)] })
                  }
                >
                  {i ? "Set cover" : "Cover"}
                </button>
                <button
                  disabled={uploading}
                  aria-label={
                    "Remove " + photoLabel(id, "uploaded photo " + (i + 1))
                  }
                  onClick={() =>
                    patch({ images: gallery.filter((v) => v !== id) })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <input
            aria-label="Filter gallery"
            placeholder="Find a gallery photo"
            value={photoQuery}
            onChange={(e) => filterPhotos(e.target.value)}
          />
          <div className="gallerySelect">
            {Object.entries(photos)
              .filter(([, img]) =>
                img.label
                  .toLowerCase()
                  .includes(photoQuery.trim().toLowerCase()),
              )
              .map(([k, img]) => (
                <button
                  key={k}
                  disabled={uploading}
                  title={img.label}
                  aria-pressed={gallery.includes(+k)}
                  onClick={() =>
                    patch({
                      images: gallery.includes(+k)
                        ? gallery.filter((n) => n !== +k)
                        : [...gallery, +k],
                    })
                  }
                >
                  <img alt={img.label} src={assets + "images/" + k + ".jpg"} />
                  {gallery.includes(+k) && (
                    <span>{gallery.indexOf(+k) + 1}</span>
                  )}
                </button>
              ))}
          </div>
          {errors.images && <small role="alert">{errors.images}</small>}
        </div>
        {hosted ? (
          <PhotoUpload
            gallery={gallery}
            patch={patch}
            busy={uploading}
            setBusy={setUploading}
          />
        ) : (
          <label className="wide">
            Temporary previews · switch to the hosted office to upload
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const files = [...e.target.files];
                if (
                  files.some(
                    (f) =>
                      !["image/jpeg", "image/png", "image/webp"].includes(
                        f.type,
                      ) || f.size > 5000000,
                  )
                )
                  return fail({
                    file: "Choose JPEG, PNG or WebP files under 5 MB.",
                  });
                fail((old) => ({ ...old, file: "" }));
                e.target.value = "";
                files.forEach((f) => {
                  const r = new FileReader();
                  r.onerror = () =>
                    fail((old) => ({
                      ...old,
                      file: "Unable to read this photo.",
                    }));
                  r.onload = async () => {
                    const img = new Image();
                    img.src = r.result;
                    try {
                      await img.decode();
                      preview((v) => [...v, r.result]);
                    } catch {
                      fail((old) => ({
                        ...old,
                        file: "This image cannot be decoded.",
                      }));
                    }
                  };
                  r.readAsDataURL(f);
                });
              }}
            />
            {errors.file && <small role="alert">{errors.file}</small>}
          </label>
        )}
        {temp.map((url, i) => (
          <button
            key={i}
            onClick={() => preview((v) => v.filter((_, j) => j !== i))}
          >
            <img width="55" src={url} alt="Local preview" />
            Remove
          </button>
        ))}
      </div>
      <div className="proof">
        <div className="eyeline">Visitor preview</div>
        {gallery.length > 0 && (
          <img
            className="proofImg"
            src={photoURL(gallery[0])}
            key={gallery[0]}
            alt="Cover"
          />
        )}
        <h3>{p.name || "Untitled listing"}</h3>
        <p>
          {p.area} · {cost(p)} · {event ? p.slots.join(", ") : p.hours}
        </p>
        <p>{p.description}</p>
        <p>{tags}</p>
        {p.sampleEmail && <small>{p.sampleEmail}</small>}
        <b>
          <MapPin size={16} /> Click the map to position the pin
        </b>
        <AreaMap items={[p]} pick={locate} />
        <div className="fields">
          {["Latitude", "Longitude"].map((n, i) => (
            <label key={n}>
              {n}
              <input
                type="number"
                step="any"
                value={p.coords?.[i] ?? ""}
                onChange={(e) => {
                  const coords = [...(p.coords || [null, null])];
                  coords[i] =
                    e.target.value === "" ? null : Number(e.target.value);
                  locate(coords);
                }}
              />
            </label>
          ))}
        </div>
        {errors.coords && <small role="alert">{errors.coords}</small>}
        <small>{p.precision || "Select a location"}</small>{" "}
        <LocationLink p={p} />
        {listed && (
          <a href={webHref("/place/" + p.id)} target="_blank" rel="noreferrer">
            View published listing <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      <div className="wide tools editorActions">
        {admin && locked && (
          <button
            className="danger"
            onClick={() => remove({ ...existing, rev: original.rev })}
          >
            <Trash2 size={16} />
            Delete
          </button>
        )}
        <button disabled={uploading} onClick={() => submit("draft")}>
          Save draft
        </button>
        {!admin && (
          <button
            className="primaryA"
            disabled={uploading}
            onClick={() => submit("pending")}
          >
            Submit for approval
          </button>
        )}
        {admin && (
          <button
            className="primaryA"
            disabled={uploading}
            onClick={() => submit("published")}
          >
            <Check size={17} />
            {p.status === "pending" ? "Approve & publish" : "Publish"}
          </button>
        )}
      </div>
    </div>
  );
}
export const rating = (p) => places.find((v) => v.id === p.id)?.rating || "—";
