import { useLayoutEffect, useRef } from "react";
import "./officeMotion.css";

export function useOfficeMotion(page, id) {
  const root = useRef(null);
  const previous = useRef(null);
  useLayoutEffect(() => {
    const el = root.current;
    const active = el.querySelector(".sideScroll [aria-current]");
    const from = previous.current;
    previous.current = active;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !el.animate)
      return;
    const effects = [];
    const ease = "cubic-bezier(.2,.78,.2,1)";
    if (active && from?.isConnected && active !== from && active.offsetWidth) {
      const distance =
        from.getBoundingClientRect().top - active.getBoundingClientRect().top;
      effects.push(
        active
          .querySelector(".officeRail")
          .animate(
            [{ translate: "0 " + distance + "px" }, { translate: "0 0" }],
            { duration: 220, easing: ease },
          ),
      );
    }
    if (!from?.isConnected && active) {
      const sidebar = el.querySelector("aside");
      if (sidebar?.offsetWidth)
        effects.push(
          sidebar.animate(
            [
              {
                opacity: 0.4,
                transform:
                  "perspective(1200px) translateX(-24px) rotateY(7deg)",
              },
              { opacity: 1, transform: "none" },
            ],
            { duration: 330, easing: ease },
          ),
        );
    }
    const targets = el.querySelectorAll(
      ".officeTitle, .stats button, .overview .box, .postcard, .categoryCounts, .desk > .box, .desk > .columns:not(.box) .box:not(.pass), .desk > .tri .box, .staffLogin > section > *",
    );
    targets.forEach((node, i) => {
      if (i > 7 || node.getBoundingClientRect().top > innerHeight) return;
      effects.push(
        node.animate(
          [
            {
              opacity: 0.12,
              transform:
                "perspective(1100px) translate3d(0,15px,-24px) rotateX(-3deg)",
            },
            {
              opacity: 1,
              transform: "perspective(1100px) translate3d(0,0,0) rotateX(0)",
            },
          ],
          {
            duration: page === "home" ? 340 : 240,
            delay: Math.min(i * 24, 95),
            fill: "backwards",
            easing: ease,
          },
        ),
      );
    });
    return () => effects.forEach((a) => a.cancel());
  }, [page, id]);

  useLayoutEffect(() => {
    const el = root.current;
    const fine = matchMedia(
      "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
    );
    let current, frame, x, y;
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      current?.style.removeProperty("--dx");
      current?.style.removeProperty("--dy");
      current = null;
    }
    function paint() {
      frame = 0;
      const rect = current.getBoundingClientRect();
      const axis = (value, size) =>
        Math.max(-1, Math.min(1, (2 * value) / size - 1)).toFixed(3);
      current.style.setProperty("--dx", axis(x - rect.left, rect.width));
      current.style.setProperty("--dy", axis(y - rect.top, rect.height));
    }
    function move(e) {
      if (!fine.matches || e.pointerType === "touch") return;
      const next = e.target.closest(
        ".stats button,.postcard,.staffLogin > div",
      );
      if (next !== current) clear();
      if (!next) return;
      current = next;
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", clear);
    fine.addEventListener("change", clear);
    window.addEventListener("scroll", clear);
    return () => {
      clear();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", clear);
      fine.removeEventListener("change", clear);
      window.removeEventListener("scroll", clear);
    };
  }, [id, page]);
  return root;
}

export function HarbourClock({ time }) {
  const [h, m] = time.split(":").map(Number);
  return (
    <svg
      className="harbourClock"
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
    >
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + i * 6 + ")"}
          opacity={i % 5 ? 0.45 : 1}
          strokeWidth={i % 5 ? 1 : 2}
          d={i % 5 ? "M0 -43v2" : "M0 -43v6"}
        />
      ))}
      <path
        d="M0 4V-22"
        strokeWidth="4"
        transform={"rotate(" + (h * 30 + m / 2) + ")"}
      />
      <path
        d="M0 6V-32"
        strokeWidth="2.5"
        stroke="#ffdc9c"
        transform={"rotate(" + m * 6 + ")"}
      />
      <circle r="3" fill="#ffdc9c" />
    </svg>
  );
}

export function Swell() {
  return (
    <svg
      className="officeSwell"
      aria-hidden="true"
      viewBox="0 0 180 70"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 10 }, (_, i) => (
        <path
          key={i}
          d={`M0 72 Q40 ${66 - i * 4} 83 ${52 + i * 2} T190 ${3 + i * 5}`}
        />
      ))}
    </svg>
  );
}
