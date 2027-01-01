import { Compass } from "lucide-react";
import { Button, EmptyState } from "../ui";
import { selectTab } from "../shell/nav";

export const explore = (
  <Button className="wide" icon={Compass} onClick={() => selectTab("explore")}>Go to Explore</Button>
);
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
