import { useEffect, useLayoutEffect, useRef } from "react";
import { CalendarDays, Compass, Map, Menu, Ticket } from "lucide-react";
import { currentKey, currentPath, keepScroll, pageOf, partOf, scrollOf, selectTab, useNav } from "./nav";
import { useKeyboard } from "./keyboard";
import ErrorBoundary from "./ErrorBoundary";
import Top from "./Top";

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

export default function Shell({ screens, children }) {
  const state = useNav();
  const typing = useKeyboard((s) => s.shown);
  const path = currentPath(state);
  const key = currentKey(state);
  const Screen = screens[pageOf(path)] ?? screens["/"];
  const first = useRef(true);
  useEffect(() => {
    // Screen readers start at the new page, not at the button that opened it.
    if (!first.current) document.querySelector("main").focus({ preventScroll: true });
    first.current = false;
  }, [key]);
  return (
    <div className="shell">
      <Top />
      <Page key={key} name={key} move={state.move}>
        <ErrorBoundary place={key}><Screen part={partOf(path)} /></ErrorBoundary>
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
      {children}
    </div>
  );
}
