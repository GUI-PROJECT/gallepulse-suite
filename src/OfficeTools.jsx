import { ReportRing } from "./Harbour";
import { useState, useEffect, useRef } from "react";
import {
  Bell,
  Command,
  ArrowUpRight,
  X,
  MapPin,
  Ticket,
  Plus,
  LifeBuoy,
  CalendarDays,
} from "lucide-react";
import {
  demo,
  localOnly,
  places,
  lastReceipt,
  hosted,
  connectedMode,
} from "./data";
import { now, stamp, spots } from "./office";
import { readInbox } from "./enquiries";
import { anchors } from "./geo";
import AreaMap from "./AreaMap";
import { Rescue } from "./Operations";
import { fresh } from "./Listing";

export function SyncStatus({ revision }) {
  const [seen, set] = useState(lastReceipt);
  useEffect(() => {
    set(lastReceipt);
    const receive = (e) => set(e.detail);
    window.addEventListener("visitor-receipt", receive);
    return () => window.removeEventListener("visitor-receipt", receive);
  }, []);
  return (
    <small>
      {localOnly
        ? "Session only"
        : seen === demo.generation + "/" + revision
          ? "Visitor site updated · " + revision
          : (connectedMode
              ? "Saved to server · revision "
              : "Saved locally · revision ") + revision}
    </small>
  );
}
export function Countdown({ until }) {
  const [left, set] = useState(10);
  useEffect(() => {
    const t = setInterval(
      () => set(Math.max(0, Math.ceil((until - Date.now()) / 1000))),
      200,
    );
    return () => clearInterval(t);
  }, [until]);
  return <b className="undoTime">{left}s</b>;
}
function Panel({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="sheet officePanel"
      ref={ref}
      onCancel={close}
      aria-label={title}
    >
      <div className="between sheetTop">
        <h3>{title}</h3>
        <button aria-label="Close panel" onClick={close}>
          <X size={17} />
        </button>
      </div>
      <div className="panelBody">{children}</div>
    </dialog>
  );
}
export function QueueShortcut(props) {
  const [show, toggle] = useState(false);
  return (
    <>
      <button className="warn" onClick={() => toggle(true)}>
        Open SOS · Prototype: no real alert is sent <LifeBuoy size={17} />
      </button>
      {show && (
        <Panel title="SOS queue" close={() => toggle(false)}>
          {props.error && <p role="alert">{props.error}</p>}
          <Rescue {...props} />
        </Panel>
      )}
    </>
  );
}
export function Tools({ links, go, admin, active, open }) {
  const [panel, set] = useState(""),
    [query, search] = useState(""),
    [, refresh] = useState(0);
  useEffect(() => {
    const key = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search("");
        set("Find a page or listing");
      }
    };
    const sync = () => refresh((i) => i + 1);
    window.addEventListener("keydown", key);
    window.addEventListener("storage", sync);
    window.addEventListener("inbox-change", sync);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("storage", sync);
      window.removeEventListener("inbox-change", sync);
    };
  }, []);
  const notifications = [
    ...(admin
      ? [
          ["sos", "Open SOS alerts", active.length],
          [
            "reviews",
            "Pending reviews",
            demo.reviews.filter((r) => r.status === "pending").length,
          ],
          [
            "all",
            "Awaiting approval",
            [...demo.listings, ...demo.proposals].filter(
              (p) => p.status === "pending",
            ).length,
          ],
          [
            "coast",
            "High risk or high tide",
            demo.coast.filter((s) => /High/.test(s)).length,
          ],
        ]
      : []),
    [
      "inbox",
      "Unanswered enquiries",
      readInbox().filter((i) => i.status === "pending").length,
    ],
  ];
  const total = notifications.reduce((a, item) => a + item[2], 0);
  const results = [
    ...links.map(([id, name]) => ({ id, name, group: "Page" })),
    ...demo.listings
      .filter((p) => p.status !== "archived")
      .map((p) => {
        const item = demo.proposals.find((v) => v.id === p.id) || p;
        return { id: p.id, name: item.name, group: item.area, item };
      }),
  ].filter((r) =>
    (r.name + " " + r.group).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="utilityTools">
      <button
        aria-label="Search office"
        title="Search office (Ctrl + K)"
        onClick={() => {
          search("");
          set("Find a page or listing");
        }}
      >
        <Command size={17} />
        <span>Ctrl K</span>
      </button>
      <button
        aria-label={"Notifications, " + total}
        onClick={() => set("Notifications")}
      >
        <Bell size={17} />
        {total > 0 && <b>{total}</b>}
      </button>
      {panel && (
        <Panel title={panel} close={() => set("")}>
          {panel === "Notifications" ? (
            notifications.map(([id, label, n]) => (
              <button
                key={id}
                className="line"
                onClick={() => {
                  set("");
                  go(id === "all" ? "pending" : id);
                }}
              >
                {label}
                <b>{n}</b>
              </button>
            ))
          ) : (
            <>
              <input
                autoFocus
                aria-label="Command search"
                placeholder="Search sections, venues and places"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.nextElementSibling?.click();
                  }
                }}
              />
              {results.map((r) => (
                <button
                  className="line"
                  key={r.id}
                  onClick={() => {
                    set("");
                    if (r.item) open(r.item);
                    else go(r.id);
                  }}
                >
                  {r.name}
                  <small>{r.group}</small>
                </button>
              ))}
              {!results.length && <p>No match. Try a place name or area.</p>}
            </>
          )}
        </Panel>
      )}
    </div>
  );
}

