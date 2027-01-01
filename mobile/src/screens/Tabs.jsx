import { Compass } from "lucide-react";
import { Button, EmptyState, Message, Photo } from "../ui";
import { selectTab } from "../shell/nav";

const explore = (
  <Button className="wide" icon={Compass} onClick={() => selectTab("explore")}>Go to Explore</Button>
);
export function Explore() {
  return (
    <>
      <section className="hero">
        <Photo id={32} alt="Galle Lighthouse above the fort walls" ratio="auto" focus="86% 50%" eager />
        <div className="hero-words">
          <p className="eyebrow">Southern Sri Lanka</p>
          <h1>Discover <em>Galle</em></h1>
          <p>Galle Lighthouse, on the fort walls.</p>
        </div>
      </section>
      <Message title="No live information yet">
        This version does not show places or sea levels. Ask a lifeguard before you swim.
      </Message>
    </>
  );
}
export function MapTab() {
  return (
    <>
      <h1>Around <em>Galle</em></h1>
      <EmptyState photo={36} alt="Galle Fort from the air" title="The map is not ready yet" action={explore}>
        Beaches, food and Fort landmarks will have pins here.
      </EmptyState>
    </>
  );
}
export function Events() {
  return (
    <>
      <h1>What’s <em>on</em></h1>
      <EmptyState photo={89} alt="Cricket at Galle Fort" title="Events are not ready yet" action={explore}>
        Walks, matches and shows will be listed here with their times.
      </EmptyState>
    </>
  );
}
export function Trip() {
  return (
    <>
      <h1>My <em>trip</em></h1>
      <EmptyState photo={42} alt="Clock tower on the Galle ramparts" title="No tickets here yet" action={explore}>
        Booking is not ready in this version. Your tickets will be kept here.
      </EmptyState>
    </>
  );
}
