import { useEffect, useRef, useState } from "react";
import { privateRequest } from "./http";
import { newRequestId } from "./requestId";
import { refresh, useData } from "./store";

// Text that was not sent yet. It survives closing the sheet or leaving the page.
const drafts = new Map();

/* One form. `send(requestId, values)` must resolve only when the server confirmed.
   The same words keep the same requestId, so trying again never saves twice. */
export function useSend(name, start, send) {
  const [values, setValues] = useState(() => drafts.get(name)?.values ?? start);
  const [phase, setPhase] = useState("open"); // open, sending, failed, sent
  const [error, setError] = useState(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => (here.current = false);
  }, []);
  const change = (part) => {
    const next = { ...values, ...part };
    drafts.set(name, { values: next });
    setValues(next);
  };
  async function submit() {
    if (phase === "sending") return;
    const draft = drafts.get(name) ?? { values };
    draft.requestId ??= newRequestId();
    drafts.set(name, draft);
    setPhase("sending");
    try {
      await send(draft.requestId, draft.values);
      if (drafts.get(name) === draft) drafts.delete(name);
      if (here.current) setPhase("sent");
    } catch (e) {
      if (!here.current) return;
      setError(e);
      setPhase("failed");
    }
  }
  return { values, change, submit, phase, error };
}
export async function sendReview(placeId, requestId, { stars, comment }) {
  await privateRequest("reviews", { method: "POST", body: { requestId, placeId, stars, comment: comment.trim() } });
  refresh();
}
/* The enquiry desk is older than the other endpoints: it calls the id actionId. */
export async function sendEnquiry(subject, requestId, { name, email, message }) {
  const item = { name: name.trim(), email: email.trim(), subject, message: message.trim() };
  await privateRequest("enquiry", {
    method: "POST",
    body: { generation: useData.getState().state.generation, actionId: requestId, owner: "", item },
  });
  refresh();
}
