import "./favourites.css";
import useCompass from "./useCompass";
import ShoreSound from "./ShoreSound";
import { enterPhoto } from "./dive";
import { lazy, Suspense } from "react";
const GeoMap = lazy(() => import("./AreaMap"));
const Admin = lazy(() => import("./Admin"));

import {
  hosted,
  connectCatalogue,
  connectedMode,
  serverOnline,
  watchServer,
  fetchCatalogue,
} from "./data";
import { createEnquiry } from "./enquiries";
import { useSyncExternalStore } from "react";
import { MessageCircle, UserRound } from "lucide-react";
import { Account, Guide, currentVisitor, tripKey } from "./Visitor";
import {
  subscribe,
  snapshot,
  demo,
  upcoming,
  confirmVisitorRevision,
} from "./data";
import { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Menu,
  X,
  Search,
  MapPin,
  Map,
  Landmark,
  Utensils,
  BedDouble,
  CalendarDays,
  Waves,
  Star,
  Clock3,
  Route,
  Check,
  Trash2,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  Compass,
  Plus,
  SlidersHorizontal,
  TriangleAlert,
  Palmtree,
} from "lucide-react";
import { categories, places, byId, cost, isOpen, matches } from "./data";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import photos from "./photos.json";
import { photoURL, photoLabel } from "./photoRefs";
import "./style.css";
import "./coast.css";
import "./theme.css";
import "./sunset.css";
import Spiral from "./Spiral";
import { useApproach, Scrub } from "./Approach";
import { useLiquid } from "./Motion";
import "./motion.css";
import Tide from "./Tide";
import { bindDepth } from "./depth";
import "./depth.css";
import "./discover.css";
import Helix from "./Helix";
import TowerDepth from "./TowerDepth";
import "./voyage.css";
import "./orbit.css";
import "./flight.css";
import "./passage.css";
import "./cinema.css";
import "./visitor.css";
import "./hall.css";
import { passage } from "./Chart";
import ThemeSwitch from "./ThemeSwitch";

const icons = {
  attractions: Landmark,
  beaches: Palmtree,
  food: Utensils,
  hotels: BedDouble,
  events: CalendarDays,
};
const useTrip = create(
  persist(
    (set) => ({
      saved: [],
      trip: [],
      toggle: (key, id) =>
        set((s) => ({
          [key]: s[key].includes(id)
            ? s[key].filter((v) => v !== id)
            : [...s[key], id],
        })),
      move: (i, d) =>
        set((s) => {
          let trip = s.trip.slice();
          const visible = trip.filter(byId);
          const from = trip.indexOf(visible[i]),
            to = trip.indexOf(visible[i + d]);
          if (from < 0 || to < 0) return s;
          [trip[from], trip[to]] = [trip[to], trip[from]];
          return { trip };
        }),
    }),
    { name: tripKey(currentVisitor()) },
  ),
);
window.addEventListener("storage", (e) => {
  if (e.key === useTrip.persist.getOptions().name) {
    if (e.newValue) useTrip.persist.rehydrate();
    else useTrip.setState({ saved: [], trip: [] });
  }
  if (e.key === "gp.profile." + currentVisitor() && !e.newValue) {
    sessionStorage.removeItem("gp.active");
    location.reload();
  }
});

