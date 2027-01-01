import { useEffect, useRef } from "react";
import { ArrowLeft, Banknote, CalendarDays, Minus, Plus, QrCode, RotateCw, Ticket, Users } from "lucide-react";
import { Button, LineRow, Message, Sheet } from "../ui";
import { choicesOf, isOpen, maxName, moneyText, stopNow, totalOf } from "../data/bookable";
import { askAgain, book, changeDraft, closeBooking, goStep, useBooking } from "../data/booking";
import { whyOff } from "../data/events";
import { seaFor, seaLevels } from "../data/sea";
import { useData } from "../data/store";
import { priceText, usePublic } from "../data/view";
import { longDay } from "../data/when";
import { now } from "../../../src/office";
import { useThemeHold } from "../theme";
import { currentPath, openTicket, useNav } from "../shell/nav";
import EventState from "./EventState";
import TicketCard from "./TicketCard";
import { TryAgain } from "../screens/Connection";

const placesWord = (n) => `${n} ${n === 1 ? "place" : "places"}`;
/* One short sentence for everything that can stop a booking. */
function words({ code, placesLeft, message }, { event, sea, others, quantity }) {
  const other = others ? "Choose another time. Your details are kept." : "There is no other time for this event.";
  return {
    sold_out: placesLeft > 0 ? [`Only ${placesWord(placesLeft)} left`, `You asked for ${quantity}. Choose fewer, or another time.`] : ["This time is full", other],
    slot_started: ["This time has already started", other],
    moved: ["The time of this event changed", "Choose the time again. Your details are kept."],
    suspended: ["This event is suspended", whyOff({ status: "suspended" }, sea)],
    sea_warning: ["No booking, sea warning", sea ? `${sea.reason}. Do not swim at ${sea.name}.` : "There is a red sea warning."],
    gone: ["This event is no longer listed", "It was cancelled or has ended. Nothing was booked."],
    not_bookable: ["This event does not take bookings", message],
    invalid: ["Please check your details", message],
    rate_limited: ["Too many tries", "Wait one minute, then try again. Your details are kept."],
    unauthorized: ["GallePulse did not know this phone", "Nothing was booked. Please try again."],
    offline: ["Booking needs the internet", "Nothing was sent. Your details are kept here."],
    storage: ["Your phone could not save the booking", "Nothing was sent. Free some space, then try again."],
    lost: ["We could not check your booking", "It may be saved. Ask the GallePulse desk before you book again."],
  }[code] ?? ["Not booked", message || `${event.name} could not be booked. Please try again.`];
}
const changing = ["sold_out", "slot_started", "moved", "suspended", "sea_warning"];

