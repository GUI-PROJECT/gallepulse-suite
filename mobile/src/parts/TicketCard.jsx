import { Ban, CircleCheck, Clock3, CalendarX, QrCode } from "lucide-react";
import { Button, PaperCard, Photo } from "../ui";
import { galleryOf } from "../data/gallery";
import { seaFor, seaLevels } from "../data/sea";
import { ticketState } from "../data/tickets";
import { dayOf, longDay } from "../data/when";
import { now } from "../../../src/office";

const icons = { ready: CircleCheck, soon: Clock3, used: CircleCheck, ended: Clock3, cancelled: Ban, suspended: CalendarX, unlisted: CalendarX };
export function TicketState({ state }) {
  const Icon = icons[state.kind];
  return <span className={"event-state " + (state.usable ? "book" : state.kind === "used" || state.kind === "ended" ? "past" : "off")}><Icon size={18} aria-hidden="true" />{state.words}</span>;
}
/* The state of a ticket with the event's sea level, when it is known. */
export function stateOf(ticket, data) {
  const event = data?.listings.find((p) => p.id === ticket.eventId);
  return ticketState(ticket, data, event && seaFor(event, seaLevels(data)));
}
/* "Today, Tue 29 Dec" on the day itself. */
export const dayWords = (date, data) => (data && dayOf(now(data)) === date ? "Today, " : "") + longDay(date);
export const people = (n) => `${n} ${n === 1 ? "person" : "people"}`;
export default function TicketCard({ ticket, data, copy, main, small, onOpen }) {
  const state = stateOf(ticket, data);
  const event = data?.listings.find((p) => p.id === ticket.eventId);
  return (
    <PaperCard
      strip={!small && <Photo id={event && galleryOf(event)[0]} kind="events" ratio="auto" className={"ticket-strip" + (state.usable ? "" : " off")} />}
      kicker={ticket.venue}
      title={ticket.name}
      stub={
        <>
          <div className="ticket-code">
            <strong>{ticket.id}</strong>
            {copy ? <span className="small muted">{copy}</span> : <TicketState state={state} />}
            {!copy && state.why && <span className="small muted">{state.why}</span>}
          </div>
          {onOpen && <Button kind={main ? "main" : "quiet"} icon={QrCode} aria-label={`Show QR, ${ticket.name}, ${ticket.id}`} onClick={onOpen}>Show QR</Button>}
        </>
      }
    >
      <p className="photo-card-big">{ticket.slot} <small>{dayWords(ticket.date, data)}</small></p>
      <p className="ticket-facts"><span>{people(ticket.quantity)}</span><span>{ticket.holder}</span></p>
    </PaperCard>
  );
}
