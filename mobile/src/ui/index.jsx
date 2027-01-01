import {
  Check, ChevronRight, CircleAlert, CircleCheck, Clock3, Info, LoaderCircle,
  OctagonX, TriangleAlert, Waves, WifiOff,
} from "lucide-react";
import Photo from "./Photo";
export { default as Photo } from "./Photo";
export { default as Sheet } from "./Sheet";
export { kinds } from "./kinds";

/* kind: main, quiet or sos */
export function Button({ kind = "main", icon: Icon, busy, disabled, href, className = "", children, ...rest }) {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button", disabled: !!busy || !!disabled })}
      {...rest}
      aria-busy={busy ? true : undefined}
      className={`button ${kind} ${className}`}
    >
      {busy ? <LoaderCircle className="spin" size={20} aria-hidden="true" /> : Icon && <Icon size={20} aria-hidden="true" />}
      <span>{busy || children}</span>
    </Tag>
  );
}

/* `side` puts a small photo beside the words. `status` is an icon and words.
   `big` is a large time above the title. */
export function PhotoCard({ photo, alt, kind, type, big, title, facts = [], status, note, side, ratio = "3 / 2", onClick, ...rest }) {
  const Tag = onClick ? "button" : "article";
  return (
    <Tag className={"photo-card" + (side ? " side" : "")} {...rest} {...(onClick && { type: "button", onClick })}>
      <span className="photo-card-top">
        <Photo id={photo} alt={alt} kind={kind} ratio={side ? "1" : ratio} />
        {type && <span className="plate">{type}</span>}
      </span>
      <span className="photo-card-words">
        {big && <span className="photo-card-big">{big}</span>}
        <strong>{title}</strong>
        {status}
        <span className="facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</span>
        {note && <span className="small muted">{note}</span>}
      </span>
    </Tag>
  );
}

/* `strip` is a low photo along the top edge. */
export function PaperCard({ strip, kicker, title, children, stub }) {
  return (
    <article className="paper-card">
      {strip}
      <div className="paper-main">
        {kicker && <p className="small muted">{kicker}</p>}
        <h3>{title}</h3>
        {children}
      </div>
      {stub && <div className="paper-stub">{stub}</div>}
    </article>
  );
}

/* `big` is a large time or date at the start of the row. `status` is an icon and words. */
export function LineRow({ icon: Icon, big, title, status, note, value, href, onClick, ...rest }) {
  const Tag = href ? "a" : onClick ? "button" : "div";
  return (
    <Tag
      className="line-row"
      {...(href && { href, target: "_blank", rel: "noopener noreferrer" })}
      {...(onClick && { type: "button", onClick })}
      {...rest}
    >
      {Icon && <Icon className="line-icon" size={22} aria-hidden="true" />}
      {big && <span className="line-big">{big}</span>}
      <span className="line-words">
        <strong>{title}</strong>
        {status}
        {note && <span className="small muted">{note}</span>}
      </span>
      {value && <span className="line-value">{value}</span>}
      {(href || onClick) && <ChevronRight className="line-go" size={18} aria-hidden="true" />}
    </Tag>
  );
}

export function Chip({ on, onClick, children }) {
  return (
    <button type="button" className="chip" aria-pressed={!!on} onClick={onClick}>
      {on && <Check size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}

const messages = {
  info: Info, done: CircleCheck, warn: TriangleAlert, error: CircleAlert, offline: WifiOff, wait: LoaderCircle,
};
export function Message({ kind = "info", title, children, action }) {
  const Icon = messages[kind];
  return (
    <div className={"message " + kind} role={kind === "error" ? "alert" : "status"}>
      <Icon className={kind === "wait" ? "spin" : undefined} size={22} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
        {action}
      </div>
    </div>
  );
}

const sea = {
  Green: ["lower", Waves, "Lower risk"],
  Amber: ["care", TriangleAlert, "Take care"],
  Red: ["stop", OctagonX, "Do not swim"],
};
/* An ended level keeps its colour, or turns grey if it was green. Never better. */
export function seaLook(level, due) {
  const [look, Icon, words] = sea[level] ?? ["unknown", Clock3, "No current advice"];
  if (!due || !sea[level]) return { look, Icon, words };
  return { look: level === "Green" ? "unknown" : look, Icon: Clock3, words: "Update due" };
}
export function SeaWord({ level, due }) {
  const { look, Icon, words } = seaLook(level, due);
  return <span className={"sea-word " + look}><Icon size={16} aria-hidden="true" />{words}{due && `, was ${sea[level][2]}`}</span>;
}
export function SeaStatus({ place, level, due, reason }) {
  const { look, Icon, words } = seaLook(level, due);
  return (
    <div className={"sea-status " + look}>
      <Icon size={26} aria-hidden="true" />
      <div>
        <p className="small">{place}</p>
        <strong>{words}</strong>
        {due && sea[level] && <p className="small">It was: {sea[level][2]}</p>}
        {reason && <p className="small">{reason}</p>}
      </div>
    </div>
  );
}

/* shape: card, row, line or words */
export function Skeleton({ shape = "words", count = 1, label = "Loading" }) {
  return (
    <div role="status" className="skeletons">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={"skeleton " + shape} aria-hidden="true">
          <i /><i /><i />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ photo, alt, title, children, action }) {
  return (
    <section className="empty-state">
      {photo && <Photo id={photo} alt={alt} ratio="4 / 3" eager quiet />}
      <h2>{title}</h2>
      <p className="muted">{children}</p>
      {action && <div className="empty-action">{action}</div>}
    </section>
  );
}
