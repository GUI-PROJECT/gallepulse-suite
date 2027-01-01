import { ArrowLeft, Siren } from "lucide-react";
import { currentPath, goBack, open, useNav } from "./nav";
import Logo from "./Logo";

export default function Top({ onSos }) {
  const path = useNav(currentPath);
  const inside = useNav((s) => s.stacks[s.tab].length > 1);
  return (
    <header className="top">
      {inside ? (
        <button type="button" className="top-back" onClick={goBack}>
          <ArrowLeft size={22} aria-hidden="true" /> Back
        </button>
      ) : (
        <span className="brand"><Logo /><span>GallePulse</span></span>
      )}
      {/* On the SOS screen it is invisible but keeps its space, so nothing moves. */}
      <button
        type="button"
        className={"sos-button" + (path === "/sos" ? " away" : "")}
        onClick={() => {
          open("/sos");
          onSos?.();
        }}
      >
        <Siren size={18} aria-hidden="true" /> SOS
      </button>
    </header>
  );
}
