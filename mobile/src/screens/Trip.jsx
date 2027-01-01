import { QRCodeSVG } from "qrcode.react";
import { EmptyState, Message, PaperCard } from "../ui";
import { useData } from "../data/store";
import { galleDay, galleTime, usePublic } from "../data/view";
import { passStatus } from "../../../src/office";
import { explore } from "./Tabs";

const words = { active: "Ready to use", upcoming: "Not open yet", expired: "Ended", used: "Used", cancelled: "Cancelled" };
function TicketCard({ ticket, data, copy }) {
  const status = data ? passStatus(ticket, data) : ticket.status;
  return (
    <PaperCard
      kicker={copy ? `Saved copy from ${galleTime(ticket.savedAt)}` : ticket.venue}
      title={ticket.name}
      stub={
        <>
          <QRCodeSVG value={ticket.qr} size={96} marginSize={2} title={"Ticket " + ticket.id} />
          <div>
            <strong>{ticket.id}</strong>
            <p className="small muted">{copy ? "Staff must check this copy" : words[status] ?? status}</p>
          </div>
        </>
      }
    >
      <p className="muted">
        {galleDay(ticket.date)}, {ticket.slot} · {ticket.quantity} {ticket.quantity === 1 ? "person" : "people"}
      </p>
      {!copy && ticket.eventStatus && ticket.eventStatus !== "published" && (
        <p className="font-semibold">This event is {ticket.eventStatus}.</p>
      )}
    </PaperCard>
  );
}
export default function Trip() {
  const { mine, copy, problem, mineAt } = useData();
  const data = usePublic();
  const tickets = mine?.tickets ?? [];
  const old = copy?.tickets ?? [];
  return (
    <>
      <h1>My <em>trip</em></h1>
      {problem && mineAt > 0 && tickets.length > 0 && (
        <Message kind="offline" title={`Offline. Updated ${galleTime(mineAt)}`}>Your saved tickets are still here.</Message>
      )}
      {tickets.map((t) => <TicketCard key={t.id} ticket={t} data={data} />)}
      {old.length > 0 && (
        <section className="grid gap-4" aria-label="Saved copy">
          <h2>Saved copy</h2>
          <Message kind="warn" title="These tickets no longer update">
            GallePulse does not link them to this phone any more, and they will not come back by themselves. Show this copy to staff if you need help.
          </Message>
          {old.map((t) => <TicketCard key={t.id} ticket={t} copy />)}
        </section>
      )}
      {!tickets.length && !old.length && (
        <EmptyState photo={42} alt="Clock tower on the Galle ramparts" title="No tickets here yet" action={explore}>
          Booking is not ready in this version. Your tickets will be kept here.
        </EmptyState>
      )}
    </>
  );
}
