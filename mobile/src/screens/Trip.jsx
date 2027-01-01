import { useEffect } from "react";
import { create } from "zustand";
import { Hourglass, MailCheck, Mails } from "lucide-react";
import { Button, EmptyState, LineRow, Message, PaperCard, PhotoCard, Skeleton } from "../ui";
import { leadPhotos } from "../data/gallery";
import { useBooking } from "../data/booking";
import { useSaved } from "../data/saved";
import { seaLevels } from "../data/sea";
import { sortTickets } from "../data/tickets";
import { HeartButton } from "../parts/Gallery";
import PlaceCard from "../parts/PlaceCard";
import TicketCard, { stateOf } from "../parts/TicketCard";
import { useData } from "../data/store";
import { galleTime, usePublic } from "../data/view";
import { open, selectTab } from "../shell/nav";
import { explore } from "./Tabs";

// The section stays while the page is open. One the visitor chose also stays afterwards.
const useSection = create(() => ({ section: null, byHand: false }));
const show = (section) => useSection.setState({ section, byHand: true });
const toTicket = (id) => open("/ticket/" + encodeURIComponent(id));

function Tickets({ tickets, old, data }) {
  const { problem, mineFailed, mineAt } = useData();
  const pending = useBooking((s) => s.pending);
  const { next, past } = sortTickets(tickets, (t) => stateOf(t, data));
  const card = ({ ticket }, i, list) => <TicketCard key={ticket.id} {...{ ticket, data }} main={list === next && i === 0} small={list === past} onOpen={() => toTicket(ticket.id)} />;
  return (
    <>
      {pending && (
        <LineRow icon={Hourglass} title="We are checking your booking" note={pending.event.name} onClick={() => useBooking.setState({ event: pending.event })} />
      )}
      {(problem || mineFailed) && mineAt > 0 && tickets.length > 0 && (
        <Message kind="offline" title={`Saved copy. Last checked ${galleTime(mineAt)}`}>Your tickets and QR codes still open.</Message>
      )}
      {next.map(card)}
      {past.length > 0 && <section className="grid gap-4" aria-labelledby="past"><h2 id="past">Past tickets</h2>{past.map(card)}</section>}
      {old.length > 0 && (
        <section className="grid gap-4" aria-label="Saved copy">
          <h2>Saved copy</h2>
          <Message kind="warn" title="These tickets no longer update">
            GallePulse does not link them to this phone any more, and they will not come back by themselves. Show this copy to staff if you need help.
          </Message>
          {old.map((t) => <TicketCard key={t.id} ticket={t} data={data} copy={`Last checked ${galleTime(t.savedAt)}`} onOpen={() => toTicket(t.id)} />)}
        </section>
      )}
      {tickets.length + old.length > 0
        ? <p className="small muted">To change or cancel, contact the GallePulse desk.</p>
        : !pending && <EmptyState photo={89} alt="Cricket at Galle Fort" title="No tickets yet" action={<Button className="wide" onClick={() => selectTab("events")}>See what’s on</Button>}>Book an event, and its ticket waits here, even without internet.</EmptyState>}
    </>
  );
}
function Saved({ data }) {
  const saved = useSaved((s) => s.saved);
  const levels = data ? seaLevels(data) : [];
  const places = new Map((data?.listings ?? []).map((p) => [p.id, p]));
  const photos = leadPhotos([...places.values()].filter((p) => saved.some((s) => s.id === p.id)));
  if (!saved.length) return <EmptyState photo={42} alt="Clock tower on the Galle ramparts" title="Nothing saved yet" action={explore}>Tap the heart on a place to keep it here.</EmptyState>;
  return saved.map((s) => (
    <div key={s.id} className="saved">
      {data
        ? <PlaceCard side spot={"saved-" + s.id} place={places.get(s.id)} name={s.name} photo={photos.get(s.id)} {...{ data, levels }} />
        : <PhotoCard side kind={s.type} title={s.name} facts={["Connect to see details"]} />}
      <HeartButton place={s} />
    </div>
  ));
}
function Enquiries({ list }) {
  if (!list.length) return <EmptyState title="No enquiries yet" action={explore}>Ask a hotel a question from its page. The answer comes here.</EmptyState>;
  return list.map((e) => (
    <PaperCard
      key={e.id}
      kicker={Number.isFinite(e.createdAt) ? "Sent " + galleTime(e.createdAt) : "Sent"}
      title={e.subject}
      stub={<div className="grid gap-1"><span className={"event-state " + (e.reply ? "book" : "watch")}>{e.reply ? <MailCheck size={18} aria-hidden="true" /> : <Mails size={18} aria-hidden="true" />}{e.reply ? "Answered" : "Waiting for an answer"}</span>{e.reply && <p>{e.reply}</p>}</div>}
    >
      <p className="muted">{e.message}</p>
    </PaperCard>
  ));
}
export default function Trip() {
  const { mine, copy, opened } = useData();
  const data = usePublic();
  const saved = useSaved((s) => s.saved.length);
  const chosen = useSection((s) => s.section);
  const pending = useBooking((s) => !!s.pending);
  const tickets = mine?.tickets ?? [];
  const old = copy?.tickets ?? [];
  const enquiries = mine?.enquiries ?? [];
  const upcoming = pending || sortTickets(tickets, (t) => stateOf(t, data)).next.length > 0;
  const counts = { tickets: tickets.length + old.length, saved, enquiries: enquiries.length };
  const section = chosen ?? (upcoming ? "tickets" : Object.keys(counts).find((k) => counts[k]) ?? "tickets");
  useEffect(() => {
    if (opened && !chosen) useSection.setState({ section });
  }, [opened, chosen, section]);
  useEffect(() => () => !useSection.getState().byHand && useSection.setState({ section: null }), []);
  return (
    <>
      <h1>My <em>trip</em></h1>
      <fieldset className="choice trip-choice">
        <legend className="sr-only">Show</legend>
        {[["tickets", "Tickets"], ["saved", "Saved"], ["enquiries", "Enquiries"]].map(([key, name]) => (
          <label key={key}>
            <input type="radio" name="trip" checked={section === key} onChange={() => show(key)} />
            <span>{name} <b>{counts[key]}</b></span>
          </label>
        ))}
      </fieldset>
      {!opened ? <Skeleton shape="card" label="Opening your trip" />
        : section === "tickets" ? <Tickets {...{ tickets, old, data }} />
        : section === "saved" ? <Saved data={data} />
        : <Enquiries list={enquiries} />}
    </>
  );
}
