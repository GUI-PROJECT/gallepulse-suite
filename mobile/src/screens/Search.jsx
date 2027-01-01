import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { History, RefreshCw, Search as Glass, SlidersHorizontal, X } from "lucide-react";
import { Button, Chip, EmptyState, Message, Sheet, Skeleton, kinds } from "../ui";
import { useData } from "../data/store";
import { usePublic } from "../data/view";
import { useLocation } from "../data/location";
import { leadPhotos } from "../data/gallery";
import { seaLevels } from "../data/sea";
import { activeNames, diets, dietsOf, distanceName, filtersFor, find, isListed, noFilters, priceName, starsOf, withType } from "../data/find";
import { forget, loadRecent, remember, useSearch } from "../data/search";
import { now } from "../../../src/office";
import AskLocation, { LocationRow } from "../parts/AskLocation";
import PlaceCard from "../parts/PlaceCard";
import { useHeld } from "../parts/useHeld";
import Connection, { TryAgain } from "./Connection";

const places = (n) => `${n} ${n === 1 ? "place" : "places"}`;
const has = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const Group = ({ name, children }) => (
  <fieldset className="grid gap-2"><legend className="mb-2 font-semibold">{name}</legend><div className="chips">{children}</div></fieldset>
);
function Filters({ data, query, coords, close }) {
  const [draft, setDraft] = useState(useSearch.getState().filters);
  const [ask, setAsk] = useState(null);
  const fit = filtersFor(draft.type);
  const change = (part) => setDraft((d) => ({ ...d, ...part }));
  const count = find(data.listings, query, draft, { ms: now(data), coords }).length;
  const listed = data.listings.filter(isListed);
  const offered = { diet: diets.filter((d) => listed.some((p) => dietsOf(p).includes(d))), stars: [5, 4, 3, 2, 1].filter((n) => listed.some((p) => starsOf(p) === n)) };
  const far = (m) => (draft.distance === m ? change({ distance: null }) : useLocation.getState().status === "on" ? change({ distance: m }) : setAsk(m));
  return (
    <Sheet title="Filter" close={close}>
      {(leave) => (
        <>
          <Group name="Category">
            <Chip on={!draft.type} onClick={() => setDraft(withType(draft, ""))}>All</Chip>
            {Object.entries(kinds).map(([type, [name]]) => (
              <Chip key={type} on={draft.type === type} onClick={() => setDraft(withType(draft, type))}>{name}</Chip>
            ))}
          </Group>
          {fit.open && <Group name="Time"><Chip on={draft.open} onClick={() => change({ open: !draft.open })}>Open now</Chip></Group>}
          {fit.price.length > 0 && (
            <Group name={draft.type === "hotels" ? "Price for one night" : "Price"}>
              {fit.price.map((n) => <Chip key={n} on={draft.price === n} onClick={() => change({ price: draft.price === n ? null : n })}>{priceName(n)}</Chip>)}
            </Group>
          )}
          <Group name="Distance from you">
            {fit.distance.map((m) => <Chip key={m} on={draft.distance === m} onClick={() => far(m)}>{distanceName(m)}</Chip>)}
          </Group>
          {fit.diet && offered.diet.length > 0 && (
            <Group name="Dietary">
              {offered.diet.map((d) => <Chip key={d} on={draft.diet.includes(d)} onClick={() => change({ diet: has(draft.diet, d) })}>{d}</Chip>)}
            </Group>
          )}
          {fit.stars && offered.stars.length > 0 && (
            <Group name="Hotel class">
              {offered.stars.map((n) => <Chip key={n} on={draft.stars.includes(n)} onClick={() => change({ stars: has(draft.stars, n) })}>{n}-star</Chip>)}
            </Group>
          )}
          <div className="sheet-foot">
            {activeNames(draft).length > 0 && <Button kind="quiet" onClick={() => setDraft(noFilters)}>Clear</Button>}
            <Button
              className="grow"
              onClick={() => {
                useSearch.setState({ filters: draft });
                leave();
              }}
            >
              Show {places(count)}
            </Button>
          </div>
          {ask && (
            <AskLocation
              title="How far is it?"
              why="Your location lets us measure the distance to each place."
              close={() => {
                if (["on", "asking"].includes(useLocation.getState().status)) change({ distance: ask });
                setAsk(null);
              }}
            />
          )}
        </>
      )}
    </Sheet>
  );
}
function Results({ data, query, filters, coords, clear }) {
  const levels = seaLevels(data);
  const ids = find(data.listings, query, filters, { ms: now(data), coords }).map((p) => p.id);
  const mode = JSON.stringify([query, filters, !!coords]);
  const { held, isNew, show } = useHeld({ places: ids }, mode);
  const first = useRef(mode);
  useLayoutEffect(() => {
    if (first.current !== mode) document.querySelector("main").scrollTop = 0;
    first.current = mode;
  }, [mode]);
  const at = (id) => data.listings.find((p) => p.id === id);
  const photos = leadPhotos(held.places.map(at).filter(Boolean));
  const names = activeNames(filters);
  if (!held.places.length)
    return (
      <EmptyState
        title={query.trim() ? `Nothing for “${query.trim()}”` : "Nothing matches"}
        action={names.length > 0
          ? <Button className="wide" onClick={clear}>Clear filters</Button>
          : <div className="chips">{["tea", "beach", "fort"].map((text) => <Chip key={text} onClick={() => useSearch.setState({ query: text })}>{text}</Chip>)}</div>}
      >
        {names.length ? "Active filters: " + names.join(", ") + "." : "Check the spelling, or try one of these."}
      </EmptyState>
    );
  return (
    <section className="grid gap-3" aria-label="Results">
      <p className="small muted" role="status">{places(held.places.length)}{names.length > 0 && " · " + names.join(", ")}</p>
      {held.places.map((id) => (
        <PlaceCard key={id} side spot={"found-" + id} place={at(id)} photo={photos.get(id)} here={coords} {...{ data, levels }} />
      ))}
      {isNew && <div className="dock"><div><Button icon={RefreshCw} onClick={show}>Show new information</Button></div></div>}
    </section>
  );
}
export default function Search() {
  const { query, filters, recent, typing } = useSearch();
  const data = usePublic();
  const { phase, problem } = useData();
  const { status, coords, rough } = useLocation();
  const [sheet, setSheet] = useState(false);
  const [ask, setAsk] = useState(false);
  const field = useRef(null);
  const here = status === "on" && !rough ? coords : null;
  useEffect(() => {
    loadRecent();
    if (useSearch.getState().typing) setTimeout(() => field.current?.focus({ preventScroll: true }), 260);
    useSearch.setState({ typing: false });
    return () => remember();
  }, []);
  const set = (next) => useSearch.setState(next);
  const active = activeNames(filters).length;
  return (
    <>
      <h1 className="sr-only">Search</h1>
      <div className="search-bar">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            remember();
            field.current.blur();
          }}
        >
          <Glass size={20} aria-hidden="true" />
          <input
            ref={field} type="search" enterKeyHint="search" autoComplete="off" aria-label="Search Galle" placeholder="Tea, beach, halal"
            value={query} onChange={(e) => set({ query: e.target.value })} onBlur={remember} data-typing={typing || undefined}
          />
          {query && <button type="button" className="round" aria-label="Empty the search" onClick={() => { remember(); set({ query: "" }); field.current.focus(); }}><X size={20} /></button>}
        </form>
        <button type="button" className="filter-button" aria-label={active ? `Filter, ${active} active` : "Filter"} onClick={() => setSheet(true)} disabled={!data}>
          <SlidersHorizontal size={20} aria-hidden="true" />
          {active > 0 && <b>{active}</b>}
        </button>
      </div>
      {!query.trim() && recent.length > 0 && (
        <section className="recent" aria-label="Last searches">
          <div className="recent-head"><h2>Last searches</h2><button type="button" className="text-button" onClick={forget}>Clear</button></div>
          <div className="chips">
            {recent.map((text) => (
              <button key={text} type="button" className="chip" onClick={() => set({ query: text })}><History size={16} aria-hidden="true" />{text}</button>
            ))}
          </div>
        </section>
      )}
      {(rough || (filters.distance != null && !here)) && (
        <div>
          {filters.distance != null && <Message kind="warn" title="Distance filter is not used">{rough ? "Your position is only approximate." : "It starts when your position is found."}</Message>}
          <LocationRow title="Use my location" note="Measures the distance to each place" onClick={() => setAsk(true)} />
        </div>
      )}
      {data ? (
        <Results {...{ data, query, filters }} coords={here} clear={() => set({ filters: noFilters })} />
      ) : phase === "failed" ? (
        <EmptyState title={problem === "offline" ? "No connection yet" : "GallePulse is not answering"} action={<TryAgain kind="main" className="wide" />}>
          Connect to the internet once to load the places.
        </EmptyState>
      ) : <Skeleton shape="row" count={5} label="Loading places" />}
      <div className="dock"><div><Connection /></div></div>
      {sheet && data && <Filters {...{ data, query }} coords={here} close={() => setSheet(false)} />}
      {ask && <AskLocation title="How far is it?" why="Your location lets us measure the distance to each place." close={() => setAsk(false)} />}
    </>
  );
}
