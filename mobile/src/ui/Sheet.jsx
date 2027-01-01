import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { sheetOpened } from "../shell/nav";

/* `children` may be a function: it gets `leave`, which closes the sheet with its movement. */
export default function Sheet({ title, close, children }) {
  const dialog = useRef(null);
  const name = useId();
  const [leaving, setLeaving] = useState(false);
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    dialog.current.showModal();
    // The phone's Back button closes the newest sheet first.
    return sheetOpened(() => setLeaving(true));
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => latest.current(), still ? 0 : 200);
    return () => clearTimeout(timer);
  }, [leaving]);
  return (
    <dialog
      ref={dialog}
      className="sheet"
      data-leaving={leaving || undefined}
      aria-labelledby={name}
      onCancel={(e) => {
        e.preventDefault();
        setLeaving(true);
      }}
      onClick={(e) => e.target === dialog.current && setLeaving(true)}
    >
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id={name}>{title}</h2>
          <button type="button" className="round" aria-label="Close" onClick={() => setLeaving(true)}>
            <X size={22} />
          </button>
        </div>
        {typeof children === "function" ? children(() => setLeaving(true)) : children}
      </div>
    </dialog>
  );
}
