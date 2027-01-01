import { useEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";
import { photoURL } from "../data/photos";
import { useData } from "../data/store";
import tones from "./tones.json";

// `id` is a listing photo number. Its own soft colour holds the space until the
// picture is decoded, so nothing jumps or flashes. `quiet` is for decoration: when
// it cannot load, the soft colour stays without a message.
export default function Photo({ id, src, alt = "", ratio = "4 / 3", eager = false, focus, quiet = false, className = "" }) {
  const address = src ?? photoURL(id);
  const opened = useData((s) => s.opened);
  return (
    <Frame key={address} {...{ id, opened, address, alt, ratio, eager, focus, quiet, className }} />
  );
}
function Frame({ id, opened, address, alt, ratio, eager, focus, quiet, className }) {
  const box = useRef(null);
  const [near, setNear] = useState(eager);
  const [state, setState] = useState("waiting");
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
          decoding="async"
          style={{ objectPosition: focus }}
          onLoad={(e) => {
            const done = () => setState("ready");
            e.currentTarget.decode().then(done, done);
          }}
          onError={() => setState("failed")}
        />
      )}
      {(state === "failed" || !address) && !quiet && (
        <span className="photo-missing">
          <ImageOff size={18} aria-hidden="true" />
          Photo not available
        </span>
      )}
    </div>
  );
}
