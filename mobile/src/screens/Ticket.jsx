import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { EmptyState, LineRow, Message, Skeleton } from "../ui";
import { useData } from "../data/store";
import { galleTime, usePublic } from "../data/view";
import { longDay } from "../data/when";
import { people, stateOf, TicketState } from "../parts/TicketCard";
import { explore } from "./Tabs";

// 25 squares for the code and 4 white ones on each side. Each square is a whole
// number of pixels, so its edges stay sharp.
const squares = 33;
const fit = () => Math.floor(Math.min(innerWidth, 480, Math.max(300, innerHeight * 0.62)) / squares) * squares;
function useFit() {
  const [size, set] = useState(fit);
  useEffect(() => {
    const change = () => set(fit());
    addEventListener("resize", change);
    return () => removeEventListener("resize", change);
  }, []);
  return size;
}
export default function Ticket({ part }) {
  const { mine, copy, mineAt, problem, mineFailed, opened } = useData();
  const data = usePublic();
  const size = useFit();
  const own = mine?.tickets.find((t) => t.id === part);
  const ticket = own ?? copy?.tickets.find((t) => t.id === part);
  if (!ticket)
    return opened && (mine || copy || problem)
      ? <EmptyState title="This ticket is not on this phone" action={explore}>Open My Trip to see your tickets.</EmptyState>
      : <Skeleton shape="card" label="Opening the ticket" />;
  const state = stateOf(ticket, data);
  const stale = !own ? ticket.savedAt : problem || mineFailed ? mineAt : 0;
  return (
    <>
      <div className={"qr" + (state.usable ? "" : " off")}>
        <QRCodeSVG value={ticket.qr} size={size} marginSize={4} level="M" minVersion={2} title={"QR code of ticket " + ticket.id} />
        {!state.usable && <p role="status"><strong>{state.words}</strong>{state.why && <span>{state.why}</span>}</p>}
        <p className="qr-id">{ticket.id}</p>
      </div>
      <div className="grid gap-2">
        {state.usable && <div role="status"><TicketState state={state} /></div>}
        <h1 className="place-name">{ticket.name}</h1>
      </div>
      {stale > 0 && (
        <Message kind="offline" title={`Saved copy. Last checked ${galleTime(stale)}`}>
          {own ? "Staff can still scan it." : "GallePulse no longer links it to this phone. Staff must check it."}
        </Message>
      )}
      <div>
        <LineRow big={ticket.slot} title={longDay(ticket.date)} note={ticket.venue} />
        <LineRow title={ticket.holder} note="Name" value={people(ticket.quantity)} />
      </div>
      <p className="small muted">To change or cancel, contact the GallePulse desk.</p>
    </>
  );
}
