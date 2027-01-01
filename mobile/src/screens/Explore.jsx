import { useLayoutEffect, useRef, useState } from "react";
import { LocateFixed, RefreshCw, Tag } from "lucide-react";
import { Button, EmptyState, LineRow, Photo, Skeleton, kinds } from "../ui";
import { useData } from "../data/store";
import { freshFirst, leadPhotos } from "../data/gallery";
import { inRadius, metresTo, roughAbove } from "../data/distance";
import { useLocation } from "../data/location";
import { seaLevels } from "../data/sea";
import { openSearch } from "../data/search";
import { activeOffers, nextEvents, offerKey, slotsOf } from "../data/when";
import { galleDay, priceText, usePublic } from "../data/view";
import { now } from "../../../src/office";
import { open, openPlace } from "../shell/nav";
import AskLocation from "../parts/AskLocation";
import PlaceCard from "../parts/PlaceCard";
import Scene, { scenePhotos } from "../parts/Scene";
import { SeaLine, SeaStrip } from "../parts/SeaLine";
import { useHeld } from "../parts/useHeld";
import Connection, { TryAgain } from "./Connection";

const visible = (data, type) => data.listings.filter((p) => p.status === "published" && (type ? p.type === type : p.type !== "events"));

/* One of each type in turn, so the list is not ten restaurants. */
function mixed(places) {
  const groups = ["food", "attractions", "hotels", "beaches"].map((type) => places.filter((p) => p.type === type));
  const longest = Math.max(0, ...groups.map((g) => g.length));
  return Array.from({ length: longest }, (_, i) => groups.map((g) => g[i])).flat().filter(Boolean);
}
/* Admin's featured places, or a few first stops while there are none. */
function firstRow(data) {
  const marked = visible(data).filter((p) => p.featured);
  return {
    chosen: marked.length > 0,
    places: (marked.length ? marked : [...visible(data, "attractions").slice(0, 3), ...visible(data, "beaches").slice(0, 2)]).slice(0, 6),
  };
}
/* What the page shows now, as names only. Details are looked up when drawing. */
function plan(data, place, first) {
  const exact = place && place.accuracy <= roughAbove;
  const offers = activeOffers(data).filter((o) => !exact || inRadius(o, place.coords));
  const events = nextEvents(data);
  const taken = new Set(first.places.map((p) => p.id));
  const near = place && visible(data)
    .map((p) => [p, metresTo(p, place.coords)])
    .filter(([, m]) => m != null)
    .sort((a, b) => a[1] - b[1])
    .map(([p]) => p);
  const order = near ?? [
    ...freshFirst(mixed(visible(data).filter((p) => !taken.has(p.id))), [...scenePhotos, ...leadPhotos(first.places, scenePhotos).values()]),
    ...first.places,
  ];
  return {
    exact: !!exact,
    today: events.today,
    offers: offers.map((o) => o.key),
    events: events.slots.slice(0, 5).map((s) => s.key),
    places: order.slice(0, 6).map((p) => p.id),
    order: order.map((p) => p.id),
  };
}
/* A place that became featured leaves this list. Another one takes its seat, so
   the list keeps its length and nothing else moves. */
function seats(held, first, near) {
  if (near) return held.places;
  const taken = new Set(first.places.map((p) => p.id));
  const spare = held.order.filter((id) => !held.places.includes(id) && !taken.has(id));
  return held.places.map((id) => (taken.has(id) ? spare.shift() : id)).filter(Boolean);
}
/* Cards here have one fixed height, so changing the places never moves the page. */
function FirstRow({ first, photos, data, levels, here }) {
  const row = useRef(null);
  const key = first.chosen + first.places.map((p) => p.id).join();
  useLayoutEffect(() => {
    row.current.scrollLeft = key === rowPlace.key ? rowPlace.left : 0;
    rowPlace.key = key;
  }, [key]);
  return (
    <section className="grid gap-3" aria-labelledby="featured">
      <h2 id="featured" key={"h" + first.chosen} className="soft">{first.chosen ? "Featured" : "Start here"}</h2>
      <div key={key} ref={row} className="row-wide soft" onScroll={(e) => (rowPlace.left = e.currentTarget.scrollLeft)}>
        {first.places.map((p) => (
          <div key={p.id}><PlaceCard spot={"first-" + p.id} place={p} {...{ data, levels, here }} photo={photos.get(p.id)} /></div>
        ))}
      </div>
    </section>
  );
}
const rowPlace = { key: "", left: 0 };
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
const tiles = { attractions: [42, "50% 8%"], beaches: [49], food: [63], hotels: ["lamp-house"], events: [89, "42% 50%"] };
function Categories() {
  return (
    <section className="grid gap-3" aria-labelledby="categories">
      <h2 id="categories">What do you <em>feel like?</em></h2>
      <div className="tiles">
        {Object.entries(tiles).map(([type, [photo, focus]]) => (
          <button key={type} type="button" className="tile" onClick={() => openSearch(type)}>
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
function Places({ ids, data, photos, levels, place }) {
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
      {ids.map((id) => (
        <PlaceCard key={id} side spot={"more-" + id} place={data.listings.find((p) => p.id === id)} {...{ data, levels }} photo={photos.get(id)} here={place?.coords} />
      ))}
      {ask && <AskLocation why="Your location lets us show the nearest places and offers first." close={() => setAsk(false)} />}
    </section>
  );
}
function Content({ data, levels }) {
  const { status, coords, accuracy } = useLocation();
  const place = status === "on" ? { coords, accuracy } : null;
  const first = firstRow(data);
  const { held, isNew, show } = useHeld(plan(data, place, first), place ? "near" : "all");
  const ids = seats(held, first, !!place);
  const photos = leadPhotos([...first.places, ...ids.map((id) => data.listings.find((p) => p.id === id)).filter(Boolean)], scenePhotos);
  return (
    <>
      {first.places.length > 0 && <FirstRow {...{ first, photos, data, levels }} here={place?.coords} />}
      <Offers held={held} data={data} />
      <Categories />
      <Events held={held} data={data} />
      {ids.length > 0 && <Places {...{ ids, data, photos, levels, place }} />}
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
