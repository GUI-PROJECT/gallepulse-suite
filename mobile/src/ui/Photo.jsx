import { useEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";
import tones from "./tones.json";

// `id` is a listing photo number. Its own soft colour holds the space until the
// picture is decoded, so nothing jumps or flashes.
export default function Photo({ id, src, alt = "", ratio = "4 / 3", eager = false, focus, className = "" }) {
  const address = src ?? `/images/${id}.jpg`;
  return (
    <Frame key={address} {...{ id, address, alt, ratio, eager, focus, className }} />
  );
}
function Frame({ id, address, alt, ratio, eager, focus, className }) {
  const box = useRef(null);
  const [near, setNear] = useState(eager);
  const [state, setState] = useState("waiting");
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
      {near && state !== "failed" && (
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
      {state === "failed" && (
        <span className="photo-missing">
          <ImageOff size={18} aria-hidden="true" />
          Photo not available
        </span>
      )}
    </div>
  );
}
