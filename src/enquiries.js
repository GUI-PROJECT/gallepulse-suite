import { connectedMode, demo, sendAction } from "./data";
// Shared visitor and tourism desk inbox. One record per key keeps independent submissions separate.
const prefix = "gallepulse.enquiry.";
export function createEnquiry(fields, owner) {
  const id = crypto.randomUUID();
  if (connectedMode)
    return sendAction("enquiry", { item: fields, owner, actionId: id }).then(
      () => id,
    );
  localStorage.setItem(
    prefix + id,
    JSON.stringify({
      ...fields,
      id,
      owner,
      createdAt: Date.now(),
      status: "pending",
    }),
  );
  window.dispatchEvent(new Event("inbox-change"));
  return id;
}
export function readInbox() {
  if (connectedMode) return demo.inbox || [];
  let keys;
  try {
    keys = Object.keys(localStorage);
  } catch {
    return [];
  }
  return keys
    .filter((k) => k.startsWith(prefix))
    .flatMap((k) => {
      try {
        const item = JSON.parse(localStorage.getItem(k));
        return item?.id ? [item] : [];
      } catch {
        return [];
      }
    })
    .concat(
      localStorage.getItem(prefix + "sample")
        ? []
        : [
            {
              id: "sample",
              name: "Maya Perera",
              email: "maya@example.com",
              subject: "Heritage walk",
              message: "Where does the heritage walk start?",
              status: "pending",
              createdAt: 0,
            },
          ],
    )
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export function replyToEnquiry(id, reply, data) {
  const record = (connectedMode ? data.inbox : readInbox()).find(
    (item) => item.id === id,
  );
  if (record?.status === "handled")
    throw Error("Another officer already handled this enquiry.");
  if (!record || !reply.trim())
    throw Error("Select a valid enquiry and enter a reply.");
  if (connectedMode) {
    record.reply = reply.trim();
    record.status = "handled";
    return;
  }
  localStorage.setItem(
    prefix + id,
    JSON.stringify({ ...record, reply: reply.trim(), status: "handled" }),
  );
  window.dispatchEvent(new Event("inbox-change"));
}
