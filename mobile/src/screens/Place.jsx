import { useState } from "react";
import {
  BedDouble, Building2, Check, Clock3, Compass, DoorOpen, Eye, Heart, Hourglass, MapPin, Mail, OctagonX, Navigation, Salad, Soup, Sparkles, Tag, Ticket, Utensils, WalletCards,
} from "lucide-react";
import { Button, EmptyState, LineRow, Message, SeaStatus, Skeleton } from "../ui";
import { useData } from "../data/store";
import { galleDay, galleTime, priceText, usePublic } from "../data/view";
import { useLocation } from "../data/location";
import { directionsTo, distanceText, metresTo, placeNote } from "../data/distance";
import { canBook } from "../data/bookable";
import { openBooking, useBooking } from "../data/booking";
import { slotState, whyOff } from "../data/events";
import { galleryOf } from "../data/gallery";
import { seaFor, seaLevels } from "../data/sea";
import { activeOffers, dayOf, hoursText, slotsOf } from "../data/when";
import { dietsOf, isDiet, isListed, isStars, partsOf, starsOf } from "../data/find";
import { toggleSaved, useIsSaved } from "../data/saved";
import { now } from "../../../src/office";
import { goExplore } from "../shell/nav";
import AskLocation, { LocationRow } from "../parts/AskLocation";
import Gallery from "../parts/Gallery";
import { EnquirySheet } from "../parts/Forms";
import EventState from "../parts/EventState";
import { Status } from "../parts/PlaceCard";
import Reviews, { RatingLine } from "../parts/Reviews";
import Connection, { TryAgain } from "./Connection";

const one = { attractions: "Attraction", beaches: "Beach", food: "Food", hotels: "Hotel", events: "Event" };
const upper = (text) => text && text[0].toUpperCase() + text.slice(1);
const list = (parts) => upper(parts.join(", "));

