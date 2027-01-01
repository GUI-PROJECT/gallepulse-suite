import { useCallback, useEffect, useRef, useState } from "react";
import { List, LocateFixed, LoaderCircle, Map as MapIcon, Minus, Navigation, Plus, X } from "lucide-react";
import { Button, Chip, EmptyState, LineRow, Message, PhotoCard, SeaWord, Sheet, Skeleton, kinds, seaLook } from "../ui";
import { loadMap } from "../map/load";
import { useMap } from "../data/map";
import { mapPlaces, pinned, sameSpot } from "../data/spots";
import { mapCredit } from "../data/credits";
import { directionsTo, distanceText, metresTo, placeNote } from "../data/distance";
import { galleryOf } from "../data/gallery";
import { cancelLocate, useLocation } from "../data/location";
import { seaFor, seaLevels } from "../data/sea";
import { useData } from "../data/store";
import { usePublic } from "../data/view";
import { now } from "../../../src/office";
import { openPlace } from "../shell/nav";
import AskLocation from "../parts/AskLocation";
import { Status } from "../parts/PlaceCard";
import Connection, { TryAgain } from "./Connection";

const count = (n) => `${n} ${n === 1 ? "place" : "places"}`;
const has = (place) => pinned([place]).length > 0;

function Pin({ places, levels, on, onClick }) {
  const [place] = places;
  if (places.length > 1)
    return <button type="button" className="pin many" aria-label={`${places.length} places here: ${places.map((p) => p.name).join(", ")}`} onClick={onClick}>{places.length}</button>;
  const sea = place.type === "beaches" && seaFor(place, levels);
  if (place.type === "beaches") {
    const { look, Icon, words } = seaLook(sea?.level, sea?.due);
    return (
      <button type="button" className={"pin sea " + look} aria-pressed={on} aria-label={`${place.name}, sea: ${words}`} onClick={onClick}>
        <Icon size={18} aria-hidden="true" /><span>{words}</span>
      </button>
    );
  }
  const Icon = kinds[place.type][1];
  return <button type="button" className="pin" aria-pressed={on} aria-label={`${place.name}, ${kinds[place.type][0]}`} onClick={onClick}><Icon size={20} aria-hidden="true" /></button>;
}
function Card({ place, data, levels, here, close }) {
  const sea = place.type === "beaches" && seaFor(place, levels);
  const away = here ? distanceText(metresTo(place, here)) : "";
  return (
    <section className="map-card" aria-label={place.name}>
      <PhotoCard
        side
        photo={galleryOf(place)[0]}
        alt=""
        kind={place.type}
        title={place.name}
        status={sea ? <SeaWord level={sea.level} due={sea.due} /> : place.type === "beaches" ? <span className="small">No sea level. Ask a lifeguard.</span> : <Status {...{ place, levels, data }} />}
        facts={[kinds[place.type][0], away || place.area].filter(Boolean)}
        note={placeNote(place) || null}
        data-spot="map-card"
        onClick={(e) => openPlace(place.id, e.currentTarget)}
      />
      <button type="button" className="round" aria-label={`Close ${place.name}`} onClick={close}><X size={22} /></button>
      <div className="map-card-foot">
        <Button onClick={(e) => openPlace(place.id, e.currentTarget.closest("section").querySelector(".photo-card"))}>See details</Button>
        <Button kind="quiet" icon={Navigation} href={directionsTo(place)} target="_blank" rel="noopener noreferrer">Directions</Button>
      </div>
    </section>
  );
}
/* One place as a line. Used in the list, and for places that share one spot. */
function Row({ place, data, levels, here, onClick }) {
  return (
    <LineRow
      icon={kinds[place.type][1]}
      title={place.name}
      status={<Status {...{ place, levels, data }} />}
      note={[kinds[place.type][0], (here && distanceText(metresTo(place, here))) || place.area, !has(place) && "Not on the map"].filter(Boolean).join(" · ")}
      onClick={onClick}
    />
  );
}
function Ready({ data }) {
  const { type, list, picked } = useMap();
  const { status, coords, accuracy, rough } = useLocation();
  const [loaded, setLoaded] = useState(null);
  const [broken, setBroken] = useState(false);
  const [group, setGroup] = useState(null);
  const [ask, setAsk] = useState(false);
  const [away, setAway] = useState(false);
  const map = useRef(null);
  const over = useRef(null);
  const under = useRef(null);
  const wanted = useRef(false);
  const levels = seaLevels(data);
  const places = mapPlaces(data.listings, type, now(data));
  const byId = new Map(data.listings.map((p) => [p.id, p]));
  const shown = places.find((p) => p.id === picked && has(p));
  const here = status === "on" ? { coords, accuracy } : null;
  const near = rough ? null : here?.coords;
  const load = () => {
    setBroken(false);
    loadMap().then(setLoaded, () => setBroken(true));
  };
  useEffect(load, []);
  const free = useCallback(() => ({ top: over.current?.offsetHeight ?? 0, bottom: under.current?.offsetHeight ?? 0 }), []);
  const spot = shown?.coords.join();
  useEffect(() => {
    if (spot && loaded) map.current?.reveal(spot.split(",").map(Number));
  }, [spot, !!loaded, list]);
  // Only a tap on "Locate me" moves the map. A later update just moves the dot.
  useEffect(() => {
    if (!wanted.current || status === "asking") return;
    if (status === "far") setAway(true);
    if (status !== "on" || !map.current) return;
    wanted.current = false;
    if (map.current.covers(coords)) map.current.show(coords, rough ? 0 : 16);
    else setAway(true);
  }, [status, coords]);
  const locateMe = () => {
    wanted.current = true;
    setAway(false);
    if (status !== "on") return setAsk(true);
    if (map.current.covers(coords)) map.current.show(coords, rough ? 0 : 16);
    else setAway(true);
  };
  const choose = (next) => {
    useMap.setState({ type: next, picked: null });
    const points = pinned(mapPlaces(data.listings, next, now(data))).map((p) => p.coords);
    if (next && points.length && map.current && !map.current.sees(points)) map.current.fit(points, 16);
  };
  const pick = (id) => useMap.setState({ picked: id });
  const tap = (ids) => {
    if (ids.length === 1) return pick(ids[0]);
    const members = ids.map((id) => byId.get(id));
    if (sameSpot(members)) setGroup(ids);
    else map.current.fit(members.map((p) => p.coords));
  };
  const chips = (
    <div className="map-chips" role="group" aria-label="Show on the map">
      <Chip on={!type} onClick={() => choose("")}>All</Chip>
      {Object.entries(kinds).map(([key, [name]]) => <Chip key={key} on={type === key} onClick={() => choose(key)}>{name}</Chip>)}
    </div>
  );
  const swap = (
    <Button kind="quiet" className="map-swap" icon={list ? MapIcon : List} onClick={() => useMap.setState({ list: !list })}>{list ? "Map" : "List"}</Button>
  );
  const sheets = (
    <>
      {group && (
        <Sheet title={group.every((id) => byId.get(id)?.type === "events") ? "Events here" : "At this spot"} close={() => setGroup(null)}>
          {(leave) => (
            <div>
              {group.map((id) => byId.get(id)).filter(Boolean).map((place) => (
                <Row key={place.id} {...{ place, data, levels }} here={near} onClick={() => { pick(place.id); leave(); }} />
              ))}
            </div>
          )}
        </Sheet>
      )}
      {ask && <AskLocation title="Where are you?" why="Your location puts a dot on this map and shows how far each place is." close={() => setAsk(false)} />}
    </>
  );
  if (list)
    return (
      <div className="map-list">
        {chips}
        <p className="small muted" role="status">{count(places.length)}</p>
        {places.length
          ? <div>{(near ? places.toSorted((a, b) => (metresTo(a, near) ?? Infinity) - (metresTo(b, near) ?? Infinity)) : places).map((place) => <Row key={place.id} {...{ place, data, levels }} here={near} onClick={() => openPlace(place.id)} />)}</div>
          : <p className="muted">Nothing to show here right now.</p>}
        <div className="map-list-foot"><Connection />{swap}</div>
      </div>
    );
  return (
    <div className="map">
      {loaded ? (
        <loaded.Map
          ref={map}
          ground={loaded.ground}
          {...{ here, free }}
          places={pinned(places)}
          picked={shown?.id}
          onEmpty={() => pick(null)}
          renderPin={(ids) => <Pin places={ids.map((id) => byId.get(id))} levels={levels} on={ids[0] === shown?.id} onClick={() => tap(ids)} />}
        />
      ) : broken ? (
        <div className="map-note"><Message kind="warn" title="The map did not open" action={<Button kind="quiet" onClick={load}>Try again</Button>}>The list has the same places.</Message></div>
      ) : <div className="map-note"><Message title="Opening the map" /></div>}
      <div ref={over} className="map-over">
        {chips}
        <div className="map-words">
          {away && (
            <Message kind="info" title="You are outside this map" action={<Button kind="quiet" onClick={() => setAway(false)}>Close</Button>}>
              The map stays on Galle.
            </Message>
          )}
          {!places.length && <Message title="Nothing to show here right now" />}
          <Connection />
        </div>
      </div>
      <div ref={under} className="map-under">
        <div className="map-tools">
          {swap}
          <div className="map-buttons">
            {!shown && <span>
              <button type="button" aria-label="Closer" onClick={() => map.current?.zoom(1)}><Plus size={22} /></button>
              <button type="button" aria-label="Farther" onClick={() => map.current?.zoom(-1)}><Minus size={22} /></button>
            </span>}
            {status === "asking"
              ? <button type="button" aria-label="Finding you. Tap to cancel" onClick={cancelLocate}><LoaderCircle className="spin" size={22} /></button>
              : <button type="button" aria-label="Locate me" className={here ? "on" : ""} onClick={locateMe}><LocateFixed size={22} /></button>}
          </div>
        </div>
        {shown && <Card key={shown.id} place={shown} {...{ data, levels }} here={near} close={() => pick(null)} />}
        <a className="map-credit" href={mapCredit.source} target="_blank" rel="noopener noreferrer">{mapCredit.name}</a>
      </div>
      {sheets}
    </div>
  );
}
export default function MapTab() {
  const data = usePublic();
  const { phase, problem } = useData();
  return (
    <>
      <h1 className="sr-only">Map</h1>
      {data ? <Ready data={data} />
        : phase === "failed" ? (
          <EmptyState title={problem === "offline" ? "No connection yet" : "GallePulse is not answering"} action={<TryAgain kind="main" className="wide" />}>
            Connect to the internet once to put places on the map.
          </EmptyState>
        ) : <Skeleton shape="card" count={2} label="Loading the map" />}
    </>
  );
}
