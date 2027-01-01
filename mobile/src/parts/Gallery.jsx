import { useState } from "react";
import { Heart } from "lucide-react";
import { Photo } from "../ui";
import { photoLabel } from "../data/photos";
import { isIllustrative } from "../data/gallery";
import { toggleSaved, useIsSaved } from "../data/saved";

export function HeartButton({ place }) {
  const saved = useIsSaved(place.id);
  return (
    <button type="button" className="heart" aria-pressed={saved} aria-label={(saved ? "Saved: " : "Save ") + place.name} onClick={() => toggleSaved(place)}>
      <Heart size={22} aria-hidden="true" />
    </button>
  );
}
export default function Gallery({ place, photos, heart, low }) {
  const [at, setAt] = useState(0);
  const now = Math.min(at, photos.length - 1);
  return (
    <section className={"gallery" + (low ? " low" : "")} aria-label="Photos">
      <div
        className="gallery-row"
        tabIndex={photos.length > 1 ? 0 : undefined}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {photos.length
          ? photos.map((id, i) => <Photo key={id} id={id} alt={photoLabel(id, place.name)} kind={place.type} ratio="auto" eager={i === 0} />)
          : <Photo kind={place.type} ratio="auto" />}
      </div>
      <div className="gallery-words">
        {photos.length > 0 && isIllustrative(place, photos[now]) && <span>Illustrative photo</span>}
        {photos.length > 1 && <span className="counter">{now + 1} / {photos.length}</span>}
      </div>
      {heart && <HeartButton place={place} />}
    </section>
  );
}
