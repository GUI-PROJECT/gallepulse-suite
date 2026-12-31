import { connectedMode, sendAction } from "./data";
import { QRCodeSVG } from "qrcode.react";
import { passStatus } from "./office";
import { readInbox } from "./enquiries";
import { useState, useEffect, useRef } from "react";
import { ArrowRight, Send, Heart, Route, Mail, LogOut } from "lucide-react";
import { places, byId, isOpen, cost, upcoming, demo, matches } from "./data";

export function currentVisitor() {
  try {
    return sessionStorage.getItem("gp.active") || "";
  } catch {
    return "";
  }
}
export const tripKey = (name) =>
  "gallepulse.visitor.v1" + (name ? "." + name : "");
async function pinToken(pin, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: enc.encode(salt),
      iterations: 150000,
    },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export function Account({ user, switchUser, open, close, go }) {
  const [create, setCreate] = useState(false),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    function sync() {
      try {
        setMessages(readInbox().filter((item) => user && item.owner === user));
      } catch {
        fail("Unable to read local enquiries.");
      }
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("inbox-change", sync);
    return () => {
      active.current = false;
      window.removeEventListener("storage", sync);
      window.removeEventListener("inbox-change", sync);
    };
  }, [user]);
  async function submit(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget),
      name = fields.get("alias").toLowerCase(),
      pin = fields.get("pin");
    const key = "gp.profile." + name;
    fail("");
    setBusy(true);
    try {
      let profile = JSON.parse(localStorage.getItem(key));
      if (create && profile)
        return fail(
          "That visitor name already exists. Sign in or choose another.",
        );
      const salt = profile?.salt || crypto.randomUUID();
      const token = await pinToken(pin, salt);
      if (!active.current) return;
      if (!create && profile?.token !== token)
        return fail("Check your visitor name and demo PIN.");
      if (connectedMode) await sendAction("alias", { owner: name });
      if (create) localStorage.setItem(key, JSON.stringify({ salt, token }));
      switchUser(name);
    } catch (error) {
      fail(error.message || "Allow browser storage for demo profiles.");
    } finally {
      setBusy(false);
    }
  }
  return user ? (
    <div className="visitor">
      <p className="kicker">Local demo profile</p>
      <h3>Welcome, {user}</h3>
      <button onClick={() => open("saved")}>
        <Heart />
        Saved places <ArrowRight />
      </button>
      <button onClick={() => open("trip")}>
        <Route />
        My trip <ArrowRight />
      </button>
      <h4>My tickets</h4>
      {!demo.tickets.some((t) => t.holder === user) && (
        <p>No tickets issued yet.</p>
      )}
      {demo.tickets
        .filter((t) => t.holder === user)
        .map((t) => (
          <article key={t.id}>
            <b>
              {t.name} · {t.id}
            </b>
            <p>
              {t.date} · {t.slot} · {t.quantity} × {passStatus(t, demo)}
            </p>
            {demo.listings.find((e) => e.id === t.eventId)?.status ===
              "suspended" && <p>Event suspended</p>}
            <QRCodeSVG
              value={"GALLEPULSE:TICKET:" + t.id}
              size={128}
              marginSize={4}
            />
          </article>
        ))}
      <h4>My enquiries</h4>
      {!messages.length && <p>No enquiries yet.</p>}
      {messages.map((m) => (
        <article key={m.id}>
          <b>
            {m.subject} · {m.status}
          </b>
          <p>{m.message}</p>
          {m.reply && <p>Tourism desk · {m.reply}</p>}
        </article>
      ))}
      <button onClick={() => go("/contact")}>
        <Mail />
        New enquiry
      </button>
      <button
        onClick={() => {
          switchUser("");
          close();
        }}
      >
        <LogOut />
        Sign out
      </button>
    </div>
  ) : (
    <form className="visitor" onSubmit={submit} key={String(create)}>
      <p className="kicker">Visitor profile</p>
      <h3>{create ? "Create account" : "Sign in"}</h3>
      <p>
        Use a fictional name and a made-up PIN. This demo keeps each visitor’s
        trip and favourites in this browser. Guest lists stay separate.
      </p>
      <label>
        Visitor name
        <input
          required
          name="alias"
          pattern="[a-zA-Z0-9_]{3,20}"
          title="3 to 20 letters, numbers or underscores"
          placeholder="e.g. coastal_walks"
          autoComplete="off"
        />
      </label>
      <label>
        Demo PIN
        <input
          type="password"
          required
          pattern="[0-9]{4}"
          inputMode="numeric"
          title="Four digits"
          name="pin"
          placeholder="4 digits"
          maxLength={4}
          autoComplete="new-password"
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="pill primary">
        {create ? "Create account" : "Sign in"}
        <ArrowRight />
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          fail("");
          setCreate(!create);
        }}
      >
        {create ? "Already registered? Sign in" : "New visitor? Sign up"}
      </button>
      <button type="button" onClick={close}>
        Continue as guest
      </button>
    </form>
  );
}
const prompts = [
  "Vegetarian food open now",
  "Galle Lighthouse",
  "Upcoming events",
  "Hotels under LKR 25,000",
  "Plan my day",
  "Beaches",
  "Coastal conditions",
  "Explore the map",
];
function answer(text) {
  const q = text.toLowerCase();
  if (/safety|safe|danger|tide|weather|conditions|swim|emergency/.test(q))
    return [
      "I only have sample conditions. Check live local notices and follow the authorities’ advice.",
      "sea",
      "Sample conditions",
    ];
  if (/plan|itinerary|my day/.test(q))
    return [
      "Choose a landmark, a lunch stop and an evening event. Use Add to trip on each page, then reorder your stops.",
      "trip",
      "Open trip planner",
      ["galle-lighthouse", "pedlars-table", "rampart-walk"]
        .map(byId)
        .filter(Boolean),
    ];
  if (/map|directions/.test(q) && !q.includes("lighthouse"))
    return [
      "Choose a pin to see the place and its details. Dashed markers show approximate areas.",
      "/map",
      "Explore map",
    ];
  let list, path, title;
  if (/event|happening|what.s on/.test(q)) {
    list = places.filter(upcoming);
    path = "/events";
    title = "All events";
  } else if (/hotel|stay|room/.test(q)) {
    const budget = /25,?000|budget|cheap/.test(q);
    list = places.filter(
      (p) =>
        p.type === "hotels" &&
        p.available &&
        (!budget || Number(p.price.replaceAll(",", "")) <= 25000),
    );
    path = "/hotels?available=1" + (budget ? "&price=stay" : "");
    title = "Available stays";
  } else if (/veg|halal|food|eat|café|cafe|restaurant|lunch|dinner/.test(q)) {
    const diet = q.includes("veg")
      ? "vegetarian"
      : q.includes("halal")
        ? "halal"
        : "";
    list = places.filter(
      (p) =>
        p.type === "food" && isOpen(p) && p.tags.toLowerCase().includes(diet),
    );
    path = "/food?open=1" + (diet ? "&diet=" + diet : "");
    title = "Open restaurants";
  } else if (/beach/.test(q)) {
    list = places.filter((p) => p.type === "beaches");
    path = "/beaches";
    title = "All beaches";
  } else {
    list = q.includes("lighthouse")
      ? [byId("galle-lighthouse")].filter(Boolean)
      : places.filter((p) => q.includes(p.name.toLowerCase()) || matches(p, q));
    if (!list.length)
      return [
        "I couldn’t match that. Try a place name or leave a sample enquiry.",
        "/contact",
        "Contact the tourism desk",
      ];
    path = "/place/" + list[0].id;
    title = "Details and location";
  }
  return [
    list.length
      ? "Here are matches for the sample day at " + demo.time + "."
      : "No current matches on the sample day.",
    path,
    title,
    list.slice(0, 3),
  ];
}
export function Guide({ open, go }) {
  const [log, set] = useState([]),
    end = useRef(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [log]);
  // Mobile browsers can shrink only the visual viewport when the keyboard opens.
  useEffect(() => {
    const view = window.visualViewport,
      panel = end.current.closest(".guidePanel");
    if (!view || !panel) return;
    function fit() {
      panel.style.height = view.height + "px";
      panel.classList.toggle("compact", view.height < 560);
      end.current?.scrollIntoView({ block: "nearest" });
    }
    fit();
    view.addEventListener("resize", fit);
    return () => view.removeEventListener("resize", fit);
  }, []);
  function ask(text) {
    if (text.trim()) set((v) => [...v.slice(-7), text.trim()]);
  }
  return (
    <div className="guide">
      <p>Local demo guide · Sample answers</p>
      <div className="conversation" role="log">
        <article>What would you like to discover in Galle?</article>
        {log.map((q, i) => {
          const [reply, path, title, list] = answer(q);
          return (
            <div key={i + q}>
              <p className="question">{q}</p>
              <article>
                {reply}
                {list?.map((p) => (
                  <button key={p.id} onClick={() => go("/place/" + p.id)}>
                    <b>{p.name}</b>
                    <small>
                      {cost(p)} · {p.hours}
                    </small>
                  </button>
                ))}
                <button
                  className="textlink"
                  onClick={() => (path.startsWith("/") ? go(path) : open(path))}
                >
                  {title}
                  <ArrowRight size={16} />
                </button>
              </article>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="prompts">
        {prompts.map((p) => (
          <button key={p} onClick={() => ask(p)}>
            {p}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(e.currentTarget.question.value);
          e.currentTarget.reset();
        }}
      >
        <input
          name="question"
          aria-label="Ask Galle"
          placeholder="Ask about Galle…"
          required
          maxLength={160}
        />
        <button className="pill primary" aria-label="Send question">
          <Send size={19} />
        </button>
      </form>
    </div>
  );
}
