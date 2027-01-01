import { useState } from "react";
import { Button, LineRow, Message } from "../ui";
import { changeServer } from "../data/live";
import { cleanServer, defaultServer, serverBase, usesSocket } from "../data/server";
import { useData } from "../data/store";
import { galleTime } from "../data/view";

export default function Server() {
  const [address, setAddress] = useState(serverBase());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { problem, stateAt, state } = useData();
  async function use(next) {
    setError("");
    setBusy(true);
    try {
      const clean = next && cleanServer(next);
      await changeServer(clean);
      setAddress(serverBase());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Server</h1>
      <div>
        <LineRow title="Address" value={serverBase() || "This page"} />
        <LineRow title="Live updates" value={usesSocket() ? "WebSocket" : "SSE"} />
        <LineRow title="Last answer" value={stateAt ? `${galleTime(stateAt)}, revision ${state.revision}` : "None"} />
        <LineRow title="Problem" value={problem ?? "None"} />
      </div>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          use(address);
        }}
      >
        <label className="grid gap-1 font-semibold">
          New address
          <input className="field" inputMode="url" autoCapitalize="none" value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
        {error && <Message kind="error" title={error} />}
        <Button type="submit" busy={busy && "Connecting"}>Use this server</Button>
        <Button kind="quiet" onClick={() => use(null)}>Back to {defaultServer || "this page"}</Button>
      </form>
    </>
  );
}
