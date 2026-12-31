import { useLayoutEffect, useRef } from "react";
import "./approach.css";

const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));

// A clip is optional. Keep the illustrated approach available offline, even on
// browsers which cannot decode the supplied video. Seeking never calls play().
export function Scrub({ src }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const video = ref.current;
    const rail = video.closest(".approach");
    let requested = 0;
    const apply = () => {
      if (video.seeking || !Number.isFinite(video.duration) || !video.duration)
        return;
      const target = requested * Math.max(0, video.duration - 0.04);
      if (Math.abs(video.currentTime - target) > 0.016)
        video.currentTime = target;
    };
    const update = () => {
      requested = Number(rail.style.getPropertyValue("--progress")) || 0;
      apply();
    };
    const ready = () => {
      video.classList.add("decoded");
      update();
    };
    rail.addEventListener("approach", update);
    video.addEventListener("loadeddata", ready);
    video.addEventListener("seeked", apply);
    video.src = src;
    return () => {
      rail.removeEventListener("approach", update);
      video.removeEventListener("loadeddata", ready);
      video.removeEventListener("seeked", apply);
      video.removeAttribute("src");
      video.load();
    };
  }, [src]);
  return (
    <video
      ref={ref}
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      aria-hidden="true"
      onError={(e) => e.currentTarget.classList.remove("decoded")}
    />
  );
}

export function useApproach(hero) {
  useLayoutEffect(() => {
    const host = hero.current,
      rail = host.parentElement,
      photo = host.querySelector(".approachStill");
    const motion = matchMedia("(prefers-reduced-motion:reduce)");
    const deck = rail.parentElement.querySelector(".stairRail");
    let raf,
      progress = -1,
      travel,
      width,
      height,
      w,
      h,
      baseX,
      baseY;
    let last = 0;
    function paint(now = performance.now()) {
      raf = 0;
      const next = travel
        ? clamp(-rail.getBoundingClientRect().top / travel)
        : 0;
      if (progress === next) return;
      const elapsed = now - last > 110 ? 16 : Math.max(1, now - last);
      last = now;
      if (
        progress >= 0 &&
        next > 0 &&
        (next < 1 || progress > 0.77) &&
        Math.abs(next - progress) > 0.0004
      ) {
        progress +=
          (next - progress) *
          (1 - Math.exp(-elapsed / (progress > 0.72 ? 86 : 65)));
        raf = requestAnimationFrame(paint);
      } else progress = next;
      rail.toggleAttribute("data-immersed", progress >= 0.33);
      const u = ease(progress) * ease((progress - 0.1) / 0.2);
      const arc = Math.sin(u * Math.PI);
      // The lantern is at (322,170) in the 480 x 720 loader study.
      // Follow a curved optical push, preserving the original photograph.
      const scale = Math.exp(1.65 * u);
      const x =
        baseX +
        (0.5 * width - baseX) * u +
        width * 0.055 * arc * Math.cos(u * 4.3);
      const y =
        baseY +
        (0.46 * height - baseY) * u +
        0.065 * height * arc * Math.sin(u * 4.3);
      photo.style.transform =
        "translate3d(" +
        (x - (w * 322) / 480) +
        "px," +
        (y - (h * 170) / 720) +
        "px,0) rotate(" +
        -3.2 * arc * Math.cos(3 * u) +
        "deg) scale(" +
        scale +
        ")";
      const flying = host.querySelector(".flight.ready");
      // Keep the flight speed while reserving the last third of the
      // rail for the lantern, the passage and the spiral landing.
      // Blend the two camera speeds across the lantern approach.
      const speed = 0.82 / 0.61,
        slow = 0.18 / 0.39;
      const ramp = clamp((progress - 0.54) / 0.14);
      const flight =
        speed * progress +
        (slow - speed) * (0.07 * ramp * ramp + Math.max(0, progress - 0.68));
      const passage = ease((progress - 0.735) / 0.265);
      const hall =
        ease((progress - 0.596) / 0.114) * (1 - ease((progress - 0.91) / 0.09));
      rail.style.setProperty("--gate", hall);
      rail.style.setProperty("--advance", passage);
      if (deck && (hall || deck.style.getPropertyValue("--lift"))) {
        // The rail itself stays in normal flow so its sticky scroll distance
        // never changes. Centre the landing behind the aperture as it opens.
        if (hall) {
          const y = deck.getBoundingClientRect().top;
          const lift =
            parseFloat(deck.style.getPropertyValue("--top") || "0") - y;
          const align =
            ease((progress - 0.596) / 0.059) *
            (1 - ease((progress - 0.88) / 0.12));
          deck.style.setProperty(
            "--lift",
            lift * ease((progress - 0.596) / 0.059) + "px",
          );
          deck.style.setProperty("--arrive", ease((progress - 0.668) / 0.152));
          deck.style.setProperty("--distant", align * (1 - passage));
        } else {
          deck.style.removeProperty("--lift");
          deck.style.removeProperty("--arrive");
          deck.style.removeProperty("--distant");
        }
      }
      const reveal = ease((progress - 0.663) / 0.126);
      const portalX =
        flying || host.querySelector(".decoded")
          ? width / 2
          : x + ((w * scale * 13) / 480) * (1 - reveal);
      const radius =
        reveal * (flying ? 1 : reveal) * Math.hypot(width, height) * 0.89;
      host.style.maskImage =
        reveal > 0
          ? "radial-gradient(circle at " +
            portalX +
            "px " +
            (flying ? height / 2 : y) +
            "px,transparent " +
            radius +
            "px,black " +
            (radius + Math.min(flying ? 110 : 36, radius * 0.55)) +
            "px)"
          : "none";
      rail.toggleAttribute("data-entered", progress >= 1);
      rail.toggleAttribute("data-landing", progress >= 0.735);
      rail.style.setProperty("--flight", flight);
      rail.style.setProperty("--flightMix", ease((flight - 0.012) / 0.084));
      rail.style.setProperty("--progress", progress);
      rail.style.setProperty("--drift", u);
      rail.style.setProperty("--fade", ease((progress - 0.045) / 0.28));
      rail.style.setProperty("--glow", ease((progress - 0.663) / 0.126));
      rail.dispatchEvent(new Event("approach"));
    }
    function measure() {
      width = host.clientWidth;
      height = host.clientHeight;
      const portrait = width / height < 0.96;
      w = portrait
        ? Math.max(width * 1.26, height * 0.69)
        : Math.max(0.75 * width, 0.98 * height);
      h = w * 1.5;
      baseX = portrait ? width * 0.62 : width * 0.77;
      baseY = height * (portrait ? 0.235 : 0.321);
      photo.style.width = w + "px";
      photo.style.height = h + "px";
      travel =
        motion.matches || height > innerHeight + 8
          ? 0
          : Math.round(height * (portrait ? 3.24 : 3.95));
      rail.style.setProperty("--run", travel + "px");
      rail.style.marginBottom = travel
        ? -height + document.querySelector("header").offsetHeight + "px"
        : "0px";
      cancelAnimationFrame(raf);
      progress = -1;
      paint();
    }
    const scroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.addEventListener("scroll", scroll, { passive: true });
    motion.addEventListener("change", measure);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", scroll);
      motion.removeEventListener("change", measure);
    };
  }, [hero]);
}
