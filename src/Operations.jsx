import { useEffect, useState } from "react";
import { confirmOffice } from "./officeConfirm";
import { Risk } from "./Risk";
import { QRCodeSVG } from "qrcode.react";
import { Printer, ArrowRight } from "lucide-react";
import {
  demo,
  places,
  byId,
  resetCatalog,
  hosted,
  connectedMode,
} from "./data";
import {
  checkInTicket,
  issueTicket,
  passStatus,
  issued,
  stamp,
  now,
  setClock,
  at,
  spots,
  zoneName,
  visitors,
} from "./office";
import { sosPin } from "./geo";
import AreaMap from "./AreaMap";
import { readInbox, replyToEnquiry } from "./enquiries";
export function Tickets({ save, admin, page }) {
  const choices = places.filter(
    (p) => p.slots && p.status === "published" && !p.spectator,
  );
  const [preview, expand] = useState(false),
    [issuing, pending] = useState(false);
  const [selected, choose] = useState(""),
    [time, slot] = useState(""),
    [holder, set] = useState(visitors[0]),
    [qty, count] = useState(1),
    [code, scan] = useState(""),
    [active, show] = useState("");
  const [onlyToday, today] = useState(page === "today");
  const rows = demo.tickets.filter(
    (t) =>
      !onlyToday ||
      stamp(t.issuedAt).slice(0, 10) === stamp(now(demo)).slice(0, 10),
  );
  const event = choices.find((p) => p.id === selected) || choices[0],
    start = event?.slots.includes(time) ? time : event?.slots[0],
    pass = rows.find((t) => t.id === active) || rows[0];
  const remaining = event ? event.capacity - issued(demo, event.id, start) : 0;
  const [, profileRefresh] = useState(0);
  useEffect(() => {
    const sync = (e) => {
      if (e.key?.startsWith("gp.profile.")) profileRefresh((n) => n + 1);
    };
    window.addEventListener("storage", sync);
    window.addEventListener("inbox-change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("inbox-change", sync);
    };
  }, []);
  let keys = [];
  try {
    keys = Object.keys(localStorage);
  } catch {}
  const profiles = keys
    .filter((k) => k.startsWith("gp.profile."))
    .map((k) => k.slice(11));
  function issue() {
    if (issuing || !event) return;
    pending(true);
    let id;
    save("Ticket issued", (d) => {
      id = issueTicket(d, event.id, start, holder, +qty).id;
      return id + " · " + event.name;
    })
      .then((ok) => ok && show(id))
      .finally(() => pending(false));
  }
  function check(c) {
    save("Checked in · " + c.trim().split(":").pop(), (d) =>
      checkInTicket(d, c),
    ).then((ok) => {
      if (ok) {
        today(false);
        show(c.trim().split(":").pop());
      }
    });
  }
  return (
    <div className="columns">
      <div>
        <section className="box">
          <h3>Issue a pass</h3>
          <div className="fields">
            <label>
              Event
              <select
                value={event?.id || ""}
                onChange={(e) => {
                  choose(e.target.value);
                  slot("");
                }}
              >
                {choices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Time slot
              <select
                value={start || ""}
                onChange={(e) => slot(e.target.value)}
              >
                {event?.slots.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Sample visitor
              <select value={holder} onChange={(e) => set(e.target.value)}>
                {[
                  ...new Set([
                    ...visitors,
                    ...profiles,
                    ...(demo.aliases || []),
                  ]),
                ].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input
                type="number"
                min="1"
                max={remaining}
                value={qty}
                onChange={(e) => count(e.target.value)}
              />
            </label>
          </div>
          <div className="between">
            <span>
              {event?.date} · {remaining} seats left
            </span>
            <button
              className="primaryA"
              disabled={issuing || !event || !remaining}
              onClick={issue}
            >
              Issue ticket
            </button>
          </div>
          <small>Demo payment: no money is charged</small>
        </section>
        <section className="box">
          <h3>Ticket register</h3>
          <div className="tools">
            <input
              aria-label="Ticket code"
              placeholder="Ticket ID or QR code"
              value={code}
              onChange={(e) => scan(e.target.value)}
            />
            <button onClick={() => check(code)}>Check in</button>
          </div>
          <label className="tick">
            <input
              type="checkbox"
              checked={onlyToday}
              onChange={(e) => today(e.target.checked)}
            />
            Issued today
          </label>
          <small>
            {rows.length} passes · {rows.reduce((n, t) => n + t.quantity, 0)}{" "}
            guests
          </small>
          {rows.map((t) => (
            <button className="line" key={t.id} onClick={() => show(t.id)}>
              <strong>{t.id}</strong>
              {t.holder} · {t.slot} · ×{t.quantity}
              <span className="badge">{passStatus(t, demo)}</span>
            </button>
          ))}
        </section>
      </div>
      {pass && (
        <section
          key={pass.id}
          className={"box pass" + (preview ? " printPreview" : "")}
        >
          <div className="eyeline">GallePulse · Demo pass</div>
          <h2>{pass.name}</h2>
          <p>{pass.venue}</p>
          <h3>
            {pass.date} · {pass.slot}
          </h3>
          <p>
            {pass.holder} · {pass.quantity}{" "}
            {pass.quantity === 1 ? "guest" : "guests"}
          </p>
          <QRCodeSVG
            value={"GALLEPULSE:TICKET:" + pass.id}
            size={152}
            marginSize={4}
          />
          <h3>
            {pass.id} · {passStatus(pass, demo)}
          </h3>
          <p>
            Check-in {stamp(pass.validFrom).slice(11)} –{" "}
            {stamp(pass.expiresAt).slice(11)}
          </p>
          <div className="tools">
            <button aria-pressed={preview} onClick={() => expand(!preview)}>
              {preview ? "Exit preview" : "Print preview"}
            </button>
            <button onClick={() => window.print()}>
              <Printer size={16} />
              Print
            </button>
            <button onClick={() => check(pass.id)}>Simulate scan</button>
            {admin && pass.status === "active" && (
              <button
                className="danger"
                onClick={async () =>
                  (await confirmOffice(
                    "Cancel " + pass.id + "?",
                    "Cancel ticket",
                  )) &&
                  save(
                    "Ticket cancelled · " + pass.id,
                    (d) => {
                      const t = d.tickets.find((v) => v.id === pass.id);
                      if (t.status !== "active")
                        throw Error("Ticket already used.");
                      t.status = "cancelled";
                    },
                    true,
                  )
                }
              >
                Cancel pass
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
export function Coast({ save }) {
  return (
    <>
      <p>
        Sample readings only. Red risk suspends events until an officer resumes
        them.
      </p>
      <div className="tri">
        {demo.sea.map((s, i) => (
          <form
            className="box"
            key={s.name + s.expiry + s.level + s.high + s.reason}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              save(
                "Reading updated · " + s.name,
                (d) => {
                  if (JSON.stringify(d.sea[i]) !== JSON.stringify(s))
                    throw Error("Reading changed. Review the new conditions.");
                  const level = f.get("level"),
                    expiry = at(...f.get("expiry").split("T"));
                  if (expiry <= now(d))
                    throw Error("Expiry must be in the future.");
                  d.sea[i] = {
                    name: s.name,
                    level,
                    expiry,
                    high: f.has("high"),
                    reason: f.get("reason"),
                  };
                  if (level === "Red")
                    d.listings
                      .filter(
                        (v) =>
                          v.sea === String(i) &&
                          v.type === "events" &&
                          v.status === "published",
                      )
                      .forEach((v) => {
                        v.status = "suspended";
                        v.rev++;
                      });
                },
                true,
              );
            }}
          >
            <h3>{s.name}</h3>
            <p
              className={
                "badge " + (demo.coast[i] === "Unknown" ? "" : s.level)
              }
            >
              <Risk text={demo.coast[i]} />
            </p>
            <label>
              Risk
              <select name="level" defaultValue={s.level}>
                <option>Green</option>
                <option>Amber</option>
                <option>Red</option>
              </select>
            </label>
            <label className="tick">
              <input type="checkbox" name="high" defaultChecked={s.high} />
              High tide
            </label>
            <label>
              Reason
              <input name="reason" defaultValue={s.reason} required />
            </label>
            <label>
              Expiry
              <input
                name="expiry"
                type="datetime-local"
                required
                defaultValue={stamp(s.expiry).replace(" ", "T")}
              />
            </label>
            <button className="primaryA">Update reading</button>
          </form>
        ))}
      </div>
      {demo.listings
        .filter((p) => p.status === "suspended")
        .map((p) => (
          <div key={p.id} className="box">
            {p.name} suspended · Affected passes{" "}
            {demo.tickets
              .filter(
                (t) =>
                  t.eventId === p.id &&
                  t.status === "active" &&
                  t.expiresAt > now(demo),
              )
              .map((t) => t.id)
              .join(", ") || "None"}
          </div>
        ))}
    </>
  );
}
// Before an alert closes, an older record holds the visitor's words in note.
const visitorNote = (a) => a.visitorNote || (a.ended ? "" : a.note);
export function Rescue({ save, officer }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <>
      <p>Prototype: no real alert is sent</p>
      {demo.alerts.map((a) => {
        const next = {
          sent: "acknowledged",
          acknowledged: "dispatched",
          dispatched: "resolved",
        }[a.status];
        return (
          <section className="box columns" key={a.id}>
            <div>
              <h3>
                {a.id} · {zoneName(a)}
              </h3>
              <p>
                {a.source} ·{" "}
                {a.status === "cancelled" ? "Cancelled by visitor" : a.status} ·{" "}
                {Math.floor(((a.ended || Date.now()) - a.started) / 1000)}{" "}
                seconds
              </p>
              <p>
                {a.officer && "Officer · " + a.officer + " · "}
                {a.team} {a.ended && a.note && "· Closing note · " + a.note}
              </p>
              {visitorNote(a) && (
                <p style={{ overflowWrap: "anywhere" }}>
                  <b>Visitor note</b> · {visitorNote(a)}
                </p>
              )}
              {!sosPin(a).gps && (
                <p>
                  {a.coords ? (
                    <>
                      <b>GPS</b> · {a.coords.join(", ")} · Outside this map.
                    </>
                  ) : (
                    <b>No location</b>
                  )}
                  {sosPin(a).coords && " The pin shows the zone."}
                </p>
              )}
              {a.coords && a.accuracy !== undefined && (
                <p>
                  <b>GPS accuracy</b> · ±{a.accuracy} m
                </p>
              )}
              {next && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    save(
                      next + " · " + a.id,
                      (d) => {
                        const row = d.alerts.find((v) => v.id === a.id);
                        if (row.status !== a.status)
                          throw Error("Status changed.");
                        row.status = next;
                        row.officer = officer;
                        if (f.has("team")) row.team = f.get("team");
                        if (f.has("note")) {
                          const original = visitorNote(row);
                          if (original) row.visitorNote = original;
                          row.note = f.get("note");
                          row.ended = Date.now();
                        }
                      },
                      true,
                    );
                  }}
                >
                  {next === "dispatched" && (
                    <label>
                      Demo team
                      <select name="team">
                        <option>Lifeguard</option>
                        <option>Tourist Police</option>
                      </select>
                    </label>
                  )}
                  {next === "resolved" && (
                    <label>
                      Closing note
                      <input name="note" required />
                    </label>
                  )}
                  <button className="primaryA">
                    {
                      {
                        acknowledged: "Acknowledge",
                        dispatched: "Dispatch",
                        resolved: "Resolve",
                      }[next]
                    }
                  </button>
                </form>
              )}
            </div>
            {sosPin(a).coords && (
              <AreaMap
                items={[
                  {
                    ...sosPin(a),
                    name: zoneName(a) + (sosPin(a).gps ? " · GPS" : ""),
                    id: a.id,
                    precision: sosPin(a).gps ? "Visitor GPS" : "Sample SOS",
                  },
                ]}
              />
            )}
          </section>
        );
      })}
    </>
  );
}
export function Inbox({ save }) {
  const [q, search] = useState(""),
    [count, more] = useState(8);
  const [filter, set] = useState("pending"),
    [items, refresh] = useState(readInbox);
  useEffect(() => {
    const sync = () => refresh(readInbox());
    window.addEventListener("storage", sync);
    window.addEventListener("inbox-change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("inbox-change", sync);
    };
  }, []);
  const rows = items.filter(
    (i) =>
      (!filter || i.status === filter) &&
      [i.subject, i.name, i.message]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="tools">
        <input
          aria-label="Search enquiries"
          value={q}
          placeholder="Search enquiries"
          onChange={(e) => {
            search(e.target.value);
            more(8);
          }}
        />
        <select
          aria-label="Enquiry status"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          <option value="pending">Pending</option>
          <option value="">All enquiries</option>
          <option value="handled">Handled</option>
        </select>
      </div>
      {!rows.length && <p>No enquiries in this view.</p>}
      {rows.slice(0, count).map((item) => (
        <form
          className="box"
          key={item.id}
          onSubmit={(e) => {
            e.preventDefault();
            const text = e.currentTarget.reply.value;
            save("Enquiry handled · " + item.id, (d) => {
              replyToEnquiry(item.id, text, d);
            }).then((ok) => {
              if (ok) refresh(readInbox());
            });
          }}
        >
          <h3>
            {item.subject || "General enquiry"} · {item.status}
          </h3>
          <small>
            {item.name} · {item.email}
          </small>
          <p>{item.message}</p>
          {item.reply || (
            <div className="tools">
              <input
                aria-label="Sample reply"
                required
                pattern=".*\S.*"
                name="reply"
                placeholder="Local reply only"
              />
              <button>Mark handled</button>
            </div>
          )}
        </form>
      ))}
      {rows.length > count && (
        <button onClick={() => more(count + 8)}>Show more enquiries</button>
      )}
    </>
  );
}
export function Settings({ save }) {
  const generation = demo.generation;
  const [resetError, problem] = useState("");
  const [failed, set] = useState(false);
  return (
    <div className="columns">
      <div className="box">
        <h3>Presenter controls</h3>
        <p>Sample time · Sri Lanka</p>
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            const v = e.currentTarget.time.value;
            save(
              "Clock set · " + v,
              (d) => setClock(d, at(...v.split("T"))),
              true,
            );
          }}
        >
          <input
            type="datetime-local"
            name="time"
            key={demo.demoAnchorMs}
            aria-label="Demo time"
            required
            defaultValue={stamp(now(demo)).replace(" ", "T")}
          />
          <button>Set clock</button>
        </form>
        <div className="tools">
          <button
            onClick={() =>
              save("Clock updated", (d) => setClock(d, now(d), !d.paused), true)
            }
          >
            {demo.paused ? "Resume" : "Pause"}
          </button>
          <button
            onClick={() =>
              save(
                "Jumped to 16:16",
                (d) => setClock(d, at(stamp(now(d)).slice(0, 10), "16:16")),
                true,
              )
            }
          >
            Jump to 16:16
          </button>
        </div>
        <label>
          Simulated position
          <select
            value={demo.position || ""}
            onChange={(e) => {
              const id = e.target.value;
              save(
                "Position updated · " + (id || "Galle City"),
                (d) => {
                  d.position = id;
                  d.originCoords = byId(id)?.coords || [6.032814, 80.214955];
                },
                true,
              );
            }}
          >
            <option value="">Galle City</option>
            {places
              .filter((p) => p.coords && !p.slots)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        {!hosted && (
          <button
            className="danger"
            onClick={async () => {
              if (
                await confirmOffice(
                  "Restore sample listings, tickets, alerts and enquiries in every local window? Unsaved edits will close.",
                  "Reset all windows",
                )
              ) {
                try {
                  await resetCatalog(generation);
                } catch (e) {
                  problem(e.message);
                }
              }
            }}
          >
            Reset demo
          </button>
        )}
        <button
          className="danger"
          onClick={async () => {
            if (
              await confirmOffice(
                "Remove all demo visitor profiles, saved places and trips from this browser? This cannot be undone.",
                "Clear visitor data",
              )
            ) {
              try {
                Object.keys(localStorage)
                  .filter(
                    (k) =>
                      k.startsWith("gp.profile.") ||
                      k.startsWith("gallepulse.visitor.v1"),
                  )
                  .forEach((k) => localStorage.removeItem(k));
                problem("Visitor profiles and trips cleared.");
              } catch {
                problem("Unable to clear browser storage.");
              }
            }
          }}
        >
          {connectedMode
            ? "Clear profiles & trips in this browser"
            : "Clear visitor profiles & trips"}
        </button>
        {resetError && <p role="status">{resetError}</p>}
      </div>
      <section className="box">
        <h3>Rescue simulator</h3>
        <p>Prototype: no real alert is sent</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (demo.failure) {
              set(true);
              save(
                "Demo alert failed. Retry.",
                (d) => (d.failure = false),
                true,
              );
              return;
            }
            set(false);
            save(
              "Sample SOS received",
              (d) =>
                d.alerts.unshift({
                  id: "S-" + (100 + d.alerts.length),
                  spot: +f.get("spot"),
                  source: f.get("source"),
                  status: "sent",
                  started: Date.now(),
                }),
              true,
            );
          }}
        >
          <label>
            Source
            <select name="source">
              <option>Mobile</option>
              <option>Watch</option>
            </select>
          </label>
          <label>
            Zone
            <select name="spot">
              {spots.map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="tick">
            <input
              type="checkbox"
              checked={!!demo.failure}
              onChange={() =>
                save("Simulator updated", (d) => (d.failure = !d.failure), true)
              }
            />
            Fail next alert
          </label>
          <button>
            {failed ? "Retry" : "Simulate incoming SOS"}
            <ArrowRight size={16} />
          </button>
        </form>
      </section>
    </div>
  );
}
