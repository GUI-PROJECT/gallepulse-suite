import { LocationLink } from "./AreaMap";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import {
  LayoutDashboard,
  Castle,
  Utensils,
  BedDouble,
  CalendarDays,
  Ticket,
  Waves,
  LifeBuoy,
  Star,
  Mail,
  Settings2,
  Users,
  Radio,
  LogOut,
  Plus,
  Search,
  Clock3,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  X,
  ArrowRight,
  ClipboardList,
  MapPinned,
  ChartNoAxesColumn,
  ShieldCheck,
  Check,
  Menu,
} from "lucide-react";
import {
  subscribe,
  snapshot,
  demo,
  places,
  updateCatalog,
  categories,
  cost,
} from "./data";
import { assets, webHref } from "./geo";
import { spots, stamp, now } from "./office";
import Listing, { fresh, rating, statusChange, publicItem } from "./Listing";
import { Coast, Inbox, Rescue, Settings, Tickets } from "./Operations";
import ThemeSwitch from "./ThemeSwitch";
import "./admin.css";
import { localOnly, connectedMode, hosted } from "./data";
import { confirmOffice } from "./officeConfirm";
import {
  Tools,
  Reports,
  Reviews,
  Calendar,
  OpsMap,
  Countdown,
  QueueShortcut,
  SyncStatus,
  QuickActions,
  Timeline,
} from "./OfficeTools";
import { Risk } from "./Risk";
import "./officePlus.css";
import { Harbour } from "./Harbour";
import { useOfficeMotion, Swell } from "./OfficeMotion";
const menu = [
  ["home", "Overview", LayoutDashboard],
  ["all", "All listings", ClipboardList],
  ["food", "Restaurants", Utensils],
  ["hotels", "Hotels", BedDouble],
  ["attractions", "Locations", MapPinned],
  ["map", "Operations map", MapPinned],
  ["events", "Events", CalendarDays],
  ["tickets", "Tickets", Ticket],
  ["coast", "Coastal alerts", Waves, 1],
  ["sos", "SOS queue", LifeBuoy, 1],
  ["inbox", "Enquiries", Mail],
  ["reviews", "Reviews", Star, 1],
  ["offers", "Beacons & offers", Radio, 1],
  ["users", "Staff roles", Users, 1],
  ["reports", "Reports & log", ChartNoAxesColumn, 1],
  ["settings", "Demo controls", Settings2, 1],
];
const brand = (
  <div className="aBrand">
    <img alt="" src={assets + "mark.svg"} />
    GallePulse
  </div>
);
import { photoURL } from "./photoRefs";
const image = (p) => photoURL(p.img);
function Login({ signin }) {
  const [choice, set] = useState(0);
  return (
    <div className="staffLogin">
      <div
        style={{
          "--day": "url(" + assets + "lighthouse-day.jpg)",
          "--night": "url(" + assets + "lighthouse-night.jpg)",
        }}
      >
        {brand}
        <div>
          <span className="eyeline">Galle Municipal Council</span>
          <h1>
            Galle Fort <i>&amp; City</i>
          </h1>
          <p>Tourism & visitor services</p>
        </div>
      </div>
      <section>
        <span className="eyeline">Staff portal</span>
        <h1>Welcome back</h1>
        <p>Choose a sample profile to enter the council office.</p>
        {demo.users.map((u, i) => (
          <button
            key={u.name}
            aria-pressed={i === choice}
            className="persona"
            onClick={() => set(i)}
          >
            <span className="avatar">{initials(u)}</span>
            <span>
              <b>{u.name}</b>
              <small>{u.role}</small>
            </span>
            {i === choice && <Check size={18} />}
          </button>
        ))}
        <button className="primaryA" onClick={() => signin(choice)}>
          Sign in <ArrowRight size={18} />
        </button>
        <small>
          {hosted
            ? "Shared catalogue · Published edits go live on every device"
            : "Local prototype · No real credentials required"}
        </small>
        <a href={webHref("")}>
          Visitor website <ArrowUpRight size={16} />
        </a>
      </section>
    </div>
  );
}
const initials = (u) =>
  u.name
    .split(" ")
    .map((n) => n[0])
    .join("");
