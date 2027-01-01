import { useEffect, useLayoutEffect, useRef } from "react";
import { ArrowLeft, CalendarDays, Compass, Map, Menu, Siren, Ticket } from "lucide-react";
import { currentKey, currentPath, goBack, keepScroll, open, scrollOf, selectTab, useNav } from "./nav";
import { useKeyboard } from "./keyboard";
import ErrorBoundary from "./ErrorBoundary";
import Logo from "./Logo";

const bar = [
  ["explore", "Explore", Compass],
  ["map", "Map", Map],
  ["events", "Events", CalendarDays],
  ["trip", "My Trip", Ticket],
  ["more", "More", Menu],
];

function Page({ name, move, children }) {
  const main = useRef(null);
  useLayoutEffect(() => {
    main.current.scrollTop = scrollOf(name);
  }, [name]);
  return (
    <main
      ref={main}
      tabIndex={-1}
      data-move={move}
      onScroll={(e) => keepScroll(name, e.currentTarget.scrollTop)}
    >
      <div className="page">{children}</div>
    </main>
  );
}

export default function Shell({ screens }) {
  const state = useNav();
  const typing = useKeyboard((s) => s.shown);
  const path = currentPath(state);
  const key = currentKey(state);
  const inside = state.stacks[state.tab].length > 1;
  const Screen = screens[path] ?? screens["/"];
  const first = useRef(true);
  useEffect(() => {
    // Screen readers start at the new page, not at the button that opened it.
    if (!first.current) document.querySelector("main").focus({ preventScroll: true });
    first.current = false;
  }, [key]);
  return (
    <div className="shell">
      <header className="top">
        {inside ? (
          <button type="button" className="top-back" onClick={goBack}>
            <ArrowLeft size={22} aria-hidden="true" /> Back
          </button>
        ) : (
          <span className="brand"><Logo /><span>GallePulse</span></span>
        )}
        <button
          type="button"
          className="sos-button"
          aria-current={path === "/sos" ? "page" : undefined}
          onClick={() => open("/sos")}
        >
          <Siren size={18} aria-hidden="true" /> SOS
        </button>
      </header>
      <Page key={key} name={key} move={state.move}>
        <ErrorBoundary place={key}><Screen /></ErrorBoundary>
      </Page>
      <nav className="tabs" aria-label="Main" hidden={typing}>
        {bar.map(([tab, label, Icon]) => (
          <button
            key={tab}
            type="button"
            aria-current={tab === state.tab ? "page" : undefined}
            onClick={() => selectTab(tab)}
          >
            <Icon size={23} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