function Quantity({ value, most, change }) {
  return (
    <div className="stepper" role="group" aria-label="How many people">
      <button type="button" aria-label="One less" disabled={value <= 1} onClick={() => change(value - 1)}><Minus size={22} /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="One more" disabled={value >= most} onClick={() => change(value + 1)}><Plus size={22} /></button>
    </div>
  );
}
function Choose({ event, choices, draft, stop, notice }) {
  const change = (part) => changeDraft(event.id, part);
  const chosen = choices.find((c) => c.slot === draft.slot);
  const most = isOpen(chosen) ? chosen.left : Math.max(1, ...choices.filter(isOpen).map((c) => c.left));
  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">{longDay(event.date)}</legend>
        {choices.map((c) => (
          <label key={c.key} className="slot">
            <input
              type="radio" name="slot" disabled={!isOpen(c)} checked={draft.slot === c.slot}
              onChange={() => change({ slot: c.slot, date: event.date, quantity: Math.min(draft.quantity, c.left) })}
            />
            <span><b>{c.slot}</b><EventState state={c.now} /></span>
          </label>
        ))}
      </fieldset>
      <div className="between">
        <span><strong>People</strong><span className="small muted">{priceText(event)}{totalOf(event, 1) > 0 && " each"}</span></span>
        <Quantity value={draft.quantity} most={most} change={(quantity) => change({ quantity })} />
      </div>
      {notice}
      <div className="sheet-foot">
        <Button className="grow" disabled={!draft.slot || !!stop} onClick={() => { change({ ...draft, date: event.date }); goStep("check"); }}>{draft.slot ? `Next, ${moneyText(totalOf(event, draft.quantity))}` : "Choose a time"}</Button>
      </div>
    </>
  );
}
function Check({ event, draft, stop, notice, phase, busy, problem }) {
  const locked = ["sending", "checking"].includes(phase);
  const checking = phase === "checking";
  const offline = !!problem && !checking;
  const total = totalOf(event, draft.quantity);
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (checking) askAgain();
        else book(event, draft);
      }}
    >
      <label className="grid gap-1 font-semibold">
        Name for the ticket
        <input className="field" autoComplete="name" required maxLength={maxName} readOnly={locked} value={draft.name} onChange={(e) => changeDraft(event.id, { name: e.target.value })} />
      </label>
      <div>
        <LineRow icon={CalendarDays} title={`${longDay(event.date)}, ${draft.slot}`} note="Galle time" />
        <LineRow icon={Users} title={`${draft.quantity} ${draft.quantity === 1 ? "person" : "people"}`} note={event.area} />
        <LineRow icon={Banknote} title={moneyText(total)} note="Demo payment: no money is charged" />
      </div>
      {checking && (
        <Message kind="wait" title="We are checking your booking">It may already be saved, so please do not book again. We keep asking until we know.</Message>
      )}
      {!locked && notice}
      <div className="sheet-foot">
        {!locked && <Button kind="quiet" icon={ArrowLeft} onClick={() => goStep("choose")}>Change</Button>}
        {checking
          ? <Button type="submit" className="grow" icon={RotateCw} busy={busy && "Checking"}>Try again</Button>
          : <Button type="submit" className="grow" icon={Ticket} busy={phase === "sending" && "Booking"} disabled={offline || !!stop || !draft.name.trim()}>Book</Button>}
      </div>
    </form>
  );
}
function Booking({ data, leave }) {
  const { event: kept, step, phase, busy, error, ticket, drafts } = useBooking();
  const problem = useData((s) => s.problem);
  const name = useData((s) => s.mine?.name ?? "");
  const top = useRef(null);
  useThemeHold();
  useEffect(() => {
    top.current.closest("dialog").scrollTop = 0;
    top.current.focus({ preventScroll: true });
  }, [step]);
  const ms = now(data);
  const listed = data.listings.find((p) => p.id === kept.id);
  const event = listed ?? kept;
  const sea = seaFor(event, seaLevels(data, ms));
  const choices = choicesOf(event, sea, ms);
  const open = choices.filter(isOpen);
  const draft = { quantity: 1, slot: open.length === 1 && choices.length === 1 ? open[0].slot : "", name, ...drafts[kept.id] };
  const locked = ["sending", "checking"].includes(phase);
  // What the page sees now comes first. An old refusal goes when the event has changed since.
  const live = locked || phase === "done" ? null : stopNow(listed, draft, sea, ms);
  const old = error && changing.includes(error.code) && data.revision > error.revision;
  const stop = live ?? (old ? null : error);
  const [title, text] = stop ? words(stop, { event, sea, quantity: draft.quantity, others: open.some((c) => c.slot !== draft.slot) }) : [];
  const fewer = stop?.code === "sold_out" && stop.placesLeft > 0;
  const notice = stop ? (
    <Message
      kind={["offline"].includes(stop.code) ? "offline" : "error"}
      title={title}
      action={fewer && <Button kind="quiet" onClick={() => changeDraft(kept.id, { quantity: stop.placesLeft })}>Change to {stop.placesLeft}</Button>}
    >
      {text}
    </Message>
  ) : problem ? (
    <Message kind="offline" title="Booking needs the internet" action={<TryAgain />}>Your details are kept here.</Message>
  ) : null;
  const shared = { event, draft, notice, stop: live ?? (["sold_out", "slot_started"].includes(stop?.code) ? stop : null) };
  // The reason is always in view, also with large text.
  const said = phase === "checking" ? "checking" : title;
  useEffect(() => {
    if (said) top.current.closest("dialog").querySelector(".message")?.scrollIntoView({ block: "center" });
  }, [said]);
  return (
    <>
      <p ref={top} tabIndex={-1} className={step === "ticket" ? "sr-only" : "step-name"}>{event.name}</p>
      {step === "ticket" ? (
        <>
          <div className="printer">
            <div><TicketCard ticket={ticket} data={data} /></div>
          </div>
          <p className="small muted">It is saved on this phone, in My Trip.</p>
          <div className="sheet-foot">
            <Button kind="quiet" onClick={leave}>Close</Button>
            <Button className="grow" icon={QrCode} onClick={() => { openTicket(ticket.id); leave(); }}>Show QR</Button>
          </div>
        </>
      ) : step === "check" ? <Check {...shared} {...{ phase, busy, problem }} />
        : <Choose {...shared} choices={choices} />}
    </>
  );
}
const titles = { choose: "Book", check: "Check", ticket: "Your ticket" };
/* Lies over every page, so a booking that finishes late can still show its answer. */
export default function BookingHost() {
  const { event, step } = useBooking();
  const sos = useNav((s) => currentPath(s) === "/sos");
  const data = usePublic();
  if (!event || !data || sos) return null;
  return <Sheet title={titles[step]} close={closeBooking}>{(leave) => <Booking data={data} leave={leave} />}</Sheet>;
}
