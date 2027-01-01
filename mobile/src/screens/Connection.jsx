import { useState } from "react";
import { RotateCw } from "lucide-react";
import { Button, Message } from "../ui";
import { refresh, useData } from "../data/store";
import { galleTime } from "../data/view";

export function TryAgain({ kind = "quiet", className }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      kind={kind}
      className={className}
      icon={RotateCw}
      busy={busy && "Trying"}
      onClick={() => {
        setBusy(true);
        refresh().finally(() => setBusy(false));
      }}
    >
      Try again
    </Button>
  );
}
/* One honest line about how fresh the screen is. Nothing when all is well. */
export default function Connection() {
  const { problem, stateAt, placesAt, state } = useData();
  if (!state) return null;
  if (problem)
    return (
      <Message
        kind="offline"
        title={`${problem === "offline" ? "Offline" : "GallePulse is not answering"}. Updated ${galleTime(stateAt)}`}
      >
        You see the last saved information. Sea levels may have changed.
      </Message>
    );
  if (placesAt < stateAt)
    return <Message kind="warn" title={`Places not updated since ${galleTime(placesAt)}`}>The server sent an empty list.</Message>;
  return null;
}
