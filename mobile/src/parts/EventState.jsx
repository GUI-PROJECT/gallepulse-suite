import { CalendarX, CircleSlash, Clock3, Eye, Radio, Ticket } from "lucide-react";

const icons = { book: Ticket, full: CircleSlash, watch: Eye, off: CalendarX, now: Radio, past: Clock3 };
export default function EventState({ state: { kind, words } }) {
  const Icon = icons[kind];
  return <span className={"event-state " + kind}><Icon size={16} aria-hidden="true" />{words}</span>;
}