function Modal({ children, close, title }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      queueMicrotask(() => {
        if (opener?.isConnected && opener !== document.body)
          opener.focus({ preventScroll: true });
        else document.querySelector(".officeTitle h1")?.focus();
      });
    };
  }, []);
  return (
    <dialog className="sheet" ref={ref} onCancel={close} aria-label={title}>
      <div className="between sheetTop">
        <h3>{title}</h3>
        <button aria-label="Close editor" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Manager({ page, open, admin, save, go }) {
  const [q, search] = useState(""),
    [filter, status] = useState(
      ["published", "pending"].includes(page)
        ? page
        : page === "live"
          ? "published"
          : "",
    ),
    [order, sort] = useState(""),
    [n, turn] = useState(0),
    [price, limit] = useState(""),
    [stars, rate] = useState(""),
    [minimum, setMin] = useState(""),
    [day, pick] = useState(""),
    [category, choose] = useState("");
  const home = page === "home",
    type = page === "live" ? "events" : categories[page] ? page : category;
  const items = demo.listings
    .map((p) =>
      ["published", "live"].includes(page)
        ? p
        : demo.proposals.find((v) => v.id === p.id) || p,
    )
    .filter(
      (p) =>
        p.status !== "archived" &&
        (!type ||
          type === p.type ||
          (page === "attractions" && p.type === "beaches")) &&
        (!minimum || (Number(p.price.replaceAll(",", "")) || 0) >= +minimum) &&
        (!day || day === p.date) &&
        (!filter || p.status === filter) &&
        (!price || (Number(p.price.replaceAll(",", "")) || 0) <= +price) &&
        (!stars || +rating(p) >= +stars) &&
        [p.name, p.area, p.type]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
  if (order)
    items.sort(
      (a, b) => a.name.localeCompare(b.name) * (order === "asc" ? 1 : -1),
    );
  const size = home ? 5 : 8,
    max = Math.max(0, Math.ceil(items.length / size) - 1),
    index = Math.min(n, max);
  async function change(p, value) {
    if (
      await confirmOffice(
        "Change " + p.name + " to " + value + "?",
        "Apply change",
      )
    )
      save(p.name + " · " + value, (d) => statusChange(d, p, value), true);
  }
  return (
    <section className="box manager">
      {home ? (
        <div className="between">
          <h3>Listing directory</h3>
          <button className="plain" onClick={() => go("all")}>
            View all <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <div className="tools" onChangeCapture={() => turn(0)}>
          <label className="lookup">
            <Search size={17} />
            <input
              placeholder="Search name or area"
              aria-label="Search listings"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {!categories[page] && page !== "live" && (
            <select
              aria-label="Filter category"
              value={category}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All categories</option>
              {Object.entries(categories).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter status"
            value={filter}
            onChange={(e) => status(e.target.value)}
          >
            <option value="">All statuses</option>
            {[
              "published",
              "draft",
              "pending",
              "hidden",
              "suspended",
              "cancelled",
              "completed",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input
            className="maxPrice"
            type="number"
            min="0"
            aria-label="Minimum price"
            placeholder="Min LKR"
            value={minimum}
            onChange={(e) => setMin(e.target.value)}
          />
          <input
            className="maxPrice"
            type="number"
            aria-label="Maximum price"
            placeholder="Max LKR"
            min="0"
            value={price}
            onChange={(e) => limit(e.target.value)}
          />
          <select
            aria-label="Minimum rating"
            value={stars}
            onChange={(e) => rate(e.target.value)}
          >
            <option value="">All ratings</option>
            {[3, 3.5, 4, 4.5, 4.8, 5].map((x) => (
              <option key={x} value={x}>
                {x}+ stars
              </option>
            ))}
          </select>
          <button
            className="plain"
            onClick={() => {
              search("");
              limit("");
              rate("");
              setMin("");
              pick("");
              choose("");
              status("");
              sort("");
              turn(0);
            }}
          >
            Reset
          </button>
        </div>
      )}
      {page === "events" && (
        <Calendar
          day={day}
          pick={(d) => {
            pick(d);
            turn(0);
          }}
        />
      )}
      {minimum && price && +minimum > +price && (
        <p role="alert">Minimum price exceeds maximum.</p>
      )}
      <div className="tableArea">
        <table>
          <thead>
            <tr>
              <th>
                <button
                  className="plain"
                  onClick={() => sort(order === "asc" ? "desc" : "asc")}
                >
                  Name {order === "asc" ? "↑" : order ? "↓" : "↕"}
                </button>
              </th>
              <th>{page === "events" ? "Date & slots" : "Category"}</th>
              {!home && (
                <>
                  <th>Price</th>
                  <th>{page === "events" ? "Seats" : "Rating"}</th>
                </>
              )}
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {items.slice(index * size, index * size + size).map((p) => (
              <tr key={p.id}>
                <td>
                  <button className="listName" onClick={() => open(p)}>
                    <img src={image(p)} alt="" />
                    <span>
                      {p.name} {p.featured && "★"}
                      <small>{p.area}</small>
                    </span>
                  </button>
                  {!home && <LocationLink p={p} />}
                </td>
                <td>
                  {page === "events" ? (
                    <>
                      {p.date}
                      <small>{p.hours}</small>
                    </>
                  ) : (
                    categories[p.type]
                  )}
                </td>
                {!home && (
                  <>
                    <td data-label="Price">{cost(p)}</td>
                    <td data-label={page === "events" ? "Seats" : "Rating"}>
                      {page === "events" ? p.capacity : rating(p)}
                    </td>
                  </>
                )}
                <td>
                  <span className={"badge " + p.status}>{p.status}</span>
                </td>
                <td>
                  <div className="tools">
                    {!home && admin && p.status === "published" && (
                      <button
                        className="plain"
                        onClick={() =>
                          change(p, p.slots ? "suspended" : "hidden")
                        }
                      >
                        {p.slots ? "Suspend" : "Hide"}
                      </button>
                    )}
                    {!home &&
                      admin &&
                      ["suspended", "hidden"].includes(p.status) && (
                        <button
                          className="plain"
                          onClick={() => change(p, "published")}
                        >
                          Resume
                        </button>
                      )}
                    {!home && admin && p.slots && publicItem(p) && (
                      <button
                        className="plain danger"
                        onClick={() => change(p, "cancelled")}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      className="plain"
                      aria-label={"Edit " + p.name}
                      onClick={() => open(p)}
                    >
                      {!home && (p.status === "pending" ? "Review" : "Edit")}
                      <ChevronRight size={17} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length && <p>No matches. Reset the filters or add a listing.</p>}
      {!home && (
        <div className="between">
          <small>
            {items.length} records · Page {index + 1} of {max + 1}
          </small>
          <div className="tools">
            <button
              aria-label="Previous page"
              disabled={!index}
              onClick={() => turn(index - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              aria-label="Next page"
              disabled={index >= max}
              onClick={() => turn(index + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
function Overview({ go, active, admin, ...props }) {
  const today = stamp(now(demo)).slice(0, 10);
  const counts = ["food", "hotels", "attractions", "beaches"].map((t) => [
    t,
    demo.listings.filter(
      (p) =>
        p.status !== "archived" &&
        (p.type === t || (t === "attractions" && p.type === "beaches")),
    ).length,
  ]);
  const largest = Math.max(1, ...counts.map(([, n]) => n));
  const metrics = [
    [
      "published",
      "Published listings",
      places.filter((v) => v.status === "published").length,
      Castle,
    ],
    [
      "live",
      "Live events",
      places.filter((p) => p.slots && p.status === "published").length,
      CalendarDays,
    ],
    [
      "today",
      "Tickets issued today",
      demo.tickets
        .filter((t) => stamp(t.issuedAt).startsWith(today))
        .reduce((n, t) => n + t.quantity, 0),
      Ticket,
    ],
    ...(admin ? [["sos", "Open SOS alerts", active.length, LifeBuoy]] : []),
  ];
  return (
    <>
      <div className="stats">
        {metrics.map(([id, label, num, Icon]) => (
          <button key={id} onClick={() => go(id)}>
            <Swell />
            <span className="symbol">
              <Icon size={23} />
            </span>
            <span>
              <small>{label}</small>
              <strong key={num}>{num}</strong>
            </span>
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
      <QuickActions go={go} open={props.open} />
      <div className="overview">
        <div>
          <Manager {...props} page="home" go={go} admin={admin} />
          <div className="categoryCounts">
            {counts.map(([t, n]) => (
              <button key={t} onClick={() => go(t)}>
                {t === "attractions" ? "All locations" : categories[t]}{" "}
                <b>{n}</b>
                <span aria-hidden="true">
                  <i style={{ width: (100 * n) / largest + "%" }} />
                </span>
              </button>
            ))}
          </div>
          {admin && (
            <section className="box">
              <div className="between">
                <h3>Recent activity</h3>
                <button className="plain" onClick={() => go("reports")}>
                  Full log <ArrowUpRight size={16} />
                </button>
              </div>
              <Timeline />
            </section>
          )}
        </div>
        <div>
          <Harbour time={demo.time} />
          {admin && (
            <section className="box coastPanel">
              <div className="between">
                <h3>Coastal conditions</h3>
                <button
                  className="plain"
                  aria-label="Edit coastal conditions"
                  onClick={() => go("coast")}
                >
                  <ArrowUpRight size={20} />
                </button>
              </div>
              {spots.map((s, i) => (
                <button className="line" key={s} onClick={() => go("coast")}>
                  <Waves size={17} />
                  {s}
                  <span
                    className={
                      "badge " +
                      (demo.coast[i] === "Unknown" ? "" : demo.sea[i].level)
                    }
                  >
                    <Risk text={demo.coast[i]} />
                  </span>
                </button>
              ))}
            </section>
          )}
          <section className="box">
            <div className="between">
              <h3>Coming up</h3>
              <button className="plain" onClick={() => go("events")}>
                Events <ChevronRight size={16} />
              </button>
            </div>
            {places
              .filter((p) => p.slots && p.status === "published")
              .sort((a, b) =>
                (a.date + a.hours).localeCompare(b.date + b.hours),
              )
              .slice(0, 3)
              .map((p) => (
                <button
                  className="line"
                  key={p.id}
                  onClick={() => props.open(p)}
                >
                  {p.name}
                  <b>{p.slots[0]}</b>
                </button>
              ))}
          </section>
        </div>
      </div>
    </>
  );
}
function Other({ page, save }) {
  if (page === "users")
    return (
      <section className="box">
        <h3>Fictional staff profiles</h3>
        {demo.users.map((u, i) => (
          <div className="line" key={u.name}>
            {u.name}
            <select
              aria-label={u.name + " role"}
              value={u.role}
              disabled={!i}
              onChange={(e) => {
                const role = e.target.value;
                save(
                  "Role updated · " + u.name + " · " + role,
                  (d) => (d.users[i].role = role),
                  true,
                );
              }}
            >
              <option>Editor</option>
              <option>Administrator</option>
            </select>
          </div>
        ))}
        <p>
          Editors can propose changes, issue passes and handle enquiries. The
          primary administrator is retained for the demo.
        </p>
      </section>
    );
  if (page === "reviews") return <Reviews save={save} />;
  if (page === "offers")
    return (
      <section className="box">
        <h3>Proximity messages</h3>
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            save(
              "Zone added · " + data.place,
              (d) => {
                if (!data.message.trim()) throw Error("Enter a message.");
                if (data.end <= data.start)
                  throw Error("Choose a later end time.");
                if (
                  d.offers.some(
                    (v) =>
                      v.place === data.place &&
                      v.start < data.end &&
                      v.end > data.start,
                  )
                )
                  throw Error("This zone already has an offer at that time.");
                d.offers.push(data);
              },
              true,
            );
          }}
        >
          <label>
            Zone
            <select name="place">
              {places
                .filter((p) => p.coords && !p.slots)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Radius in metres
            <input
              name="radius"
              type="number"
              min="1"
              required
              defaultValue="60"
            />
          </label>
          <label>
            Start
            <input name="start" type="time" required />
          </label>
          <label>
            End
            <input name="end" type="time" required />
          </label>
          <label>
            Message
            <input name="message" maxLength={160} required />
          </label>
          <button className="primaryA">Add offer</button>
        </form>
        {demo.offers.map((o, i) => (
          <div className="line" key={i}>
            {demo.listings.find((p) => p.id === o.place)?.name} · {o.radius} m ·{" "}
            {o.start}–{o.end}
            <details>
              <summary>{o.message}</summary>
              <p>Phone preview · {o.message}</p>
              <p>Watch preview · {o.message}</p>
              <small>
                {demo.time >= o.start && demo.time < o.end
                  ? "In time window"
                  : "Outside time window"}{" "}
                · Simulated only
              </small>
            </details>
            <button
              onClick={() =>
                save(
                  "Offer stopped · " + o.place,
                  (d) => {
                    if (JSON.stringify(o) !== JSON.stringify(d.offers[i]))
                      throw Error("Offer changed. Try again.");
                    d.offers.splice(i, 1);
                  },
                  true,
                )
              }
            >
              Stop
            </button>
          </div>
        ))}
      </section>
    );
  return <Reports />;
}
export default function Admin() {
  const { generation } = useSyncExternalStore(subscribe, snapshot);
  useEffect(
    () => () => window.dispatchEvent(new Event("office-dismiss")),
    [generation],
  );
  return <Office key={generation} />;
}
function Office() {
  useSyncExternalStore(subscribe, snapshot);
  const [id, set] = useState(() => {
      try {
        return sessionStorage.getItem("gp.staff");
      } catch {
        return null;
      }
    }),
    [page, show] = useState("home"),
    [record, edit] = useState(null),
    [notice, tell] = useState(""),
    [error, fail] = useState(""),
    [undo, back] = useState(null),
    [menuOpen, toggle] = useState(false);
  const user = demo.users[id],
    admin = user?.role === "Administrator",
    active = demo.alerts.filter(
      (a) => !["resolved", "cancelled"].includes(a.status),
    );
  const generation = demo.generation;
  const officeRoot = useOfficeMotion(page, id);
  const audio = useRef(null);
  useEffect(() => {
    if (!menuOpen) return;
    const root = officeRoot.current;
    const menu = root.querySelector("aside");
    const trigger = root.querySelector(".navOpen");
    if (!menu) return;
    (
      menu.querySelector("[aria-current]") || menu.querySelector("button")
    )?.focus();
    function dismiss(e) {
      if (e.type === "keydown" && e.key !== "Escape") return;
      if (
        e.type === "pointerdown" &&
        (menu.contains(e.target) || trigger.contains(e.target))
      )
        return;
      toggle(false);
      if (e.type === "keydown") trigger.focus();
    }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [menuOpen]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => tell(""), 3400);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => back(null), 10000);
    return () => clearTimeout(t);
  }, [undo]);
  useEffect(() => {
    if (!admin || !active.some((a) => a.status === "sent")) return;
    try {
      const ctx = audio.current || new AudioContext();
      audio.current = ctx;
      const sound = ctx.createOscillator(),
        vol = ctx.createGain();
      vol.gain.value = 0.06;
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      sound.connect(vol);
      vol.connect(ctx.destination);
      sound.start();
      sound.stop(ctx.currentTime + 0.5);
    } catch {}
  }, [admin, active[0]?.id]);
  function go(p) {
    if (menuOpen) officeRoot.current?.querySelector(".navOpen")?.focus();
    show(p);
    fail("");
    toggle(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function open(p) {
    fail("");
    edit(p);
  }
  async function save(label, fn, restricted = false) {
    try {
      await updateCatalog(
        (d) => {
          if (
            !d.users[id] ||
            (restricted && d.users[id].role !== "Administrator")
          )
            throw Error("Administrator access required.");
          const detail = fn(d);
          d.history.unshift([
            stamp(now(d)),
            user.name,
            typeof detail === "string" ? label + " · " + detail : label,
          ]);
          d.history = d.history.slice(0, 200);
        },
        { generation },
      );
      fail("");
      tell({ label, revision: demo.revision });
      return true;
    } catch (e) {
      fail(e.message);
      return false;
    }
  }
  async function remove(p) {
    if (
      !(await confirmOffice(
        "Delete " + p.name + "? You can undo this for 10 seconds.",
        "Delete listing",
      ))
    )
      return;
    save(
      "Listing deleted · " + p.name,
      (d) => statusChange(d, p, "archived"),
      true,
    ).then((ok) => {
      if (ok) {
        edit(null);
        back({ p, until: Date.now() + 10000 });
      }
    });
  }
  if (!user)
    return (
      <div ref={officeRoot} className="office">
        <Login
          signin={(idx) => {
            try {
              audio.current = new AudioContext();
            } catch {}
            try {
              sessionStorage.setItem("gp.staff", idx);
            } catch {}
            set(String(idx));
          }}
        />
      </div>
    );
  const links = menu.filter((m) => !m[3] || admin);
  const view =
    links.some((m) => m[0] === page) ||
    ["published", "pending", "live", "beaches", "today"].includes(page)
      ? page
      : "home";
  const title =
    menu.find((v) => v[0] === view)?.[1] ||
    {
      today: "Tickets issued today",
      beaches: "Beaches",
      pending: "Awaiting approval",
      live: "Live events",
    }[view] ||
    "Published listings";
  const selectedLink =
    {
      today: "tickets",
      live: "events",
      published: "all",
      pending: "all",
      beaches: "attractions",
    }[view] || view;
  const props = { admin, save, go, open, active, officer: user.name };
  const pages = {
    map: OpsMap,
    coast: Coast,
    sos: Rescue,
    tickets: Tickets,
    today: Tickets,
    inbox: Inbox,
    settings: Settings,
    home: Overview,
  };
  const View =
    pages[view] ||
    (["users", "offers", "reports", "reviews"].includes(view)
      ? Other
      : Manager);
  const alert = error && (
    <div className="warn" role="alert">
      {error}
      <button aria-label="Dismiss error" onClick={() => fail("")}>
        <X size={16} />
      </button>
    </div>
  );
  return (
    <div
      ref={officeRoot}
      className={"office signed " + (menuOpen ? "showMenu" : "")}
    >
      <aside id="office-menu">
        {brand}
        <div className="sideScroll">
          {links.map(([k, name, Icon]) => (
            <div key={k}>
              {{
                home: "Workspace",
                all: "Directory",
                events: "Operations",
                inbox: "Management",
                reports: "System",
              }[k] && (
                <div className="eyeline">
                  {
                    {
                      home: "Workspace",
                      all: "Directory",
                      events: "Operations",
                      inbox: "Management",
                      reports: "System",
                    }[k]
                  }
                </div>
              )}
              <button
                onClick={() => go(k)}
                aria-current={selectedLink === k ? "page" : undefined}
              >
                {selectedLink === k && (
                  <span className="officeRail" aria-hidden="true" />
                )}
                <Icon size={18} />
                {name}
                {k === "sos" && !!active.length && <b>{active.length}</b>}
              </button>
            </div>
          ))}
        </div>
        <div className="staffEnd">
          <span className="avatar">{initials(user)}</span>
          <div>
            {user.name}
            <small>{user.role}</small>
          </div>
          <button
            aria-label="Sign out"
            onClick={() => {
              try {
                sessionStorage.removeItem("gp.staff");
              } catch {}
              if (hosted) {
                fetch("/api/logout", { method: "POST" })
                  .then(() => location.reload())
                  .catch(() =>
                    alert("Reconnect and sign out again to lock this device."),
                  );
              }
              set(null);
              go("home");
              back(null);
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <div className="officeBar">
          <button
            className="plain navOpen"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            aria-controls="office-menu"
            onClick={() => toggle(!menuOpen)}
          >
            <Menu />
          </button>
          <b>Galle Municipal Council</b>
          <Tools {...props} links={links} />
          <span className="demoLabel">
            {hosted
              ? "Shared catalogue"
              : connectedMode
                ? "Local server"
                : "Demo"}
          </span>
          <div className="tools">
            <button
              className="plain"
              disabled={!admin}
              onClick={() => go("settings")}
            >
              <Clock3 size={16} />
              {demo.time} · LK
            </button>
            <ThemeSwitch />
            <a href={webHref("")} target="_blank" rel="noreferrer">
              Visitor site <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div className="desk">
          {localOnly && (
            <p role="alert">
              Single-window preview. Catalogue changes stay in memory and do not
              sync.
            </p>
          )}
          {admin && !!active.length && (
            <button
              aria-live="assertive"
              className="warn"
              onClick={() => go("sos")}
            >
              {active.length} open SOS · Prototype: no real alert is sent{" "}
              <ArrowRight size={18} />
            </button>
          )}
          {undo && (
            <button
              onClick={() => {
                if (Date.now() < undo.until)
                  save(
                    "Restored · " + undo.p.name,
                    (d) =>
                      statusChange(
                        d,
                        { ...undo.p, rev: undo.p.rev + 1 },
                        undo.p.status,
                      ),
                    true,
                  );
                back(null);
              }}
            >
              Undo deletion · {undo.p.name} <Countdown until={undo.until} />
            </button>
          )}
          <div className="between officeTitle">
            <div>
              <div className="eyeline">
                {view === "home"
                  ? new Date(now(demo)).toLocaleDateString("en-GB", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "Asia/Colombo",
                    })
                  : "Council office"}
              </div>
              <h1 tabIndex={-1}>
                {view === "home" ? "Office overview" : title}
              </h1>
            </div>
            {["home", "all", "published", ...Object.keys(categories)].includes(
              view,
            ) && (
              <div className="tools">
                {view === "home" && (
                  <button onClick={() => go("tickets")}>
                    <Ticket size={18} />
                    Issue ticket
                  </button>
                )}
                <button
                  className="primaryA"
                  onClick={() =>
                    open(fresh(categories[view] ? view : "attractions"))
                  }
                >
                  <Plus size={18} />
                  {view === "events"
                    ? "Add event"
                    : view === "food"
                      ? "Add restaurant"
                      : "Add listing"}
                </button>
              </div>
            )}
          </div>
          {!admin && (
            <p>
              Editor · Draft changes for approval, handle enquiries and issue
              passes.
            </p>
          )}
          {!record && alert}
          <View key={view} page={view} {...props} />
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          <ShieldCheck size={17} />
          {notice.label}
          <SyncStatus key={notice.revision} revision={notice.revision} />
        </div>
      )}
      {record && (
        <Modal
          title={
            (record.rev ? "Edit " : "Add ") +
            (record.type === "events" ? "event" : "listing")
          }
          close={() => open(null)}
        >
          {alert}
          {admin && active.length > 0 && (
            <QueueShortcut {...props} error={error} />
          )}
          <Listing
            {...props}
            original={record}
            close={() => open(null)}
            remove={remove}
          />
        </Modal>
      )}
    </div>
  );
}
