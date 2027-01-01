import { create } from "zustand";
import { RefreshCw } from "lucide-react";
import { Button, Chip, EmptyState, LineRow, PhotoCard, Skeleton } from "../ui";
import { eventFilters, eventTimes, groupOf, groups, nextUp, whyOff } from "../data/events";
import { galleryOf } from "../data/gallery";
import { photoLabel } from "../data/photos";
import { useData } from "../data/store";
import { galleDay, priceText, usePublic } from "../data/view";
import { dayOf } from "../data/when";
import { now } from "../../../src/office";
import { openPlace } from "../shell/nav";
import EventState from "../parts/EventState";
import { useHeld } from "../parts/useHeld";
import Connection, { TryAgain } from "./Connection";

const useFilter = create(() => ({ filter: "all" }));
const weekday = (date) => "Sun Mon Tue Wed Thu Fri Sat".split(" ")[new Date(date).getUTCDay()];
const dayWords = (slot, ms) => {
  const group = groupOf(slot.start, ms);
  return ["Today", "Tomorrow"].includes(group) ? group : `${weekday(dayOf(slot.start))} ${galleDay(dayOf(slot.start))}`;
};
const price = (event) => (event.price === "Free" || event.price === "0" ? "Free" : priceText(event));

function Next({ slot, ms }) {
  const { event } = slot;
  const [photo] = galleryOf(event);
  return (
    <PhotoCard
      photo={photo}
      ratio="16 / 9"
      alt={photoLabel(photo, event.name)}
      kind="events"
      type={slot.state === "on" ? "On now" : "Next"}
      big={<>{slot.slot} <small>{dayWords(slot, ms)}</small></>}
      title={event.name}
      status={<EventState state={slot.now} />}
      facts={[price(event), event.area].filter(Boolean)}
      data-spot="event-next"
      onClick={(e) => openPlace(event.id, e.currentTarget)}
    />
  );
}
function Time({ slot, ms, dated }) {
  const { event } = slot;
  const off = event.status !== "published";
  return (
    <LineRow
      big={slot.slot}
      title={event.name}
      status={<EventState state={slot.now} />}
      note={[dated && dayWords(slot, ms), off ? whyOff(event, slot.sea) : event.area, !off && price(event)].filter(Boolean).join(" · ")}
      onClick={event.gone ? undefined : () => openPlace(event.id)}
    />
  );
}
function Listed({ data }) {
  const { filter } = useFilter();
  const tickets = useData((s) => s.mine?.tickets);
  const ms = now(data);
  const times = eventTimes(data, tickets, filter, ms);
  // The order stays still while someone reads. Words and places left stay live.
  const { held, isNew, show } = useHeld({ times: times.map((s) => s.key) }, filter);
  const live = new Map(times.map((s) => [s.key, s]));
  const shown = held.times.map((key) => live.get(key)).filter(Boolean);
  const first = nextUp(shown);
  const rest = shown.filter((s) => s !== first);
  return (
    <>
      <div className="chips one-line" role="group" aria-label="Show">
        {Object.entries(eventFilters).map(([key, name]) => <Chip key={key} on={filter === key} onClick={() => useFilter.setState({ filter: key })}>{name}</Chip>)}
      </div>
      {first && <Next slot={first} ms={ms} />}
      {groups.map((name) => {
        const list = rest.filter((s) => groupOf(s.start, ms) === name);
        return list.length > 0 && (
          <section key={name} className="grid gap-1" aria-labelledby={"on-" + name}>
            <h2 id={"on-" + name}>{name}</h2>
            <div>{list.map((s) => <Time key={s.key} slot={s} ms={ms} dated={["This week", "Later"].includes(name)} />)}</div>
          </section>
        );
      })}
      {!shown.length && (
        <EmptyState
          title={filter === "all" ? "Nothing is planned right now" : `Nothing under “${eventFilters[filter]}”`}
          action={filter !== "all" && <Button className="wide" onClick={() => useFilter.setState({ filter: "all" })}>Show all events</Button>}
        >
          {filter === "all" ? "New events appear here by themselves." : "There may be more under All."}
        </EmptyState>
      )}
      <div className="dock"><div>
        {isNew && <Button icon={RefreshCw} onClick={show}>Show new information</Button>}
        <Connection />
      </div></div>
    </>
  );
}
export default function Events() {
  const data = usePublic();
  const { phase, problem } = useData();
  return (
    <>
      <h1>What’s <em>on</em></h1>
      {data ? <Listed data={data} />
        : phase === "failed" ? (
          <EmptyState title={problem === "offline" ? "No connection yet" : "GallePulse is not answering"} action={<TryAgain kind="main" className="wide" />}>
            Connect to the internet once to load the events.
          </EmptyState>
        ) : <><Skeleton shape="card" label="Loading events" /><Skeleton shape="row" count={2} /></>}
    </>
  );
}
