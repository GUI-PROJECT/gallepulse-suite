import { useLayoutEffect, useRef, useState } from "react";

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// One scroll interval per photograph. The short rests at both ends leave
// time to read a title without needing to stop at an exact pixel.
export default function useCompass(items, events) {
  const count = items.length;
  // Published items can be replaced or reordered without changing the count.
  const order = JSON.stringify(items.map((p) => p.id));
  const stage = useRef(null);
  const jump = useRef(null);
  const [selected, select] = useState(0);
  useLayoutEffect(() => {
    const card = stage.current;
    if (!card) return;
    const rail = card.parentElement;
    const header = document.querySelector("header");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const planes = Array.from(
      card.querySelectorAll(".compassView"),
      (node) => ({
        node,
        images: [...node.querySelectorAll("img")],
      }),
    );
    let frame = 0,
      top = 0,
      stride = 0,
      at = 0,
      goal = 0,
      last = 0,
      active = -1;
    const angles = [-5, 120, -158];
    const zoom = [0.18, 0.52, 0.16];
    function paint(value) {
      const base = Math.max(0, Math.floor(value));
      const t = ease((value - base - 0.075) / 0.85);
      const next = Math.min(count - 1, base + 1);
      const visible = t < 0.5 ? base : next;
      if (active !== visible) {
        active = visible;
        select(visible);
      }
      // The incoming disc leads the middle ring and the landscape follows.
      // Each exposure turns through the hand-off, reversing on upward scroll.
      const mix = [
        ease((t - 0.335) / 0.43),
        ease((t - 0.285) / 0.43),
        ease((t - 0.235) / 0.43),
      ];
      const arrival = Math.max(0, -value);
      planes.forEach(({ node, images }, i) => {
        if (i !== base && i !== next) {
          node.style.visibility = "hidden";
          return;
        }
        const incoming = i !== base;
        node.style.visibility = incoming && t === 0 ? "hidden" : "visible";
        node.style.zIndex = incoming ? "2" : "1";
        if (incoming && t === 0) return;
        const offset = t - (incoming ? 1 : 0) - arrival;

        if (events) {
          // Glide through the foreground. The next landscape comes into
          // focus through an expanding, off-centre elliptical aperture.
          const drift = Math.sin(Math.PI * t);
          node.style.opacity = incoming ? ease(t / 0.54) : 1;
          const edge = 146 * t;
          node.style.maskImage =
            incoming && t < 0.99
              ? "radial-gradient(ellipse farthest-corner at 60% 46%,black " +
                (edge - 42) +
                "%,transparent " +
                edge +
                "%)"
              : "none";
          images[0].style.transform =
            "translate3d(" +
            -offset * 3 +
            "%," +
            offset * 2 +
            "%,0) scale(" +
            (1 + Math.abs(offset) * (incoming ? 0.24 : 0.51)) +
            ")";
          node.style.setProperty("--shade", (incoming ? 0.17 : 0.36) * drift);
          return;
        }
        images.forEach((img, k) => {
          const angle = angles[k] * offset;
          const scale =
            1 + zoom[k] * Math.abs(Math.sin((offset * Math.PI) / 1.82));
          img.style.transform = "rotate(" + angle + "deg) scale(" + scale + ")";
          img.style.opacity = incoming ? mix[k] : 1;
        });
      });
      card.style.setProperty(
        "--fraction",
        count > 1 ? (base + t) / (count - 1) : 1,
      );
    }
    function tick(now) {
      frame = 0;
      const dt = Math.min(48, Math.max(1, now - last));
      last = now;
      at += (goal - at) * (1 - Math.exp(-dt / 94));
      if (Math.abs(goal - at) < 0.001) at = goal;
      paint(at);
      if (at !== goal) frame = requestAnimationFrame(tick);
    }
    function read(immediate = false) {
      if (!stride) return;
      const y = top - rail.getBoundingClientRect().top;
      const position =
        y < 0
          ? -0.46 * ease(-y / card.offsetHeight)
          : Math.min(count - 1, y / stride);
      if (position === goal && !immediate) return;
      goal = position;
      if (
        immediate ||
        (Math.abs(goal - at) > 1.35 &&
          (y < -card.offsetHeight ||
            y > stride * (count - 1) + card.offsetHeight))
      ) {
        cancelAnimationFrame(frame);
        frame = 0;
        paint((at = goal));
      } else if (!frame) {
        last = performance.now() - 12;
        frame = requestAnimationFrame(tick);
      }
    }
    function measure() {
      const room = innerHeight - header.offsetHeight - card.offsetHeight;
      top = Math.round(header.offsetHeight + Math.max(0, room / 2));
      stride =
        reduced.matches || room < 0 || count < 2
          ? 0
          : Math.round(
              Math.min(innerHeight, 900) * (innerWidth < 761 ? 0.59 : 0.79),
            );
      rail.style.setProperty("--rest", top + "px");
      rail.style.setProperty("--step", stride + "px");
      rail.style.setProperty("--travel", (count - 1) * stride + "px");
      rail.classList.toggle("pinned", !!stride);
      if (stride) read(true);
      else {
        cancelAnimationFrame(frame);
        frame = 0;
        paint((at = goal = Math.max(0, Math.min(active, count - 1))));
      }
    }
    jump.current = (n) => {
      if (!stride) {
        paint((at = goal = n));
        return;
      }
      const target =
        scrollY + rail.getBoundingClientRect().top - top + n * stride;
      window.scrollTo({ top: target, behavior: "smooth" });
    };
    const scroll = () => read();
    const size = new ResizeObserver(measure);
    size.observe(card);
    size.observe(header);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", measure);
    reduced.addEventListener("change", measure);
    measure();
    return () => {
      size.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", measure);
      reduced.removeEventListener("change", measure);
    };
  }, [count, order, events]);
  return { stage, index: Math.min(selected, count - 1), jump };
}