function SeaNow({ sea, data }) {
  const at = useData((s) => s.stateAt);
  if (!sea) return <Message kind="warn" title="No sea level for this beach">Ask a lifeguard before you swim.</Message>;
  return (
    <div className="grid gap-2">
      <SeaStatus
        place={"Sea at " + sea.name}
        level={sea.level}
        due={sea.due}
        reason={[sea.high && "High tide", sea.reason, sea.due ? "Ended at " + galleTime(sea.expiry, now(data)) : "Until " + galleTime(sea.expiry, now(data))].filter(Boolean).join(" · ")}
      />
      <p className="small muted">Checked {galleTime(at)}. Demo advice. Always follow lifeguards and beach flags.</p>
    </div>
  );
}
function FoodRows({ place }) {
  const [cuisine, ...others] = partsOf(place).filter((p) => !isDiet(p));
  // Words about the kind of place are not dishes.
  const rest = others.filter((p) => !/^(restaurant|caf[eé]|tea room|street food)$/i.test(p));
  const diet = dietsOf(place);
  return (
    <>
      {cuisine && <LineRow icon={Utensils} title={upper(cuisine)} note="Cuisine" />}
      {rest.length > 0 && <LineRow icon={Soup} title={list(rest)} note="Menu highlights" />}
      <LineRow icon={Salad} title={diet.length ? diet.join(", ") : "No dietary labels"} note="Ask the restaurant about allergies." />
    </>
  );
}
function HotelRows({ place }) {
  const stars = starsOf(place);
  const facilities = partsOf(place).filter((p) => !isStars(p));
  return (
    <>
      <LineRow icon={Building2} title={stars ? `${stars}-star hotel` : "Hotel class not listed"} note={stars ? "Hotel class, not a guest rating" : null} />
      {place.room && <LineRow icon={BedDouble} title={`${upper(place.room)} room`} note="Room type" />}
      <LineRow icon={DoorOpen} title={place.available === undefined ? "Rooms not listed" : place.available ? "Rooms available" : "Fully booked"} note="Ask to confirm" />
      {facilities.length > 0 && <LineRow icon={Sparkles} title={list(facilities)} note="Facilities" />}
    </>
  );
}
function EventTimes({ place, sea, data }) {
  const slots = slotsOf(place, now(data));
  return (
    <section className="grid gap-2" aria-labelledby="times">
      <h2 id="times">{place.date === dayOf(now(data)) && "Today, "}{galleDay(place.date)}</h2>
      <div>
        {slots.map((s) => {
          return <LineRow key={s.key} big={s.slot} title={<EventState state={slotState(place, s, sea)} />} note={`Ends ${new Date(s.end + 19800000).toISOString().slice(11, 16)}`} />;
        })}
        <LineRow icon={Hourglass} title={`${place.duration} minutes`} note="How long it takes" />
      </div>
    </section>
  );
}
function Suspended({ sea }) {
  return <Message kind="warn" title="This event is suspended">{whyOff({ status: "suspended" }, sea)}</Message>;
}
function MainButton({ place, bookable, ask }) {
  const saved = useIsSaved(place.id);
  if (place.type === "hotels") return <Button className="wide" icon={Mail} onClick={ask}>Send an enquiry</Button>;
  const pending = useBooking((s) => s.pending);
  if (pending?.event.id === place.id) return <Button className="wide" icon={Hourglass} onClick={() => openBooking(place)}>Checking your booking</Button>;
  if (bookable) return <Button className="wide" icon={Ticket} onClick={() => openBooking(place)}>Book</Button>;
  if (place.type === "events")
    return <Button className="wide" icon={saved ? Check : Heart} aria-pressed={saved} onClick={() => toggleSaved(place)}>{saved ? "Saved in My Trip" : "Save"}</Button>;
  return <Button className="wide" icon={Navigation} href={directionsTo(place)} target="_blank" rel="noopener noreferrer">Directions</Button>;
}
function Details({ place, data }) {
  const { status, coords, rough } = useLocation();
  const [sheet, setSheet] = useState(null);
  const levels = seaLevels(data);
  const sea = seaFor(place, levels);
  const offer = activeOffers(data).find((o) => o.place === place.id);
  const reviews = data.reviews.filter((r) => r.place === place.id && r.status === "approved");
  const event = place.type === "events";
  const bookable = event && canBook(place, sea, now(data));
  const away = status === "on" && !rough ? distanceText(metresTo(place, coords)) : "";
  const linked = event || place.type === "hotels";
  const tags = ["attractions", "beaches"].includes(place.type) ? partsOf(place) : [];
  return (
    <>
      <Gallery place={place} photos={galleryOf(place)} heart={!event || bookable} low={place.type === "beaches"} />
      <div className="grid gap-3">
        <p className="small muted">{[one[place.type], place.area].filter(Boolean).join(" · ")}</p>
        <h1 className="place-name">{place.name}</h1>
        {place.type === "beaches" ? <SeaNow sea={sea} data={data} /> : <Status {...{ place, levels, data }} />}
        <RatingLine reviews={reviews} />
      </div>
      {event && place.status === "suspended" && <Suspended sea={sea} />}
      {event && sea && <SeaNow sea={sea} data={data} />}
      {event && place.spectator && <Message title="Watching only">You can watch this event, but not take part.</Message>}
      <p>{place.description}</p>
      {event && <EventTimes {...{ place, sea, data }} />}
      <div>
        {offer && <LineRow icon={Tag} title={offer.message} note="Offer now" value={"Until " + offer.end} />}
        <LineRow icon={WalletCards} title={priceText(place)} note="Price" />
        {!event && <LineRow icon={Clock3} title={hoursText(place.hours)} note="Hours" />}
        {place.type === "food" && <FoodRows place={place} />}
        {place.type === "hotels" && <HotelRows place={place} />}
        <LineRow icon={MapPin} title={place.area || "Area not listed"} note={[away, placeNote(place)].filter(Boolean).join(" · ") || null} {...(linked && { href: directionsTo(place), value: "Directions" })} />
        {!away && <LocationRow icon={Compass} title="How far is it?" note="Uses your location once" onClick={() => setSheet("far")} />}
        {tags.length > 0 && <LineRow icon={Eye} title={list(tags)} note="Tags" />}
      </div>
      <Reviews place={place} reviews={reviews} />
      <div className="action">
        {place.type === "beaches" && sea?.level === "Red" && (
          <p className="red-line"><OctagonX size={20} aria-hidden="true" /><span>{sea.due ? "Update due, was: Do not swim" : "Do not swim"}</span></p>
        )}
        <Connection />
        <MainButton {...{ place, bookable }} ask={() => setSheet("enquiry")} />
      </div>
      {sheet === "far" && <AskLocation title="How far is it?" why="Your location lets us measure the distance to this place." close={() => setSheet(null)} />}
      {sheet === "enquiry" && (
        <EnquirySheet about={`About ${place.name}. It goes to the GallePulse desk.`} subject={"Hotel: " + place.name} hint="Dates, number of guests and your question" close={() => setSheet(null)} />
      )}
    </>
  );
}
export default function Place({ part }) {
  const data = usePublic();
  const { phase } = useData();
  const place = data?.listings.find((p) => p.id === part);
  if (isListed(place)) return <Details key={place.id} place={place} data={data} />;
  if (data)
    return (
      <EmptyState title="This place is no longer listed" action={<Button className="wide" icon={Compass} onClick={goExplore}>Back to Explore</Button>}>
        GallePulse has taken it off the list. There is more to see nearby.
      </EmptyState>
    );
  if (phase === "failed") return <EmptyState title="No connection yet" action={<TryAgain kind="main" className="wide" />}>Connect to the internet once to load this place.</EmptyState>;
  return <><Skeleton shape="card" label="Loading this place" /><Skeleton shape="row" count={3} /></>;
}
