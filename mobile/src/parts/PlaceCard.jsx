import { Star } from "lucide-react";
import { PhotoCard, SeaWord, kinds } from "../ui";
import { photoLabel } from "../data/photos";
import { distanceText, metresTo } from "../data/distance";
import { isListed } from "../data/find";
import { seaFor } from "../data/sea";
import { eventWords, openState } from "../data/when";
import { priceText } from "../data/view";
import { now } from "../../../src/office";
import { openPlace } from "../shell/nav";

/* One line that says if it makes sense to go now: the sea, the next time, or the hours. */
export function Status({ place, levels, data }) {
  const sea = place.type === "beaches" && seaFor(place, levels);
  if (sea) return <SeaWord level={sea.level} due={sea.due} />;
  if (place.type === "events") return <span className="small status-line">{eventWords(place, now(data))}</span>;
  const { words, open } = openState(place.hours, now(data));
  return <span className={"small status-line" + (open ? " open" : "")}>{words}</span>;
}
/* `spot` names this card on its page, so the photo can return to it. */
export default function PlaceCard({ place, name, data, photo, levels, here, side, spot }) {
  if (!isListed(place)) return <PhotoCard side={side} kind={place?.type} title={place?.name ?? name ?? "This place"} facts={["No longer listed"]} />;
  return (
    <PhotoCard
      side={side}
      photo={photo}
      alt={side ? "" : photoLabel(photo, place.name)}
      kind={place.type}
      type={side ? null : kinds[place.type]?.[0]}
      title={place.name}
      status={<Status {...{ place, levels, data }} />}
      facts={[priceText(place), here ? distanceText(metresTo(place, here)) : place.area].filter(Boolean)}
      data-spot={spot}
      onClick={(e) => openPlace(place.id, e.currentTarget)}
    />
  );
}
/* Guest ratings are always gold stars with a number. Hotel class never is.
   Gold stars lie over empty ones, so 4.5 really shows four and a half. */
export const GuestStars = ({ value, size = 18 }) => (
  <span className="guest-stars" aria-hidden="true">
    {["", "full"].map((look) => (
      <span key={look} className={look} style={look ? { width: value * 20 + "%" } : undefined}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} />)}</span>
    ))}
  </span>
);
