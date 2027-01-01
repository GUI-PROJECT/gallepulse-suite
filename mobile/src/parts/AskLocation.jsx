import { LocateFixed } from "lucide-react";
import { Button, Message, Sheet } from "../ui";
import { locate, useLocation } from "../data/location";

const problems = {
  denied: ["Location is off", "Everything else works without it. To turn it on later, open this app in your phone’s settings."],
  failed: ["Your phone could not find its position", "Try again under the open sky."],
  far: ["You are more than 30 km from Galle", "Distances will show when you are closer."],
};
/* One sentence first, then the phone's own question. */
export default function AskLocation({ title = "What is near you?", why, close }) {
  const status = useLocation((s) => s.status);
  const problem = problems[status];
  return (
    <Sheet title={title} close={close}>
      {(leave) => (
        <>
          <p>{why} Your position stays on this phone and is never saved.</p>
          {problem && <Message kind="warn" title={problem[0]}>{problem[1]}</Message>}
          <Button
            className="wide"
            icon={LocateFixed}
            busy={status === "asking" && "Finding you"}
            onClick={() => locate().then(() => useLocation.getState().status === "on" && leave())}
          >
            {problem ? "Try again" : "Use my location"}
          </Button>
          <Button kind="quiet" className="wide" onClick={leave}>Not now</Button>
        </>
      )}
    </Sheet>
  );
}
