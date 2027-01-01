import { EmptyState, Message, Photo, PhotoCard, SeaStatus, Skeleton } from "../ui";
import { useData } from "../data/store";
import { photoLabel } from "../data/photos";
import { galleTime, priceText, typeNames, usePublic } from "../data/view";
import { now } from "../../../src/office";
import Connection, { TryAgain } from "./Connection";

function Hero() {
  return (
    <section className="hero">
      <Photo id={32} alt="Galle Lighthouse above the fort walls" ratio="auto" focus="86% 50%" eager quiet />
      <div className="hero-words">
        <p className="eyebrow">Southern Sri Lanka</p>
        <h1>Discover <em>Galle</em></h1>
        <p>Galle Lighthouse, on the fort walls.</p>
      </div>
    </section>
  );
}
function Sea({ data }) {
  return (
    <section className="grid gap-3" aria-label="Sea levels">
      <h2>The sea now</h2>
      {data.sea.map((s, i) => {
        const ended = data.coast[i] === "Unknown";
        return (
          <SeaStatus
            key={s.name}
            place={s.name}
            level={ended ? null : s.level}
            reason={
              ended
                ? "The last advice has ended"
                : [s.high && "High tide", s.reason, "Until " + galleTime(s.expiry, now(data))].filter(Boolean).join(" · ")
            }
          />
        );
      })}
      {!data.sea.length && <Message kind="warn" title="No sea advice right now" />}
      <p className="small muted">Demo advice from GallePulse. Always follow lifeguards and beach flags.</p>
    </section>
  );
}
function Places({ data }) {
  const places = data.listings.filter((p) => p.status === "published" && p.type !== "events");
  if (!places.length)
    return <EmptyState title="No places yet">GallePulse has not published any places.</EmptyState>;
  return (
    <section className="grid gap-4" aria-label="Places">
      <h2>Places to go</h2>
      {places.map((p) => (
        <PhotoCard
          key={p.id}
          photo={p.img}
          alt={photoLabel(p.img, p.name)}
          type={typeNames[p.type]}
          title={p.name}
          facts={[priceText(p), p.hours && "Hours " + p.hours].filter(Boolean)}
          note={p.area}
        />
      ))}
    </section>
  );
}
export default function Explore() {
  const phase = useData((s) => s.phase);
  const problem = useData((s) => s.problem);
  const data = usePublic();
  return (
    <>
      <Hero />
      <Connection />
      {data ? (
        <>
          <Sea data={data} />
          <Places data={data} />
        </>
      ) : phase === "failed" ? (
        <EmptyState
          title={problem === "offline" ? "No connection yet" : "GallePulse is not answering"}
          action={<TryAgain kind="main" className="wide" />}
        >
          {problem === "offline"
            ? "Connect to the internet once to load places and sea levels. SOS calls still work."
            : "Please try again in a moment. SOS calls still work."}
        </EmptyState>
      ) : (
        <>
          <Skeleton shape="row" count={3} label="Loading sea levels" />
          <Skeleton shape="card" count={2} label="Loading places" />
        </>
      )}
    </>
  );
}
