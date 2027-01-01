import { QRCodeSVG } from "qrcode.react";
import { EmptyState, Message, PaperCard, PhotoCard } from "../ui";
import { leadPhotos } from "../data/gallery";
import { useSaved } from "../data/saved";
import { seaLevels } from "../data/sea";
import { HeartButton } from "../parts/Gallery";
import PlaceCard from "../parts/PlaceCard";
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
function Saved({ data }) {
  const saved = useSaved((s) => s.saved);
  const levels = data ? seaLevels(data) : [];
  const places = new Map((data?.listings ?? []).map((p) => [p.id, p]));
  const photos = leadPhotos([...places.values()].filter((p) => saved.some((s) => s.id === p.id)));
  return (
    <section className="grid gap-4" aria-labelledby="saved">
      <h2 id="saved">Saved places</h2>
      {saved.map((s) => (
        <div key={s.id} className="saved">
          {data
            ? <PlaceCard side spot={"saved-" + s.id} place={places.get(s.id)} name={s.name} photo={photos.get(s.id)} {...{ data, levels }} />
            : <PhotoCard side kind={s.type} title={s.name} facts={["Connect to see details"]} />}
          <HeartButton place={s} />
        </div>
      ))}
    </section>
  );
}
export default function Trip() {
  const { mine, copy, problem, mineAt } = useData();
  const data = usePublic();
  const tickets = mine?.tickets ?? [];
  const old = copy?.tickets ?? [];
  const saved = useSaved((s) => s.saved.length);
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
      {saved > 0 && <Saved data={data} />}
      {!tickets.length && !old.length && !saved && (
        <EmptyState photo={42} alt="Clock tower on the Galle ramparts" title="Nothing saved yet" action={explore}>
          Tap the heart on a place to keep it here. Booking is not ready in this version.
        </EmptyState>
      )}
    </>
  );
}
