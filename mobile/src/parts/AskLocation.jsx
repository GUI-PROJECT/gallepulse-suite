import { useEffect, useRef } from "react";
import { LocateFixed } from "lucide-react";
import { Button, LineRow, Message, Sheet } from "../ui";
import { cancelLocate, locate, useLocation } from "../data/location";

const problems = {
  denied: ["Location is off for this app", "Everything else works without it. To turn it on later, open this app in your phone’s settings."],
  disabled: ["Your phone’s location is turned off", "Turn on Location in your phone’s settings, then try again."],
  declined: ["Location was not turned on", "Try again, and choose to turn it on when your phone asks."],
  offline: ["Location and network are both off", "Turn on Location, and Wi-Fi or mobile data, then try again."],
  failed: ["We could not find you", "Try near a window or outside, and check that Location Accuracy is on."],
  far: ["You are more than 30 km from Galle", "Distances will show when you are closer."],
};
const looking = (slow) => (slow ? "Still looking…" : "Finding you…");

/* The line on a page. The search goes on here after the sheet is closed. */
export function LocationRow({ icon = LocateFixed, title, note, onClick }) {
  const { status, slow, rough } = useLocation();
  const row =
    status === "asking" ? { title: looking(slow), note: "You can keep using the app", value: "Cancel", onClick: cancelLocate }
    : status === "failed" ? { title: problems.failed[0], note: problems.failed[1], value: "Try again", onClick: locate }
    : status === "on" && rough ? { title: "Approximate location", note: "Exact distances are hidden" }
    : { title, note: problems[status]?.[0] ?? note, onClick };
  return <div role="status"><LineRow icon={icon} {...row} /></div>;
}

/* One sentence first, then the phone's own question. */
export default function AskLocation({ title = "What is near you?", why, close }) {
  const { status, slow } = useLocation();
  const problem = problems[status];
  const leaveNow = useRef(null);
  useEffect(() => {
    if (status === "on") leaveNow.current();
  }, [status]);
  return (
    <Sheet title={title} close={close}>
      {(leave) => {
        leaveNow.current = leave;
        return (
          <>
            <p>{why} Your position stays on this phone and is never saved.</p>
            {status === "asking" ? (
              <>
                <Message title={looking(slow)}>You can close this and keep using the app.</Message>
                <Button className="wide" onClick={leave}>Keep browsing</Button>
                <Button kind="quiet" className="wide" onClick={cancelLocate}>Cancel</Button>
              </>
            ) : (
              <>
                {problem && <Message kind="warn" title={problem[0]}>{problem[1]}</Message>}
                <Button className="wide" icon={LocateFixed} onClick={locate}>{problem ? "Try again" : "Use my location"}</Button>
                <Button kind="quiet" className="wide" onClick={leave}>Not now</Button>
              </>
            )}
          </>
        );
      }}
    </Sheet>
  );
}