export function QuickActions({ go, open }) {
  return (
    <div className="officeQuick tools">
      <button onClick={() => open(fresh("food"))}>
        <Plus size={16} />
        Restaurant
      </button>
      <button onClick={() => open(fresh("events"))}>
        <CalendarDays size={16} />
        New event
      </button>
      <button onClick={() => go("map")}>
        <MapPin size={16} />
        Operations map
      </button>
      <button onClick={() => go("tickets")}>
        <Ticket size={16} />
        Ticket register
      </button>
    </div>
  );
}

export function OpsMap({ open, admin, active, go }) {
  const [layer, set] = useState("All"),
    [selection, focus] = useState("");
  const pins = [
    ...places.map((p) => ({ ...p, layer: p.slots ? "Events" : "Places" })),
    ...(admin
      ? active.map((a) => ({
          name: "SOS · " + spots[a.spot],
          id: a.id,
          precision: a.status,
          coords:
            anchors[["flag-rock", "unawatuna-beach", "jungle-beach"][a.spot]],
          layer: "Alerts",
        }))
      : []),
  ].filter((p) => p.coords && (layer === "All" || p.layer === layer));
  const current = pins.find((p) => p.id === selection) || pins[0];
  function inspect(p) {
    if (p.layer === "Alerts") go("sos");
    else open(p);
  }
  return (
    <section className="box opsMap">
      <div className="tools">
        {["All", "Places", "Events", ...(admin ? ["Alerts"] : [])].map((l) => (
          <button
            key={l}
            aria-pressed={l === layer}
            onClick={() => {
              set(l);
              focus("");
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {current ? (
        <>
          <AreaMap
            items={pins}
            focus={current.id}
            navigate={(url) =>
              inspect(pins.find((p) => url.endsWith("/" + p.id)))
            }
          />
          <div className="tools">
            <select
              aria-label="Map selection"
              value={current.id}
              onChange={(e) => focus(e.target.value)}
            >
              {pins.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button className="primaryA" onClick={() => inspect(current)}>
              Inspect <ArrowUpRight size={16} />
            </button>
          </div>
        </>
      ) : (
        <p>No mapped entries in this layer.</p>
      )}
      <p>
        Area pins are approximate. Unverified places without coordinates are
        excluded.
      </p>
    </section>
  );
}

export function Calendar({ day, pick }) {
  const [month, set] = useState(() => stamp(now(demo)).slice(0, 7));
  const [year, m] = month.split("-").map(Number);
  const count = new Date(year, m, 0).getDate();
  const events = demo.listings.filter(
    (p) => p.slots && !["archived", "cancelled"].includes(p.status),
  );
  return (
    <details className="agenda">
      <summary>Event calendar {day && " · " + day}</summary>
      <div className="tools">
        <input
          type="month"
          aria-label="Calendar month"
          value={month}
          onChange={(e) => {
            if (e.target.value) {
              set(e.target.value);
              pick("");
            }
          }}
        />
        <button onClick={() => pick("")}>All dates</button>
      </div>
      <div className="month">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = month + "-" + String(i + 1).padStart(2, "0"),
            entries = events.filter((p) => p.date === date);
          return (
            <button
              key={date}
              style={
                i
                  ? {}
                  : {
                      gridColumn:
                        ((new Date(year, m - 1, 1).getDay() + 6) % 7) + 1,
                    }
              }
              aria-label={date + ", " + entries.length + " events"}
              aria-pressed={day === date}
              onClick={() => pick(day === date ? "" : date)}
            >
              {i + 1}
              {entries.length > 0 && <b>{entries.length}</b>}
            </button>
          );
        })}
      </div>
    </details>
  );
}

export function Reviews({ save }) {
  const [q, search] = useState(""),
    [status, filter] = useState(""),
    [page, turn] = useState(0);
  const rows = demo.reviews
    .map((r) => ({
      ...r,
      name:
        demo.listings.find((p) => p.id === r.place)?.name || "Removed listing",
    }))
    .filter(
      (r) =>
        (!status || status === r.status) &&
        (r.name + " " + r.comment).toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
    );
  const max = Math.max(0, Math.ceil(rows.length / 8) - 1),
    i = Math.min(page, max);
  return (
    <section className="box">
      <div className="tools">
        <input
          aria-label="Search reviews"
          placeholder="Place or review"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            turn(0);
          }}
        />
        <select
          aria-label="Review status"
          value={status}
          onChange={(e) => {
            filter(e.target.value);
            turn(0);
          }}
        >
          <option value="">All · pending first</option>
          {["pending", "approved", "hidden"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      {!rows.length && <p>No reviews match these filters.</p>}
      {rows.slice(i * 8, i * 8 + 8).map((r) => (
        <div key={r.id} className="line reviewLine">
          <div>
            <b>
              {r.name} · {r.stars} / 5
            </b>
            <small>{r.comment}</small>
          </div>
          <span key={r.status} className="badge">
            {r.status}
          </span>
          {["approved", "hidden"]
            .filter((v) => v !== r.status)
            .map((v) => (
              <button
                key={v}
                onClick={() =>
                  save(
                    "Review " + v + " · " + r.name + " · " + r.id,
                    (d) => {
                      const row = d.reviews.find((x) => x.id === r.id);
                      if (row.status !== r.status)
                        throw Error("This review has changed.");
                      row.status = v;
                    },
                    true,
                  )
                }
              >
                {v === "approved" ? "Approve" : "Hide"}
              </button>
            ))}
        </div>
      ))}
      <div className="between">
        <small>
          {rows.length} reviews · Page {i + 1} of {max + 1}
        </small>
        <div className="tools">
          <button disabled={!i} onClick={() => turn(i - 1)}>
            Previous
          </button>
          <button disabled={i === max} onClick={() => turn(i + 1)}>
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
export function Timeline({ rows = demo.history.slice(0, 4) }) {
  return (
    <ol className="timeline">
      {!rows.length ? (
        <li>No matching activity yet.</li>
      ) : (
        rows.map(([time, person, action], i) => (
          <li key={time + person + action + i}>
            <b>{action}</b>
            <small>
              {time} · {person}
            </small>
          </li>
        ))
      )}
    </ol>
  );
}

export function Reports() {
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [who, choose] = useState(""),
    [chart, select] = useState("Residence"),
    [limit, more] = useState(20);
  const rows = demo.history.filter(
    ([time, name]) =>
      (!from || time.slice(0, 10) >= from) &&
      (!to || time.slice(0, 10) <= to) &&
      (!who || name === who),
  );
  const series = {
    Residence: [
      ["Sri Lanka", 48],
      ["India", 28],
      ["UK", 24],
    ],
    "Peak hours": [
      ["10:00", 24],
      ["14:00", 42],
      ["17:00", 34],
    ],
    "Staff activity": [...new Set(rows.map((r) => r[1]))].map((n) => [
      n,
      rows.filter((r) => r[1] === n).length,
    ]),
  };
  const actual = chart === "Staff activity";
  const csv = [["Time (Sri Lanka)", "Officer", "Action"], ...rows]
    .map((r) =>
      r
        .map(
          (s) =>
            '"' +
            s.replace(/^(?=[=+@\-\t\r])/, "'").replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  return (
    <>
      <section className="box">
        <div className="tools">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </label>
          <label>
            Officer
            <select value={who} onChange={(e) => choose(e.target.value)}>
              <option value="">All staff</option>
              {demo.users.map((u) => (
                <option key={u.name}>{u.name}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              choose("");
              start("");
              end("");
            }}
          >
            Reset filters
          </button>
        </div>
        {from && to && from > to && (
          <p role="alert">End date must follow the start date.</p>
        )}
      </section>
      <div className="columns">
        <section className="box">
          <div className="between">
            <h3>Activity log · {rows.length}</h3>
            <a
              className="exportLog"
              download={
                "gallepulse-" +
                (from || "all") +
                "-" +
                (to || "latest") +
                ".csv"
              }
              href={
                "data:text/csv;charset=utf-8,%EF%BB%BF" +
                encodeURIComponent(csv)
              }
            >
              Export CSV
            </a>
          </div>
          <Timeline rows={rows.slice(0, limit)} />
          {rows.length > limit && (
            <button onClick={() => more(limit + 20)}>Show more</button>
          )}
        </section>
        <section className="box">
          <h3>
            {actual ? "Actions in selected period" : "Sample data · Visitors"}
          </h3>
          <select
            aria-label="Report chart"
            value={chart}
            onChange={(e) => select(e.target.value)}
          >
            {Object.keys(series).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <div key={chart} className="series">
            {series[chart].length ? (
              <ReportRing series={series[chart]} actual={actual} />
            ) : (
              <p>No actions in this period.</p>
            )}
          </div>
          <p>
            {actual
              ? "Activity counts reflect the selected staff and dates."
              : "Illustrative visitor percentages are fixed. Filters apply to staff activity and CSV."}
          </p>
          <details>
            <summary>About demo data</summary>
            <p>
              Fictional profiles, enquiries, tickets and sample positions
              demonstrate local visitor services.{" "}
              {hosted
                ? "The hosted demo"
                : connectedMode
                  ? "The local server"
                  : "This browser"}{" "}
              keeps the last 200 staff actions.{" "}
              {hosted &&
                "Hosted records expire after 24 hours of inactivity. Use fictional information only."}{" "}
              Reset demo restores the catalogue and removes new enquiries,
              tickets, alerts and activity. Visitor profiles and saved trips
              remain until cleared separately in Demo controls.
            </p>
          </details>
        </section>
      </div>
    </>
  );
}