const offline = location.protocol === "file:";
const base = offline ? "#/web" : "/web";
const imageBase = offline ? "./" : "/";
function routeURL() {
  return offline
    ? new URL(location.hash.slice(1) || "/web", "https://gallepulse.invalid")
        .href
    : location.href;
}
function go(path = "", replace = false) {
  const next = (base + path).replace(/^#/, "").split("?")[0];
  if (
    !replace &&
    new URL(routeURL()).pathname !== next &&
    !document.documentElement.classList.contains("diving")
  ) {
    passage(() => commitRoute(path));
  } else commitRoute(path, replace);
}
function commitRoute(path = "", replace = false) {
  const current = offline ? location.hash : location.pathname + location.search;
  if (current === base + path && !replace) {
    window.dispatchEvent(new Event("navigate"));
    if (scrollY > 80)
      passage(() => window.scrollTo({ top: 0, behavior: "instant" }));
    else window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  history[replace ? "replaceState" : "pushState"](
    { internal: true },
    "",
    base + path,
  );
  window.dispatchEvent(new Event("navigate"));
  if (!replace)
    requestAnimationFrame(() => {
      const h = document.querySelector("h1");
      if (h) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    });
  if (!replace) window.scrollTo({ top: 0, behavior: "instant" });
}
function Link({ to, children, ...props }) {
  return (
    <a
      {...props}
      href={base + to}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const source = e.currentTarget;
        if (source.closest(".card,.compassCard"))
          history.replaceState(
            { ...history.state, returnTo: to, top: scrollY },
            "",
          );
        const photo =
          source.querySelector(".depthPhoto img") ||
          source
            .closest(".compassCard")
            ?.querySelector('.compassView[data-current="true"] img') ||
          source
            .closest(".spotlight")
            ?.querySelector('.storyFrame[aria-hidden="false"] img');
        if (photo) enterPhoto(photo, () => flushSync(() => commitRoute(to)));
        else go(to);
      }}
    >
      {children}
    </a>
  );
}
function Brand() {
  return (
    <Link to="" className="brand">
      <img src={imageBase + "mark.svg"} alt="" />
      GallePulse
    </Link>
  );
}
function Photo({ index, alt = "", className = "" }) {
  return (
    <img
      className={"photo photo-" + index + " " + className}
      alt={alt ? photoLabel(index, alt) : ""}
      data-photo={index}
      src={window.galleDeck?.[index] ?? photoURL(index)}
      decoding="async"
      fetchPriority={index === 11 ? "high" : "auto"}
    />
  );
}
function Header({ page, open, user }) {
  const [scrolled, setScrolled] = useState(() => scrollY > 12);
  useEffect(() => {
    const sync = () => setScrolled(scrollY > 12);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);
  const [menu, setMenu] = useState("");
  const n = useTrip((s) => s.saved.filter(byId).length);
  const menuButton = useRef(null);
  const navigation = useRef(null);
  useEffect(() => {
    if (menu === "mobile") navigation.current.querySelector("a")?.focus();
  }, [menu]);
  useEffect(() => {
    let close = (e) => {
      if (
        e.key === "Escape" &&
        navigation.current?.classList.contains("mobile")
      )
        menuButton.current?.focus();
      if (
        !e.target.closest?.("header") ||
        e.key === "Escape" ||
        e.type === "navigate"
      )
        setMenu("");
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("navigate", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      window.removeEventListener("navigate", close);
    };
  }, []);
  const toggle = (kind) => setMenu(menu === kind ? "" : kind);
  const links = [
    ["", "Home"],
    ["explore", "Explore"],
    ["events", "Events"],
    ["map", "Map"],
    ["contact", "Contact"],
  ];
  return (
    <header className={page ? "solid" : scrolled ? "anchored" : ""}>
      <div className="wrap bar">
        <Brand />
        <nav
          ref={navigation}
          id="main-navigation"
          className={menu === "mobile" ? "mobile" : ""}
        >
          {links.map(([id, name]) =>
            id === "explore" ? (
              <div key={id} className="explorer">
                <button
                  className={
                    [
                      "explore",
                      "food",
                      "beaches",
                      "attractions",
                      "hotels",
                    ].includes(page)
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    menu === "mobile" ? go("/explore") : toggle("explore")
                  }
                  aria-expanded={menu === "explore"}
                >
                  Explore {menu !== "mobile" && <ChevronDown size={15} />}
                </button>
                {menu === "explore" && (
                  <div className="pop">
                    {Object.entries({
                      explore: "All places",
                      ...categories,
                    }).map(([key, title]) => {
                      let Icon = icons[key] || Compass;
                      return (
                        <Link key={key} to={"/" + key}>
                          <Icon />
                          {title}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={id}
                className={page === id ? "active" : ""}
                to={id ? "/" + id : ""}
              >
                {name}
              </Link>
            ),
          )}
          <button
            className="mobileExtra"
            onClick={() => {
              setMenu("");
              open("account");
            }}
          >
            <UserRound />
            {user ? "My profile" : "Sign in / Sign up"}
          </button>
          <button
            className="mobileExtra"
            onClick={() => {
              setMenu("");
              open("guide");
            }}
          >
            <MessageCircle />
            Ask Galle
          </button>
        </nav>
        <div className="actions">
          <button
            className="utility"
            title="Ask Galle"
            aria-label="Ask Galle"
            onClick={() => open("guide")}
          >
            <MessageCircle size={21} />
          </button>
          <button
            className="utility"
            title={user || "Sign in / Sign up"}
            aria-label={user ? "My profile" : "Sign in / Sign up"}
            onClick={() => open("account")}
          >
            {user ? (
              <b>{user.slice(0, 1).toUpperCase()}</b>
            ) : (
              <UserRound size={21} />
            )}
          </button>
          <ThemeSwitch />
          <button
            className="saved"
            aria-label={"Saved places, " + n}
            onClick={() => open("saved")}
          >
            <Heart size={21} fill={n ? "currentColor" : "none"} />
            <span>Saved{n ? " (" + n + ")" : ""}</span>
          </button>
          <button
            aria-label="Plan a trip"
            className="pill trip"
            onClick={() => open("trip")}
          >
            <Route />
            <span>Plan a trip</span>
          </button>
          <button
            className="hamb"
            aria-label="Menu"
            ref={menuButton}
            aria-controls="main-navigation"
            aria-expanded={menu === "mobile"}
            onClick={() => toggle("mobile")}
          >
            {menu === "mobile" ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
function SearchBar({ initial = "", onSearch }) {
  const [val, setVal] = useState(initial),
    [focused, setFocus] = useState(false);
  const hits = places.filter((p) => matches(p, val)).slice(0, 5);
  return (
    <form
      className="search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setFocus(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setFocus(false);
        onSearch(val.trim());
      }}
    >
      <Search size={23} />
      <input
        type="search"
        aria-label="Search Galle"
        placeholder="Search Galle…"
        value={val}
        onChange={(e) => {
          setVal(e.target.value);
          setFocus(true);
        }}
        onFocus={() => setFocus(true)}
      />
      <button className="pill primary">
        Search <ArrowRight size={18} />
      </button>
      {focused && val.trim() && (
        <div className="pop results">
          {hits.map((p) => (
            <Link key={p.id} to={"/place/" + p.id}>
              <MapPin />
              {p.name}
              <small>{categories[p.type]}</small>
            </Link>
          ))}
          {!hits.length && <p>No matches. Try “Fort” or “beach”.</p>}
        </div>
      )}
    </form>
  );
}
function Credits() {
  return (
    <section className="credits">
      <h3>Inside the lantern</h3>
      <p>
        The simulated interior combines two photographs from Rhode Island, USA,
        projected onto the glass and window and relit for night.
      </p>
      <p>
        <a
          href="https://commons.wikimedia.org/wiki/File:Rose_Island_Light_Fresnal_Lens.jpg"
          target="_blank"
          rel="noreferrer"
        >
          Rose Island lens · Bduffey94 (CC0)
        </a>
      </p>
      <p>
        <a
          href="https://commons.wikimedia.org/wiki/File:Lightkeeper_View,_Southeast_Lighthouse,_Block_Island,_RI.jpg"
          target="_blank"
          rel="noreferrer"
        >
          Southeast Lighthouse window · Jill24295
        </a>
        . Original and adapted window view under{" "}
        <a
          href="https://creativecommons.org/licenses/by-sa/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY-SA 4.0
        </a>
        .
      </p>
      <h3>Films</h3>
      <p>
        Silent excerpts and cover frames under the{" "}
        <a
          href="https://www.pexels.com/license/"
          target="_blank"
          rel="noreferrer"
        >
          Pexels license
        </a>
        . Scene links suggest places to visit.
      </p>
      <p>
        <a
          href="https://www.pexels.com/video/29299175/"
          target="_blank"
          rel="noreferrer"
        >
          Tropical sunset · Eleonora Grigoryan
        </a>{" "}
        (illustrative)
      </p>
      <p>
        <a
          href="https://www.pexels.com/video/12597385/"
          target="_blank"
          rel="noreferrer"
        >
          Sri Lankan coast · Atlantic Ambience
        </a>
      </p>
      <p>
        <a
          href="https://www.pexels.com/video/32614257/"
          target="_blank"
          rel="noreferrer"
        >
          Galle Fort · Eslam Mohammed Abdelmaksoud
        </a>
      </p>
      <p>
        <a
          href="https://www.pexels.com/video/32614264/"
          target="_blank"
          rel="noreferrer"
        >
          Fort aerial · Eslam Mohammed Abdelmaksoud
        </a>
      </p>
      <h3>Photography</h3>
      <p>
        Lighthouse loading study ·{" "}
        <a
          href="https://www.pexels.com/photo/a-lighthouse-with-palm-trees-in-the-background-27669307/"
          target="_blank"
          rel="noreferrer"
        >
          Thilina Alagiyawanna · Pexels
        </a>
      </p>
      <p>
        Galle Lighthouse by day ·{" "}
        <a
          href="https://www.pexels.com/photo/white-lighthouse-and-green-trees-near-the-sea-6624969/"
          target="_blank"
          rel="noreferrer"
        >
          Charith Kodagoda · Pexels
        </a>
      </p>
      <p>
        Galle Lighthouse at night ·{" "}
        <a
          href="https://unsplash.com/photos/lighthouse-illuminated-at-night-with-a-busy-street-iOhQxUsyD4s"
          target="_blank"
          rel="noreferrer"
        >
          Zoshua Colah · Unsplash
        </a>
      </p>
      <p>
        Wikimedia Commons · Original photographs displayed with responsive
        cropping. Hotel and dining images illustrate the type of experience.
      </p>
      {Object.entries(photos).map(([id, p]) => (
        <article key={id}>
          <Photo index={id} />
          <div>
            <a href={p.src} target="_blank" rel="noreferrer">
              {p.label} ↗
            </a>
            <p>
              {p.author} ·{" "}
              <a href={p.url} target="_blank" rel="noreferrer">
                {p.lic}
              </a>
            </p>
          </div>
        </article>
      ))}
    </section>
  );
}
function Hero() {
  const hero = useRef(null);
  const lighthouse = byId("galle-lighthouse");
  useApproach(hero);
  return (
    <div className="approach">
      <div className="hallAnchor" aria-hidden="true">
        <div className="hallClip">
          <div className="lightHall">
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
      <section className="hero" ref={hero}>
        <Tide scene={0} />
        <div className="scenery" aria-hidden="true">
          <div className="reel lighthouse-study current">
            <img
              className="approachStill"
              alt=""
              src={imageBase + "lighthouse-study.jpg"}
              fetchPriority="high"
            />
            {__ORBIT_CLIP__ ? (
              <Scrub src={imageBase + "galle-orbit.mp4"} />
            ) : (
              <Spiral />
            )}
          </div>
        </div>
        <div className="wrap inside">
          <div className="intro">
            <div className="eyebrow">
              <span /> Southern Sri Lanka
            </div>
            <h1>
              Discover <em>Galle</em>
            </h1>
            <p className="sceneStory">
              Start at the lighthouse on the southern ramparts.
            </p>
            <SearchBar
              onSearch={(v) =>
                go("/explore" + (v ? "?q=" + encodeURIComponent(v) : ""))
              }
            />
            <div className="suggest">
              <span>Popular</span>
              <Link
                to={byId("galle-fort") ? "/place/galle-fort" : "/attractions"}
              >
                {byId("galle-fort")?.name || "Attractions"}
              </Link>
              <Link to="/beaches">Beaches</Link>
              <Link to="/food">Local food</Link>
            </div>
          </div>
          <button
            className="down"
            aria-label="Explore categories"
            onClick={() =>
              passage(() =>
                document.querySelector(".stairRail")?.scrollIntoView({
                  behavior: "instant",
                }),
              )
            }
          >
            <span>Scroll to explore</span>
            <ChevronDown size={17} />
          </button>
          <div className="controls">
            <Link
              className="caption"
              to={lighthouse ? "/place/galle-lighthouse" : "/explore"}
            >
              <MapPin size={18} />
              <span>{lighthouse ? "Galle Lighthouse" : "Explore Galle"}</span>
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
function Save({ p }) {
  const { saved, toggle } = useTrip(),
    yes = saved.includes(p.id);
  return (
    <button
      aria-label={(yes ? "Unsave " : "Save ") + p.name}
      aria-pressed={yes}
      className="save"
      onClick={() => toggle("saved", p.id)}
    >
      <Heart size={19} fill={yes ? "currentColor" : "none"} />
    </button>
  );
}
// Keep the hit area fixed while the panel leans towards the pointer.
function lean(event) {
  if (
    event.pointerType === "touch" ||
    matchMedia("(prefers-reduced-motion:reduce)").matches
  )
    return;
  const panel = event.currentTarget,
    rect = panel.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5,
    y = (event.clientY - rect.top) / rect.height - 0.5;
  panel.style.setProperty("--lean-x", -y * 5 + "deg");
  panel.style.setProperty("--lean-y", x * 6 + "deg");
  panel.style.setProperty(
    "--glint",
    (x + 0.5) * 100 + "% " + (y + 0.5) * 100 + "%",
  );
}
function settlePanel(event) {
  for (const key of ["--lean-x", "--lean-y", "--glint"])
    event.currentTarget.style.removeProperty(key);
}
const tiltEvents = {
  onPointerMove: lean,
  onPointerLeave: settlePanel,
  onPointerCancel: settlePanel,
};
function Card({ p, highlight }) {
  return (
    <div className="depthSlot">
      <article
        className="card"
        onMouseEnter={() => highlight?.(p.id)}
        onFocus={() => highlight?.(p.id)}
      >
        <Link to={"/place/" + p.id}>
          <div className="cardimg">
            <div className="depthPhoto">
              <Photo index={p.img} alt={p.name} />
            </div>
            <span className="kind">
              {p.status === "suspended"
                ? "Suspended · "
                : p.isNew
                  ? "New · "
                  : p.featured
                    ? "Featured · "
                    : ""}
              {categories[p.type]}
            </span>
          </div>
          <div className="meta">
            <span>{p.area}</span>
            <span>
              <Star fill="currentColor" size={14} />
              {p.rating}
            </span>
          </div>
          <h3>
            <ArrowRight className="workArrow" aria-hidden="true" />
            {p.name}
          </h3>
          <div className="facts">
            <span>{cost(p)}</span>
            <span>{p.distance}</span>
            <span>
              {p.type !== "events" && (isOpen(p) ? "Open · " : "Closed · ")}
              {p.hours}
            </span>
          </div>
        </Link>
        <Save p={p} />
      </article>
    </div>
  );
}
function Title({ children, to, label }) {
  return (
    <div className="sectiontitle">
      <h2>{children}</h2>
      {to && (
        <Link className="textlink" to={to}>
          {label}
          <ArrowUpRight size={19} />
        </Link>
      )}
    </div>
  );
}
function FortFilm({ playing, film = "fort" }) {
  const ref = useRef(null);
  useEffect(() => {
    const video = ref.current;
    let visible = false;
    function sync() {
      if (playing && visible && !document.hidden) {
        if (!video.hasAttribute("src")) video.src = imageBase + film + ".mp4";
        video.play().catch(() => {});
      } else video.pause();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      video.pause();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [playing, film]);
  return (
    <video
      ref={ref}
      autoPlay={playing}
      muted
      playsInline
      loop
      disablePictureInPicture
      disableRemotePlayback
      aria-label={
        film.startsWith("surf-")
          ? undefined
          : "Aerial view of Galle Fort ramparts"
      }
      poster={imageBase + film + ".jpg"}
      preload="none"
    />
  );
}
function Spotlight({ playing }) {
  const [index, setIndex] = useState(0);
  const features = [
    [
      "rampart-walk",
      11,
      "Golden hour on the ramparts",
      "Follow the old walls towards the lighthouse as the afternoon light turns the stone to gold.",
    ],
    [
      "unawatuna-beach",
      49,
      "A morning in Unawatuna",
      "Start at the water’s edge, then follow the curve of the beach to the cafés under the palms.",
    ],
    [
      "maritime-museum",
      56,
      "Stories from the harbour",
      "Step inside the old warehouse to explore Galle’s maritime past, from fishing boats to ocean trade.",
    ],
  ];
  const track = useRef(null);
  const touch = useRef(null);
  const jump = useRef(null);
  useEffect(() => {
    const rail = track.current;
    const panel = rail.firstElementChild;
    const header = document.querySelector("header");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let distance = 0,
      inset = 0,
      frame = 0;
    function sync() {
      frame = 0;
      if (!distance) return;
      const progress = Math.max(
        0,
        Math.min(1, (inset - rail.getBoundingClientRect().top) / distance),
      );
      panel.style.setProperty("--reading", progress);
      setIndex(Math.round(progress * 2));
    }
    function scroll() {
      if (!frame && distance) frame = requestAnimationFrame(sync);
    }
    function measure() {
      const top = header.offsetHeight + 12;
      const spare = innerHeight - top - panel.offsetHeight;
      inset = Math.round(top + Math.max(0, spare / 2));
      distance =
        reduced.matches || spare < 0
          ? 0
          : Math.round(innerHeight * (innerWidth < 821 ? 0.48 : 1.35));
      rail.style.setProperty("--distance", distance + "px");
      rail.style.setProperty("--inset", inset + "px");
      rail.classList.toggle("pinned", Boolean(distance));
      scroll();
    }
    jump.current = (i) => {
      if (!distance) return setIndex(i);
      window.scrollTo({
        top:
          scrollY +
          rail.getBoundingClientRect().top -
          inset +
          (distance * i) / 2,
        behavior: "smooth",
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(header);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", scroll, { passive: true });
    reduced.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", scroll);
      reduced.removeEventListener("change", measure);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="storyRail" ref={track}>
      <section
        className="spotlight"
        {...tiltEvents}
        aria-label="Editor's picks"
        data-pick={index}
        onTouchStart={(e) => {
          touch.current = e.touches.length === 1 ? e.touches[0] : null;
        }}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const dx = touch.current.clientX - e.changedTouches[0].clientX;
          const dy = touch.current.clientY - e.changedTouches[0].clientY;
          touch.current = null;
          if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5))
            jump.current(Math.min(2, Math.max(0, index + Math.sign(dx))));
        }}
      >
        <div className="featurePhoto">
          {features.map(([slug, img], j) => (
            <div
              className="storyFrame"
              key={slug}
              aria-hidden={j !== index}
              style={{ "--offset": j - index }}
            >
              {j === 0 && <FortFilm playing={playing && index === 0} />}
              <Photo
                index={img}
                alt={photoLabel(img)}
                className="visibleScene"
              />
            </div>
          ))}
        </div>
        <div className="featureText">
          <div className="eyebrow">
            <span />
            Editor's picks
          </div>
          <div className="storyStack" aria-live="polite">
            {features.map(([slug, , name, description], j) => (
              <div
                key={slug}
                className="story"
                aria-hidden={j !== index}
                style={{ "--offset": j - index }}
              >
                <h2>{name}</h2>
                <p>{description}</p>
                {j === index && (
                  <Link to={byId(slug) ? "/place/" + slug : "/explore"}>
                    View details <ArrowUpRight size={18} />
                  </Link>
                )}
              </div>
            ))}
          </div>
          <div className="storyNav" style={{ "--pick": index }}>
            {features.map(([slug, , name], j) => (
              <button
                key={slug}
                onClick={() => jump.current(j)}
                aria-label={name}
                aria-pressed={index === j}
              >
                0{j + 1}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
const destinations = Object.entries(categories).slice(0, 4);
function Discover() {
  // Keep the angle continuous across the last/first seam.
  const [turn, rotate] = useState(0);
  const index = ((turn % 4) + 4) % 4;
  const controls = useRef(null);
  const step = (direction) => controls.current?.(direction);
  function select(i) {
    const delta = i - index;
    step(Math.abs(delta) > 2 ? delta - Math.sign(delta) * 4 : delta);
  }
  const drag = useRef(null);
  const wheel = useRef({ time: 0, total: 0 });
  const deck = useRef(null);
  const rail = useRef(null);
  useEffect(() => {
    const root = rail.current;
    const stage = root.firstElementChild;
    const header = document.querySelector("header");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const cards = deck.current;
    let travel = 0,
      top = 0,
      frame = 0,
      position = 0,
      goal = 0,
      last = 0,
      offset = 0,
      anchor = 0,
      current = 0;
    // One continuous quarter turn per interval. Small rests frame each
    // photograph, and reversing scroll follows exactly the same path.
    function path() {
      if (!travel) return 0;
      const raw = Math.max(
        0,
        Math.min(3, ((top - root.getBoundingClientRect().top) * 3) / travel),
      );
      const base = Math.floor(raw);
      const t = Math.min(1, Math.max(0, (raw - base - 0.08) / 0.84));
      return base + t * t * (3 - 2 * t);
    }
    function paint(now) {
      frame = 0;
      const delta = Math.min(48, Math.max(1, now - last));
      last = now;
      position += (goal - position) * (1 - Math.exp(-delta / 86));
      if (Math.abs(goal - position) < 0.0005 || reduced.matches)
        position = goal;
      cards.style.setProperty("--turn", position);
      const nearest = Math.round(position);
      if (nearest !== current) {
        current = nearest;
        rotate(current);
      }
      if (position !== goal) frame = requestAnimationFrame(paint);
    }
    function seek(value) {
      if (goal === value) return;
      goal = value;
      if (!frame) {
        last = performance.now() - 12;
        frame = requestAnimationFrame(paint);
      }
    }
    function scroll() {
      const value = path();
      // Blend a manual selection back onto whole steps over the next interval.
      const blend = Math.min(1, Math.abs(value - anchor) * 2);
      seek(
        value +
          offset +
          (Math.round(offset) - offset) * blend * blend * (3 - 2 * blend),
      );
    }
    controls.current = (direction) => {
      const destination = Math.round(goal) + direction;
      anchor = path();
      offset = destination - anchor;
      seek(destination);
    };
    function measure() {
      top = header.offsetHeight;
      travel =
        !reduced.matches && stage.offsetHeight + top <= innerHeight + 1
          ? Math.round(
              Math.min(innerHeight, 1000) * (innerWidth < 821 ? 1.72 : 2.35),
            )
          : 0;
      root.style.setProperty("--travel", travel + "px");
      root.style.setProperty("--top", top + "px");
      scroll();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(header);
    measure();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", measure);
    reduced.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", measure);
      reduced.removeEventListener("change", measure);
    };
  }, []);
  useEffect(() => {
    if (deck.current.contains(document.activeElement)) {
      deck.current
        .querySelector('[data-order="0"] a')
        .focus({ preventScroll: true });
    }
  }, [index]);
  const suppress = useRef(false);
  function moveCard(event) {
    const origin = drag.current;
    if (!origin || origin.id !== event.pointerId) return;
    const dx = event.clientX - origin.x;
    if (!origin.moving) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(event.clientY - origin.y))
        return;
      origin.moving = true;
      deck.current.setPointerCapture(event.pointerId);
      deck.current.classList.add("dragging");
    }
    const amount = Math.min(0.49, Math.max(-0.49, dx / origin.width));
    deck.current.style.setProperty("--pull", amount);
  }
  function release(event) {
    const origin = drag.current;
    if (!origin || origin.id !== event.pointerId) return;
    drag.current = null;
    deck.current.classList.remove("dragging");
    deck.current.style.removeProperty("--pull");
    const dx = event.clientX - origin.x,
      dy = event.clientY - origin.y;
    if (origin.moving) suppress.current = true;
    if (
      event.type === "pointerup" &&
      Math.abs(dx) > 45 &&
      Math.abs(dx) > Math.abs(dy)
    ) {
      suppress.current = true;
      step(dx < 0 ? 1 : -1);
    }
  }
  return (
    <div className="stairRail" ref={rail}>
      <section
        className="discover"
        aria-label="Explore by category"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            step(event.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        <div className="oceanLines" aria-hidden="true" />
        <div className="wrap discoveryLayout">
          <Helix />
          <div className="directory">
            <h2>
              Explore <em>Galle</em>
            </h2>
            <div className="choices">
              {destinations.map(([key, title], i) => (
                <button
                  key={key}
                  aria-pressed={i === index}
                  onClick={() => select(i)}
                >
                  <span>0{i + 1}</span>
                  {title}
                </button>
              ))}
            </div>
            <Link to="/explore" className="textlink">
              View all places <ArrowUpRight size={17} />
            </Link>
          </div>
          <div
            className="categories"
            ref={deck}
            style={{ "--current-step": index }}
            onWheel={(e) => {
              if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
              const now = performance.now();
              if (now - wheel.current.time > 200) wheel.current.total = 0;
              wheel.current.time = now;
              if (Math.abs(wheel.current.total) >= 65) return;
              wheel.current.total += e.deltaX;
              if (Math.abs(wheel.current.total) >= 65)
                step(Math.sign(wheel.current.total));
            }}
            onDragStart={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              suppress.current = false;
              if (!e.isPrimary || e.button !== 0) return;
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                id: e.pointerId,
                width: deck.current.offsetWidth,
                moving: false,
              };
            }}
            onPointerMove={moveCard}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={(event) => {
              if (event.target === event.currentTarget) release(event);
            }}
            onClickCapture={(e) => {
              if (suppress.current && e.detail) {
                e.preventDefault();
                e.stopPropagation();
                suppress.current = false;
              }
            }}
          >
            {destinations.map(([key, title], j) => {
              const order = (j - index + 4) % 4;
              return (
                <div
                  key={key}
                  className="depthSlot"
                  data-order={order}
                  data-far={Math.abs(j - index) === 3 ? "true" : undefined}
                  style={{ "--slot": j }}
                  onClickCapture={(e) => {
                    if (order) {
                      e.preventDefault();
                      e.stopPropagation();
                      select(j);
                    }
                  }}
                >
                  <Link
                    to={"/" + key}
                    className="category"
                    tabIndex={order ? -1 : 0}
                    aria-hidden={order !== 0}
                  >
                    <div className="depthPhoto">
                      <Photo index={[32, 54, 66, 82][j]} />
                    </div>
                    <div className="categoryIcon">0{j + 1} / 04</div>
                    <div className="catlabel">
                      <h3>{title}</h3>
                      <span>
                        {places.filter((p) => p.type === key).length} places{" "}
                        <ArrowUpRight size={21} />
                      </span>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
          <div className="deckNav">
            <button
              className="circle"
              aria-label="Previous category"
              onClick={() => step(-1)}
            >
              <ArrowLeft />
            </button>
            <span aria-live="polite">
              <span className="sr-only">{destinations[index][1]}</span>0
              {index + 1} <i /> 04
            </span>
            <button
              className="circle"
              aria-label="Next category"
              onClick={() => step(1)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function Panorama({ items, events = false }) {
  const { stage, index, jump } = useCompass(items, events);
  const touch = useRef(null);
  if (!items.length)
    return (
      <p>
        {events
          ? "No upcoming events right now."
          : "More local favourites coming soon."}
      </p>
    );
  const noun = events ? "event" : "favourite";
  const current = items[index];
  // The hotel's cover is an archival sign. Use its gallery view in the panorama.
  const scenePhoto = (p) => (p.img === 123 && p.other ? p.other : p.img);

  function move(delta) {
    const next = (index + delta + items.length) % items.length;
    jump.current(next);
  }
  return (
    <div className="compassRail">
      <section
        aria-label={events ? "Upcoming events" : "Local favourites"}
        aria-roledescription="carousel"
        className="compassCard"
        ref={stage}
        data-events={events}
        onKeyDown={(e) => {
          if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }}
        onTouchStart={(e) => {
          touch.current = e.touches[0];
        }}
        onTouchEnd={(e) => {
          const last = e.changedTouches[0],
            first = touch.current;
          touch.current = null;
          if (!first) return;
          const dx = last.clientX - first.clientX;
          if (
            Math.abs(dx) >
            Math.max(42, Math.abs(last.clientY - first.clientY) * 1.4)
          )
            move(dx < 0 ? 1 : -1);
        }}
      >
        <div className="compassScenes" aria-hidden="true">
          {items.map((p) => (
            <div
              className="compassView"
              key={p.id}
              data-current={p.id === current.id}
            >
              <Photo index={scenePhoto(p)} />
              {!events && (
                <>
                  <div className="outerGlass">
                    <Photo index={scenePhoto(p)} />
                  </div>
                  <div className="innerGlass">
                    <Photo index={scenePhoto(p)} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
        <div className="compassBar">
          <span>
            {String(index + 1).padStart(2, "0")} <i />{" "}
            {String(items.length).padStart(2, "0")}
          </span>
          <Save p={current} />
        </div>
        <div className="compassTitle" aria-live="polite" aria-atomic="true">
          <Link to={"/place/" + current.id}>
            <h3 key={current.id}>{current.name}</h3>
            <span>{current.area}</span>
            {events && (
              <small>
                {current.hours} · {cost(current)}
              </small>
            )}
          </Link>
        </div>
        <div className="compassNav">
          <div className="compassPicks">
            {items.map((p, i) => (
              <button
                type="button"
                key={p.id}
                aria-label={"Preview " + p.name}
                title={p.name}
                aria-pressed={i === index}
                onClick={() => move(i - index)}
              >
                <Photo index={scenePhoto(p)} />
              </button>
            ))}
          </div>
          <Link className="compassLink" to={"/place/" + current.id}>
            View details <ArrowUpRight size={17} />
          </Link>
          <div className="compassArrows">
            <button
              aria-label={"Previous " + noun}
              disabled={items.length === 1}
              onClick={() => move(-1)}
            >
              <ArrowLeft size={18} />
            </button>
            <button
              aria-label={"Next " + noun}
              disabled={items.length === 1}
              onClick={() => move(1)}
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
        <div className="compassProgress" aria-hidden="true" />
      </section>
    </div>
  );
}

function Home({ open }) {
  const [playing] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  return (
    <>
      <Hero />
      <Discover />
      <div className="quick wrap">
        <Link to="/explore">
          All places <ArrowUpRight size={16} />
        </Link>
        <button onClick={() => open("sea")}>
          <Waves size={18} />
          Sample coast · {demo.coast[0]}
        </button>
        <button onClick={() => open("guide")}>
          <MessageCircle size={18} />
          Ask Galle
        </button>
      </div>
      <main className="wrap">
        <Spotlight playing={playing} />
        <section className="section">
          <Title to="/map" label="Explore map">
            Local <em>favourites</em>
          </Title>
          <Panorama
            items={[...places]
              .sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
              .slice(0, 4)}
          />
        </section>
        <button className="sea" onClick={() => open("sea")}>
          <Waves />
          <b>Coastal conditions</b>
          <span>{demo.coast[0]} · Fort Ramparts</span>
          <small>
            {demo.coast.slice(1).some((v) => v.includes("High"))
              ? "Sample · Other beach alerts"
              : "Sample report"}
          </small>
          <ArrowRight />
        </button>
        <section className="section">
          <Title to="/events" label="All events">
            What's on in <em>Galle</em>
          </Title>
          <Panorama events items={places.filter(upcoming).slice(0, 4)} />
        </section>
      </main>
    </>
  );
}

function AreaMap(props) {
  return (
    <Suspense
      fallback={
        <p role="status" className="wrap">
          Loading map…
        </p>
      }
    >
      <GeoMap {...props} navigate={go} />
    </Suspense>
  );
}
function Browse({ page, query }) {
  const params = new URLSearchParams(query);
  const q = params.get("q") || "",
    type = categories[page] ? page : params.get("type") || "";
  const [focus, setFocus] = useState("");
  const map = page === "map" || params.has("map");
  function update(key, val) {
    if (val) params.set(key, val);
    else params.delete(key);
    go("/" + page + (params.size ? "?" + params : ""), true);
  }
  function changeCategory(next) {
    params.delete("type");
    if (map) params.set("map", "1");
    if (next !== "food" && next !== "explore") params.delete("diet");
    if (next !== "hotels") params.delete("available");
    if (next === "events") params.delete("open");
    if (
      (next === "hotels" && ["free", "low"].includes(params.get("price"))) ||
      (next !== "hotels" &&
        ["budget", "premium", "stay"].includes(params.get("price")))
    )
      params.delete("price");
    go("/" + next + (params.size ? "?" + params : ""));
  }
  const results = places.filter(
    (p) =>
      (!type || p.type === type) &&
      matches(p, q) &&
      (!params.has("available") || p.available) &&
      (!params.get("rating") || p.rating >= 4.8) &&
      (!params.get("diet") ||
        p.tags.toLowerCase().includes(params.get("diet"))) &&
      (!params.has("open") || (p.type !== "events" && isOpen(p))) &&
      (!params.has("price") ||
        (params.get("price") === "free"
          ? p.price === "Free"
          : params.get("price") === "premium"
            ? Number(p.price.replaceAll(",", "")) > 25000
            : p.price === "Free" ||
              Number(p.price.replaceAll(",", "")) <=
                { stay: 25000, budget: 15000, low: 2500 }[
                  params.get("price")
                ])),
  );
  const filters = [
    [
      "price",
      "Any price",
      type === "hotels"
        ? [
            ["budget", "Up to LKR 15,000"],
            ["stay", "Up to LKR 25,000"],
            ["premium", "Over LKR 25,000"],
          ]
        : [
            ["free", "Free"],
            ["low", "Up to LKR 2,500"],
            ...(!type ? [["stay", "Up to LKR 25,000"]] : []),
          ],
    ],
    ["rating", "Any rating", [["high", "4.8 and up"]]],
    ...(!type || type === "food"
      ? [
          [
            "diet",
            "All diets",
            [
              ["vegetarian", "Vegetarian"],
              ["halal", "Halal"],
            ],
          ],
        ]
      : []),
  ];
  return (
    <main className="wrap sub">
      <div className="row">
        <h1>
          {categories[page] ||
            (page === "map" ? "Explore the map" : "Explore Galle")}
        </h1>
        <SearchBar key={q} initial={q} onSearch={(v) => update("q", v)} />
      </div>
      <select
        aria-label="Browse category"
        className="categorySelect"
        value={type || "explore"}
        onChange={(event) => changeCategory(event.target.value)}
      >
        {Object.entries({ explore: "All categories", ...categories }).map(
          ([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ),
        )}
      </select>
      <div className="tabs">
        {Object.entries({ explore: "All", ...categories }).map(([k, t]) => (
          <button
            className={(type || "explore") === k ? "selected" : ""}
            key={k}
            onClick={() => changeCategory(k)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="filters">
        <SlidersHorizontal size={18} />
        {filters.map(([k, t, list]) => (
          <select
            aria-label={t}
            key={k}
            value={params.get(k) || ""}
            onChange={(e) => update(k, e.target.value)}
          >
            <option value="">{t}</option>
            {list.map(([id, n]) => (
              <option value={id} key={id}>
                {n}
              </option>
            ))}
          </select>
        ))}
        {type !== "events" && (
          <label>
            <input
              type="checkbox"
              checked={params.has("open")}
              onChange={(e) => update("open", e.target.checked ? "1" : "")}
            />
            Open now
          </label>
        )}
        {type === "hotels" && (
          <label>
            <input
              type="checkbox"
              checked={params.has("available")}
              onChange={(e) => update("available", e.target.checked ? "1" : "")}
            />
            Available
          </label>
        )}
        <button
          onClick={() => go("/" + (type || "explore") + (map ? "?map=1" : ""))}
        >
          Clear all
        </button>
        <button
          className="pill primary"
          onClick={() =>
            page === "map"
              ? go("/explore" + query)
              : update("map", map ? "" : "1")
          }
        >
          {map ? (
            <>
              <LayoutGrid />
              List view
            </>
          ) : (
            <>
              <Map />
              Map view
            </>
          )}
        </button>
      </div>
      <p className="count" aria-live="polite">
        {results.length} results {q && " for “" + q + "”"} · Sample day,{" "}
        {demo.time}
      </p>
      {!results.length ? (
        <Empty
          title="No matches here"
          text="Try a wider price range or a different search."
        />
      ) : (
        <div className={map ? "split" : ""}>
          <div className="grid4" key={query}>
            {results.map((p) => (
              <Card p={p} key={p.id} highlight={setFocus} />
            ))}
          </div>
          {map && <AreaMap items={results} focus={focus} />}
        </div>
      )}
    </main>
  );
}
function Detail({ p, open }) {
  const offer = demo.offers.find(
    (o) => o.place === p.id && demo.time >= o.start && demo.time < o.end,
  );
  const { trip, toggle } = useTrip();
  const gallery = p.images || [p.img, p.other];
  const [selected, set] = useState(0);
  const slide = selected % gallery.length;
  const [direction, travel] = useState(1);
  const change = (dir) => {
    travel(dir);
    set((v) => (v + dir + gallery.length) % gallery.length);
  };
  const touch = useRef(0);
  return (
    <main className="wrap sub detail">
      <button
        className="back"
        onClick={() =>
          history.state?.internal ? history.back() : go("/" + p.type)
        }
      >
        <ArrowLeft />
        Back
      </button>
      <div className="detailGrid">
        <div>
          <p className="kicker">{categories[p.type]}</p>
          <h1>{p.name}</h1>
          {p.type === "events" && (
            <p>
              <b>
                {p.status === "suspended" ? "Suspended · " : ""}
                {p.date}
              </b>{" "}
              · {p.duration} min {p.spectator ? "· Spectators only" : ""}
            </p>
          )}
          <p className="info">
            <Star size={18} />
            {p.rating} {p.reviewCount > 0 && "(" + p.reviewCount + ")"} ·{" "}
            {p.area} · {p.distance}
          </p>
          <p className="info">
            <Clock3 size={18} />
            {p.hours} · {cost(p)}
          </p>
          <p className="description">{p.description}</p>
          {offer && (
            <div className="business" role="status">
              <strong>Local offer · Sample</strong>
              <p>{offer.message}</p>
              <small>Until {offer.end} · Demo time</small>
            </div>
          )}
          {["food", "hotels"].includes(p.type) && (
            <div className="business">
              <strong>
                {p.type === "food" ? "Menu & dietary tags" : "Stay details"}
              </strong>
              <p>{p.tags}</p>
              {p.type === "hotels" && (
                <p>
                  {p.room} room · {p.available ? "Available" : "Fully booked"}
                </p>
              )}
              <small>
                Sample contact ·{" "}
                {p.sampleEmail ||
                  p.id.replace(/[^a-z0-9-]/g, "") + "@example.com"}
              </small>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              className="pill primary"
              onClick={() => toggle("trip", p.id)}
            >
              {trip.includes(p.id) ? (
                <>
                  <Check />
                  Remove from trip
                </>
              ) : (
                <>
                  <Plus />
                  Add to trip
                </>
              )}
            </button>
            <Save p={p} />
          </div>
          <button className="textlink" onClick={() => open("trip")}>
            View trip plan <ArrowRight size={18} />
          </button>
        </div>
        <div
          className="gallery"
          {...tiltEvents}
          style={{ "--direction": direction }}
          tabIndex="0"
          aria-label="Gallery, left and right arrows change images"
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              change(e.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (Math.abs(touch.current - e.changedTouches[0].clientX) > 50)
              change(touch.current > e.changedTouches[0].clientX ? 1 : -1);
          }}
        >
          {gallery.map((img, i) => (
            <div key={i} className="galleryPlane" aria-hidden={i !== slide}>
              <Photo index={img} alt={p.name} />
            </div>
          ))}
          <button
            className="circle"
            disabled={gallery.length === 1}
            aria-label="Previous photo"
            onClick={() => change(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="circle"
            disabled={gallery.length === 1}
            aria-label="Next photo"
            onClick={() => change(1)}
          >
            <ChevronRight />
          </button>
          <small>
            {slide + 1} / {gallery.length} ·{" "}
            {photoLabel(gallery[slide], p.name)}
          </small>
        </div>
      </div>
      <Title>Location</Title>
      <AreaMap items={[p]} />
      <div className="section">
        <Title>Visitor reviews</Title>
        {demo.reviews
          .filter((r) => r.place === p.id && r.status === "approved")
          .map((r) => (
            <p key={r.id}>
              <b>{r.stars} / 5</b> · {r.comment}
            </p>
          ))}
        {!p.reviewCount && <p>No reviews yet.</p>}
      </div>
      <div className="section">
        <Title>Nearby ideas</Title>
        <div className="grid4">
          {places
            .filter((x) => x !== p)
            .sort(
              (a, b) =>
                Math.hypot(a.x - p.x, a.y - p.y) -
                Math.hypot(b.x - p.x, b.y - p.y),
            )
            .slice(0, 4)
            .map((x) => (
              <Card p={x} key={x.id} />
            ))}
        </div>
      </div>
    </main>
  );
}
function Contact({ user }) {
  const [errors, validate] = useState({});
  const [status, set] = useState("");
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const issues = {};
    if (!data.name.trim()) issues.name = "Enter a visitor name.";
    if (!data.email || !e.currentTarget.email.validity.valid)
      issues.email = "Enter a valid sample email address.";
    if (data.message.trim().length < 10)
      issues.message = "Enter at least 10 characters.";
    validate(issues);
    if (Object.keys(issues).length) {
      e.currentTarget.elements[Object.keys(issues)[0]].focus();
      return;
    }
    try {
      await createEnquiry(data, user);
      set("sent");
    } catch {
      set(
        connectedMode
          ? "Unable to save. Check the connection and try again."
          : "Local storage unavailable. Allow site storage and try again.",
      );
    }
  }
  return (
    <main className="wrap sub detailGrid contact">
      <div>
        <p className="kicker">Visitor information</p>
        <h1>Get in touch</h1>
        <p className="description">
          Have a question about a place or event? Leave a sample enquiry for the
          tourism desk.
        </p>
        <p>
          Demo only. Use fictional details. Entries stay{" "}
          {hosted
            ? "in the shared council inbox until removed by staff"
            : connectedMode
              ? "on the local council server"
              : "in this browser"}{" "}
          and no email is sent.
        </p>
      </div>
      {status === "sent" ? (
        <div role="status">
          <Check />
          <h2>
            {hosted
              ? "Enquiry sent to the council office"
              : connectedMode
                ? "Enquiry sent to the local office"
                : "Enquiry saved locally"}
          </h2>
          <button className="textlink" onClick={() => set("")}>
            Write another enquiry
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={submit}>
          <label>
            Name
            <input
              aria-invalid={!!errors.name}
              name="name"
              required
              maxLength={60}
              placeholder="Sample visitor"
            />
            {errors.name && <small role="alert">{errors.name}</small>}
          </label>
          <label>
            Email
            <input
              required
              type="email"
              aria-invalid={!!errors.email}
              name="email"
              placeholder="visitor@example.com"
            />
            {errors.email && <small role="alert">{errors.email}</small>}
          </label>
          <label>
            Subject
            <select name="subject">
              <option>General enquiry</option>
              <option>Places and directions</option>
              <option>Events</option>
              <option>Accommodation</option>
              <option>Feedback</option>
            </select>
          </label>
          <label>
            Message
            <textarea
              aria-invalid={!!errors.message}
              name="message"
              rows={5}
              required
              minLength={10}
              maxLength={700}
            />
            {errors.message && <small role="alert">{errors.message}</small>}
          </label>
          {status && <p role="alert">{status}</p>}
          <button className="pill primary">
            Save enquiry <ArrowRight />
          </button>
        </form>
      )}
    </main>
  );
}
function Empty({ title, text }) {
  return (
    <div className="empty">
      <Compass size={36} />
      <h3>{title}</h3>
      <p>{text}</p>
      <Link to="/explore" className="pill primary">
        Explore all places
      </Link>
    </div>
  );
}
function Drawer({ kind, close: finish, user, switchUser, open }) {
  const close = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    const dialog = ref.current;
    if (dialog.classList.contains("leaving")) return;
    dialog.classList.add("leaving");
    dialog
      .animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }],
        {
          duration: 270,
          easing: "cubic-bezier(.55,0,.85,.4)",
          fill: "forwards",
        },
      )
      .finished.then(finish, () => {});
  };
  const ref = useRef(null),
    s = useTrip(),
    trip = kind === "trip";
  const list = (s[kind] || []).map(byId).filter(Boolean);
  useEffect(() => {
    let d = ref.current;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-labelledby="panel"
    >
      <div className={"drawer " + kind + "Panel"}>
        <div className="row">
          <h2 id="panel">
            {
              {
                account: user ? "My profile" : "GallePulse",
                guide: "Ask Galle",
                saved: "Saved places",
                trip: "Plan a trip",
                sea: "Coastal conditions",
                credits: "About GallePulse",
              }[kind]
            }
          </h2>
          <button className="circle" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {kind === "guide" ? (
          <Guide open={open} go={go} />
        ) : kind === "account" ? (
          <Account
            user={user}
            switchUser={switchUser}
            open={open}
            close={close}
            go={go}
          />
        ) : kind === "credits" ? (
          <>
            <p>
              GallePulse is a student-built visitor guide prototype for Galle
              Fort and Galle City.
            </p>
            <p>
              Photographs show the region and representative examples. Venues,
              prices, ratings, distances, hours, coastal reports and events are
              demonstration data. Confirm details locally before travelling.
            </p>
            <p>
              Icons by Lucide. Inter, Plus Jakarta Sans and Instrument Serif via
              Fontsource.
            </p>
            <Credits />
          </>
        ) : kind === "sea" ? (
          <>
            <p>
              <TriangleAlert /> Sample conditions at {demo.time}. No live
              monitoring. Check local notices.
            </p>
            {["Fort Ramparts", "Unawatuna", "Jungle Beach"].map((name, i) => (
              <div className="stop" key={name}>
                <Waves />
                {name}
                <b>
                  {demo.coast[i]}{" "}
                  {demo.coast[i] !== "Unknown" && " · " + demo.sea[i].reason}
                </b>
              </div>
            ))}
          </>
        ) : !list.length ? (
          <Empty
            title={trip ? "Start your itinerary" : "No saved places yet"}
            text={
              trip
                ? "Open a place and select Add to trip."
                : "Tap a heart on any place to save it here."
            }
          />
        ) : (
          <>
            <p>
              {trip
                ? "Arrange your stops in visit order."
                : "Saved in this browser."}
            </p>
            {list.map((p, i) => (
              <div className="stop" key={p.id}>
                <Link to={"/place/" + p.id}>
                  {trip && i + 1 + ". "}
                  {p.name}
                </Link>
                {trip && (
                  <>
                    <button
                      aria-label="Move up"
                      disabled={!i}
                      onClick={() => s.move(i, -1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      aria-label="Move down"
                      disabled={i === list.length - 1}
                      onClick={() => s.move(i, 1)}
                    >
                      <ArrowDown />
                    </button>
                  </>
                )}
                <button
                  aria-label={"Remove " + p.name}
                  onClick={() => s.toggle(kind, p.id)}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            {trip && <AreaMap items={list} route />}
            <Link className="textlink" to="/explore">
              Explore more <ArrowRight />
            </Link>
          </>
        )}
      </div>
    </dialog>
  );
}
function Closing({ open, home }) {
  const [night, setNight] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() =>
      setNight(root.dataset.theme === "dark"),
    );
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);
  const [view, choose] = useState(0);
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => pause(motion.matches);
    motion.addEventListener("change", change);
    return () => motion.removeEventListener("change", change);
  }, []);
  function illuminate(event) {
    if (
      event.pointerType === "touch" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const el = event.currentTarget,
      rect = el.getBoundingClientRect();
    el.style.setProperty("--beam-x", event.clientX - rect.left + "px");
    el.style.setProperty("--beam-y", event.clientY - rect.top + "px");
  }
  return (
    <footer className="harbour" onPointerMove={illuminate}>
      <div className="harbourSky" aria-hidden="true" />
      {home && (
        <section
          id="fort-view"
          className="wrap finalStop"
          aria-label="Galle Fort and lighthouse"
        >
          <div className="beaconCopy">
            <p className="eyebrow">
              <span />
              Fort ramparts
            </p>
            <h2>
              Galle <em>Lighthouse</em>
            </h2>
            <div className="angleButtons">
              <button aria-pressed={!view} onClick={() => choose(0)}>
                Lighthouse
              </button>
              <button aria-pressed={Boolean(view)} onClick={() => choose(1)}>
                Fort aerial
              </button>
            </div>
            <Link
              className="pill"
              to={
                byId("galle-lighthouse")
                  ? "/place/galle-lighthouse"
                  : "/attractions"
              }
            >
              Visit the lighthouse <ArrowUpRight />
            </Link>
          </div>
          <div className="modelStage" data-view={view}>
            <div className="fortWindow" {...tiltEvents}>
              <FortFilm film="aerial" playing={!paused && Boolean(view)} />
              <div
                className="towerPair"
                aria-hidden={Boolean(view)}
                data-paused={paused}
              >
                <div className="towerCamera">
                  <img
                    className="towerDay"
                    src={
                      window.galleTowers?.day ??
                      imageBase + "lighthouse-day.jpg"
                    }
                    alt="Galle Lighthouse above the fort ramparts in daylight"
                    aria-hidden={night}
                  />
                  <img
                    className="towerNight"
                    src={
                      window.galleTowers?.night ??
                      imageBase + "lighthouse-night.jpg"
                    }
                    alt="Galle Lighthouse illuminated at night"
                    aria-hidden={!night}
                  />
                </div>
                <TowerDepth />
              </div>
            </div>
            <div className="modelHint">
              <span>
                {view
                  ? "Galle Fort · Clock Tower"
                  : night
                    ? "Galle Lighthouse · Night"
                    : "Galle Lighthouse · Day"}
              </span>
            </div>
          </div>
        </section>
      )}
      <div className="beachRun">
        <div className="shoreline">
          <div className="breakers" aria-hidden="true">
            <FortFilm film="surf-day" playing={!paused && !night} />
            <FortFilm film="surf-night" playing={!paused && night} />
          </div>
          <div className="wrap siteIndex">
            <div>
              <Brand />
              <p>
                Galle Fort &amp; Galle City
                <br />
                Southern Sri Lanka
              </p>
              {home && (
                <button
                  className="fortReturn"
                  onClick={() =>
                    document.getElementById("fort-view")?.scrollIntoView({
                      block: "center",
                      behavior: paused ? "instant" : "smooth",
                    })
                  }
                >
                  <ArrowUp size={16} /> Fort views
                </button>
              )}
            </div>
            <div>
              <h3>Discover</h3>
              <Link to="/attractions">Attractions</Link>
              <Link to="/beaches">Beaches</Link>
              <Link to="/events">Events</Link>
            </div>
            <div>
              <h3>Plan a visit</h3>
              <Link to="/hotels">Hotels &amp; stays</Link>
              <Link to="/food">Food &amp; cafés</Link>
              <Link to="/map">Explore the map</Link>
            </div>
            <div>
              <h3>Visitor information</h3>
              <button onClick={() => open("guide")}>Ask Galle</button>
              <button onClick={() => open("account")}>Visitor account</button>
              <button onClick={() => open("sea")}>Coastal conditions</button>
              <Link to="/contact">Contact</Link>
              <button onClick={() => open("credits")}>
                About &amp; credits
              </button>
            </div>
          </div>
          <div className="wrap colophon">
            <small>Student prototype · Sample visitor data</small>
            <ShoreSound />
            <button
              onClick={() => {
                document
                  .querySelector("header .brand")
                  ?.focus({ preventScroll: true });
                passage(() => window.scrollTo({ top: 0, behavior: "instant" }));
              }}
            >
              Back to top <ArrowUp size={17} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

function App() {
  const { generation } = useSyncExternalStore(subscribe, snapshot);
  return <VisitorSession key={generation} />;
}
function VisitorSession() {
  const { generation, revision } = useSyncExternalStore(subscribe, snapshot);
  useEffect(() => {
    confirmVisitorRevision(generation, revision);
  }, [generation, revision]);
  const [user, setUser] = useState(currentVisitor);
  function switchUser(name) {
    sessionStorage.setItem("gp.active", name);
    if (connectedMode) fetchCatalogue().catch(() => {});
    useTrip.persist.setOptions({ name: tripKey(name) });
    useTrip.persist.rehydrate();
    if (!localStorage.getItem(tripKey(name)))
      useTrip.setState({ saved: [], trip: [] });
    setUser(name);
  }

  useLiquid();
  useEffect(bindDepth, []);
  const [url, setUrl] = useState(routeURL),
    [panel, setPanel] = useState("");
  const { pathname, search } = new URL(url);
  const [page = "", id] = pathname.split("/").slice(2);
  useEffect(() => {
    const nav = () => {
      setPanel("");
      setUrl(routeURL());
    };
    window.addEventListener("navigate", nav);
    const returnVisit = () =>
      passage(() => {
        flushSync(nav);
        const state = history.state;
        if (state?.returnTo) {
          window.scrollTo({ top: state.top, behavior: "instant" });
          Array.from(document.querySelectorAll(".card a,.compassLink"))
            .find((a) => a.getAttribute("href") === base + state.returnTo)
            ?.focus({ preventScroll: true });
        }
      });
    window.addEventListener("popstate", returnVisit);
    return () => {
      window.removeEventListener("navigate", nav);
      window.removeEventListener("popstate", returnVisit);
    };
  }, []);
  return (
    <>
      <Header user={user} page={page} open={setPanel} />
      <div key={pathname} className="enter">
        {!page ? (
          <Home open={setPanel} />
        ) : page === "contact" ? (
          <Contact user={user} />
        ) : page === "place" && byId(id) ? (
          <Detail p={byId(id)} open={setPanel} />
        ) : page === "place" ? (
          <main className="wrap sub">
            <Empty
              title="Place unavailable"
              text="This listing is no longer published."
            />
          </main>
        ) : (
          <Browse page={page} query={search} />
        )}
      </div>
      <Closing open={setPanel} home={!page} />
      {panel && (
        <Drawer
          key={panel}
          open={setPanel}
          user={user}
          switchUser={switchUser}
          kind={panel}
          close={() => setPanel("")}
        />
      )}
    </>
  );
}
const adminRoute = new URL(routeURL()).pathname.startsWith("/admin");
if (adminRoute) document.title = "GallePulse · Council office";
const boot = document.getElementById("officeBoot");
if (boot && adminRoute) {
  let scene;
  import("./harbour3d")
    .then(({ mount }) => {
      if (boot.isConnected) {
        scene = mount(boot.querySelector("canvas"), null, () => {});
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          scene?.rotate(0.75);
      }
    })
    .catch(() => {});
  const ready = new MutationObserver(() => {
    if (
      !document.querySelector(
        "#root main, #root .staffLogin, #root .workspace, #root .staffEnd",
      )
    )
      return;
    ready.disconnect();
    setTimeout(
      () => {
        boot.classList.add("leaving");
        setTimeout(() => {
          scene?.dispose();
          boot.remove();
        }, 550);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : Math.max(0, 1500 - performance.now()),
    );
  });
  ready.observe(document.getElementById("root"), {
    subtree: true,
    childList: true,
  });
}
function Connection() {
  const online = useSyncExternalStore(watchServer, () => serverOnline);
  return online ? null : (
    <div
      role="alert"
      style={{
        position: "fixed",
        bottom: 12,
        left: 12,
        zIndex: 9999,
        padding: 14,
        background: "#7e311f",
        color: "white",
        borderRadius: 12,
      }}
    >
      Council server disconnected · Showing last known records
    </div>
  );
}
const root = createRoot(document.getElementById("root"));
function renderApp() {
  root.render(
    <>
      <Connection />
      {adminRoute ? (
        <Suspense fallback={<p role="status">Opening council office…</p>}>
          <Admin />
        </Suspense>
      ) : (
        <App />
      )}
    </>,
  );
}
function Unlock() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="keyGate">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const body = e.currentTarget.elements.key.value.trim();
          setBusy(true);
          try {
            const r = await fetch("/api/login", { method: "POST", body });
            if (!r.ok) throw Error("Check your office key and try again.");
            sessionStorage.removeItem("gp.staff");
            location.reload();
          } catch (e) {
            setError(e.message);
            setBusy(false);
          }
        }}
      >
        <img src="/mark.svg" alt="" width="46" />
        <p>GALLEPULSE · STAFF ACCESS</p>
        <h1>Council office</h1>
        <label>
          Office key
          <input
            type="password"
            name="key"
            autoComplete="current-password"
            required
          />
        </label>
        <button disabled={busy}>
          {busy ? "Connecting…" : "Unlock office"}
        </button>
        {error && <p role="alert">{error}</p>}
        <small>
          Published changes are visible on all devices. Use fictional visitor
          information only.
        </small>
      </form>
    </main>
  );
}
let locked = false;
if (hosted && adminRoute)
  window.addEventListener("office-locked", () => {
    locked = true;
    root.render(<Unlock />);
  });
if (connectedMode) {
  root.render(<p role="status">Connecting to the council office…</p>);
  connectCatalogue()
    .then(() => {
      if (!locked) renderApp();
    })
    .catch(() =>
      root.render(
        <main className="wrap sub">
          <h1>Council server unavailable</h1>
          <button onClick={() => location.reload()}>Try again</button>
        </main>,
      ),
    );
} else renderApp();
