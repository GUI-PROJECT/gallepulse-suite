import { useState } from "react";
import { LocateFixed, RefreshCw, Tag } from "lucide-react";
import { Button, EmptyState, LineRow, Photo, PhotoCard, SeaWord, Skeleton, kinds } from "../ui";
import { useData } from "../data/store";
import { photoLabel } from "../data/photos";
import { freshFirst, leadPhotos } from "../data/gallery";
import { distanceText, inRadius, metresTo, roughAbove } from "../data/distance";
import { useLocation } from "../data/location";
import { seaFor, seaLevels } from "../data/sea";
import { activeOffers, nextEvents, offerKey, openState, slotsOf } from "../data/when";
import { galleDay, priceText, usePublic } from "../data/view";
import { now } from "../../../src/office";
import { open } from "../shell/nav";
import AskLocation from "../parts/AskLocation";
import Scene, { scenePhotos } from "../parts/Scene";
import { SeaLine, SeaStrip } from "../parts/SeaLine";
import { useHeld } from "../parts/useHeld";
import Connection, { TryAgain } from "./Connection";

const visible = (data, type) => data.listings.filter((p) => p.status === "published" && (type ? p.type === type : p.type !== "events"));
const openPlace = (id) => open("/place/" + encodeURIComponent(id));

/* One of each type in turn, so the list is not ten restaurants. */
function mixed(places) {
  const groups = ["food", "attractions", "hotels", "beaches"].map((type) => places.filter((p) => p.type === type));
  const longest = Math.max(0, ...groups.map((g) => g.length));
  return Array.from({ length: longest }, (_, i) => groups.map((g) => g[i])).flat().filter(Boolean);
}
/* What the page shows now, as names only. Details are looked up when drawing. */
function plan(data, place) {
  const marked = visible(data).filter((p) => p.featured);
  const featured = (marked.length ? marked : [...visible(data, "attractions").slice(0, 3), ...visible(data, "beaches").slice(0, 2)]).slice(0, 6);
  const exact = place && place.accuracy <= roughAbove;
  const offers = activeOffers(data).filter((o) => !exact || inRadius(o, place.coords));
  const events = nextEvents(data);
  const taken = new Set(featured.map((p) => p.id));
  const near = place && visible(data)
    .map((p) => [p, metresTo(p, place.coords)])
    .filter(([, m]) => m != null)
    .sort((a, b) => a[1] - b[1])
    .map(([p]) => p);
  return {
    chosen: marked.length > 0,
    exact: !!exact,
    today: events.today,
    featured: featured.map((p) => p.id),
    offers: offers.map((o) => o.key),
    events: events.slots.slice(0, 5).map((s) => s.key),
    places: (near ?? freshFirst(mixed(visible(data).filter((p) => !taken.has(p.id))), [...scenePhotos, ...leadPhotos(featured, scenePhotos).values()])).slice(0, 6).map((p) => p.id),
  };
}
function Card({ place, data, photo, levels, here, side }) {
  const listed = place?.status === "published";
  if (!listed) return <PhotoCard side={side} kind={place?.type} title={place?.name ?? "This place"} facts={["No longer listed"]} />;
  const sea = seaFor(place, levels);
  const { words, open: isOpen } = openState(place.hours, now(data));
  return (
    <PhotoCard
      side={side}
      photo={photo}
      alt={side ? "" : photoLabel(photo, place.name)}
      kind={place.type}
      type={side ? null : kinds[place.type]?.[0]}
      title={place.name}
      status={sea ? <SeaWord level={sea.level} due={sea.due} /> : <span className={"small" + (isOpen ? " open" : "")}>{words}</span>}
      facts={[priceText(place), here ? distanceText(metresTo(place, here)) : place.area].filter(Boolean)}
      onClick={() => openPlace(place.id)}
    />
  );
}
function Offers({ held, data }) {
  const on = new Set(activeOffers(data).map((o) => o.key));
  const offers = held.offers.map((key) => [key, data.offers.find((o) => offerKey(o) === key)]);
  if (!offers.length) return null;
  return (
    <section className="grid gap-2" aria-labelledby="offers">
      <h2 id="offers">{held.exact ? "Offers near you" : "Offers in Galle today"}</h2>
      <div>
        {offers.map(([key, offer]) => {
          const place = data.listings.find((p) => p.id === key.split("|")[0]);
          return (
            <LineRow
              key={key}
              icon={Tag}
              title={offer?.message ?? key.split("|")[1]}
              note={place?.name}
              value={on.has(key) ? "Until " + offer.end : "Ended"}
              onClick={on.has(key) ? () => openPlace(place.id) : undefined}
            />
          );
        })}
      </div>
    </section>
  );
}
// A photo and the part of it that must stay in view.
const tiles = { attractions: [42, "50% 8%"], beaches: [49], food: [63], hotels: [123, "50% 30%"], events: [89, "42% 50%"] };
function Categories() {
  return (
    <section className="grid gap-3" aria-labelledby="categories">
      <h2 id="categories">What do you <em>feel like?</em></h2>
      <div className="tiles">
        {Object.entries(tiles).map(([type, [photo, focus]]) => (
          <button key={type} type="button" className="tile" onClick={() => open("/search/" + type)}>
            <Photo id={photo} ratio="auto" focus={focus} quiet />
            <span>{kinds[type][0]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
function Events({ held, data }) {
  if (!held.events.length) return null;
  const moment = now(data);
  return (
    <section className="grid gap-2" aria-labelledby="events">
      <h2 id="events">{held.today ? "Today" : "Coming up"}</h2>
      <div>
        {held.events.map((key) => {
          const [id, slot] = key.split("|");
          const event = data.listings.find((p) => p.id === id);
          const at = event && slotsOf(event, moment).find((s) => s.slot === slot);
          const gone = !at ? "No longer listed" : event.status === "suspended" ? "Suspended" : at.state === "ended" ? "Ended" : null;
          return (
            <LineRow
              key={key}
              big={held.today || !event ? slot : galleDay(event.date)}
              title={event?.name ?? "This event"}
              note={gone ?? [at.state === "on" && "On now", !held.today && slot, event.spectator && "Watching only", event.area].filter(Boolean).join(" · ")}
              value={gone ? null : priceText(event)}
              onClick={at ? () => openPlace(id) : undefined}
            />
          );
        })}
      </div>
    </section>
  );
}
function Places({ held, data, photos, levels, place }) {
  const status = useLocation((s) => s.status);
  const [ask, setAsk] = useState(false);
  return (
    <section className="grid gap-3" aria-labelledby="places">
      <h2 id="places">{place ? "Near you" : "More to explore"}</h2>
      {!place && (
        <LineRow
          icon={LocateFixed}
          title={status === "asking" ? "Finding you" : "Show what is near you"}
          note={status === "far" ? "You are more than 30 km from Galle" : status === "denied" ? "Location is off" : "Sorts places by distance"}
          onClick={() => setAsk(true)}
        />
      )}
      {held.places.map((id) => (
        <Card key={id} side place={data.listings.find((p) => p.id === id)} {...{ data, levels }} photo={photos.get(id)} here={place?.coords} />
      ))}
      {ask && <AskLocation why="Your location lets us show the nearest places and offers first." close={() => setAsk(false)} />}
    </section>
  );
}
function Content({ data, levels }) {
  const { status, coords, accuracy } = useLocation();
  const place = status === "on" ? { coords, accuracy } : null;
  const { held, isNew, show } = useHeld(plan(data, place), place ? "near" : "all");
  const find = (id) => data.listings.find((p) => p.id === id);
  const photos = leadPhotos([...held.featured, ...held.places].map(find).filter(Boolean), scenePhotos);
  return (
    <>
      {held.featured.length > 0 && (
        <section className="grid gap-3" aria-labelledby="featured">
          <h2 id="featured">{held.chosen ? "Featured" : "Start here"}</h2>
          <div className="row-wide">
            {held.featured.map((id) => (
              <Card key={id} place={find(id)} {...{ data, levels }} photo={photos.get(id)} here={place?.coords} />
            ))}
          </div>
        </section>
      )}
      <Offers held={held} data={data} />
      <Categories />
      <Events held={held} data={data} />
      {held.places.length > 0 && <Places {...{ held, data, photos, levels, place }} />}
      <div className="dock">
        <div>
          {isNew && <Button icon={RefreshCw} onClick={show}>Show new information</Button>}
          <Connection />
        </div>
      </div>
    </>
  );
}
export default function Explore() {
  const phase = useData((s) => s.phase);
  const problem = useData((s) => s.problem);
  const data = usePublic();
  const levels = data ? seaLevels(data) : [];
  return (
    <>
      <Scene>{data && <SeaStrip levels={levels} data={data} />}</Scene>
      {data ? (
        <>
          <SeaLine levels={levels} data={data} />
          {data.listings.length
            ? <Content data={data} levels={levels} />
            : <><EmptyState title="No places yet">GallePulse has not published any places.</EmptyState><Connection /></>}
        </>
      ) : phase === "failed" ? (
        <EmptyState
          title={problem === "offline" ? "No connection yet" : "GallePulse is not answering"}
          action={<TryAgain kind="main" className="wide" />}
        >
          {problem === "offline"
            ? "Connect to the internet once to load places and sea levels. SOS calls still work."
            : "Please try again in a moment. SOS calls still work."}
        </EmptyState>
      ) : (
        <>
          <Skeleton shape="line" label="Loading sea levels" />
          <Skeleton shape="card" label="Loading places" />
        </>
      )}
    </>
  );
}
