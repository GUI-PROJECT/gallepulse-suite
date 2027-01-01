import { useEffect, useRef, useState } from "react";
import { photoURL } from "../data/photos";
import { creditOf } from "../data/gallery";
import { useData } from "../data/store";
import { NoPhoto } from "./kinds";
import tones from "./tones.json";

// Photos drawn before are shown at once, so going back never flashes.
const drawn = new Set();

// `id` is a listing photo number. Its own soft colour holds the space until the
// picture is decoded, so nothing jumps or flashes. `quiet` is for decoration: when
// it cannot load, the soft colour stays. Otherwise a panel with the `kind` icon stands in.
export default function Photo({ id, src, alt = "", ratio = "4 / 3", eager = false, focus, quiet = false, kind, className = "" }) {
  const address = src ?? photoURL(id);
  const opened = useData((s) => s.opened);
  return (
    <Frame key={address} {...{ id, opened, address, alt, ratio, eager, focus, quiet, kind, className }} />
  );
}
function Frame({ id, opened, address, alt, ratio, eager, focus, quiet, kind, className }) {
  const box = useRef(null);
  const [near, setNear] = useState(eager || drawn.has(address));
  const [state, setState] = useState(drawn.has(address) ? "ready" : "waiting");
  const offline = useData((s) => !!s.problem);
  useEffect(() => {
    // Try a missing photo again once the server answers again.
    if (!offline) setState((s) => (s === "failed" ? "waiting" : s));
  }, [offline]);
  useEffect(() => {
    if (near) return;
    const watch = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setNear(true),
      { rootMargin: "300px" },
    );
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [near]);
  return (
    <div
      ref={box}
      className={"photo " + className}
      data-state={state}
      style={{ aspectRatio: ratio, "--tone": tones[id] }}
    >
      {near && opened && address && state !== "failed" && (
        <img
          src={address}
          alt={alt}
          decoding={drawn.has(address) ? "sync" : "async"}
          style={{ objectPosition: focus ?? creditOf(id)?.focus }}
          onLoad={(e) => {
            const done = () => {
              drawn.add(address);
              setState("ready");
            };
            e.currentTarget.decode().then(done, done);
          }}
          onError={() => setState("failed")}
        />
      )}
      {(state === "failed" || !address) && !quiet && (
        <NoPhoto kind={kind} />
      )}
    </div>
  );
}
