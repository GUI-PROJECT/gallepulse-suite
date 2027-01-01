import { useState } from "react";
import { ChevronRight, OctagonX } from "lucide-react";
import { Message, SeaStatus, Sheet, seaLook } from "../ui";
import { useData } from "../data/store";
import { galleTime } from "../data/view";
import { now } from "../../../src/office";

const names = (levels, worst) => {
  const same = levels.filter((s) => s.level === worst.level && s.due === worst.due).length - 1;
  return worst.name + (same ? ` and ${same} more` : "");
};
function SeaSheet({ levels, data, close }) {
  return (
    <Sheet title="The sea now" close={close}>
      {levels.map((s) => (
        <SeaStatus
          key={s.name}
          place={s.name}
          level={s.level}
          due={s.due}
          reason={
            s.due
              ? "This advice ended at " + galleTime(s.expiry, now(data))
              : [s.high && "High tide", s.reason, "Until " + galleTime(s.expiry, now(data))].filter(Boolean).join(" · ")
          }
        />
      ))}
      <p className="small muted">Demo advice from GallePulse. Always follow lifeguards and beach flags.</p>
    </Sheet>
  );
}
/* One line for the most serious level. It is always the same height, so a live
   change never moves the page. */
export function SeaLine({ levels, data }) {
  const [all, setAll] = useState(false);
  const { problem, stateAt } = useData();
  if (!levels.length) return <Message kind="warn" title="No sea advice right now">Ask a lifeguard before you swim.</Message>;
  const [worst] = levels;
  const { look, Icon, words } = seaLook(worst.level, worst.due);
  const note = worst.due
    ? "It was: " + seaLook(worst.level).words
    : problem ? "Saved " + galleTime(stateAt) + ", may have changed" : "Until " + galleTime(worst.expiry, now(data));
  return (
    <>
      <button type="button" className={"sea-line " + look} onClick={() => setAll(true)}>
        <Icon size={28} aria-hidden="true" />
        <span className="sea-line-words">
          <strong>{words}</strong>
          <span className="small">Sea at {names(levels, worst)}</span>
          <span className="small">{note}</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
        <span className="sr-only">See all sea levels</span>
      </button>
      {all && <SeaSheet levels={levels} data={data} close={() => setAll(false)} />}
    </>
  );
}
/* A Red warning stays in view under the small header. It covers, never pushes. */
export function SeaStrip({ levels, data }) {
  const [all, setAll] = useState(false);
  const [worst] = levels;
  if (worst?.level !== "Red") return null;
  return (
    <>
      <button type="button" className="sea-strip" onClick={() => setAll(true)}>
        <OctagonX size={20} aria-hidden="true" />
        <span>{worst.due ? "Update due, was Do not swim" : "Do not swim"}: {names(levels, worst)}</span>
      </button>
      {all && <SeaSheet levels={levels} data={data} close={() => setAll(false)} />}
    </>
  );
}
