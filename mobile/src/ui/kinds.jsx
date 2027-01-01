import { BedDouble, CalendarDays, Landmark, MapPin, UtensilsCrossed, Waves } from "lucide-react";

export const kinds = {
  attractions: ["Attractions", Landmark],
  beaches: ["Beaches", Waves],
  food: ["Food", UtensilsCrossed],
  hotels: ["Hotels", BedDouble],
  events: ["Events", CalendarDays],
};
/* Stands in for a photo we do not have. It never pretends to be the place. */
export function NoPhoto({ kind }) {
  const [, Icon] = kinds[kind] ?? ["", MapPin];
  return (
    <span className="no-photo">
      <svg viewBox="0 0 320 90" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true">
        {[16, 36, 56, 76].map((y) => (
          <path key={y} d={`M0 ${y}q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0`} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <Icon size={40} strokeWidth={1.5} aria-hidden="true" />
    </span>
  );
}
