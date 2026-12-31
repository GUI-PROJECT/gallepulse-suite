import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { waterSurface } from "./water";
import "./tide.css";
import Chart from "./Chart";

let visited = false;
const preference = matchMedia("(prefers-reduced-motion: reduce)");
export default function Tide({ scene }) {
  const [intro, setIntro] = useState(
    () =>
      !visited &&
      !preference.matches &&
      scrollY < 40 &&
      !document.querySelector(".signalSheet.crossing"),
  );
  const overlay = useRef(null);
  const ripple = useRef(null);
  useEffect(() => {
    visited = true;
    const scenery = document.querySelector(".hero .scenery");
    const stage = overlay.current;
    const canvas = document.createElement("canvas");
    canvas.className = "tideSurface";
    canvas.setAttribute("aria-hidden", "true");
    let water, frame, finishTimer, releaseTimer;
    let loading = Boolean(stage),
      leaving = false,
      ready = false,
      off = false;
    const start = performance.now();
    let last = -10,
      lastX,
      lastY;
    const time = () => performance.now() / 1000;
    function size() {
      if (!water) return;
      const box = loading ? stage : scenery;
      water.resize(Math.max(1, box.clientWidth), Math.max(1, box.clientHeight));
    }
    function begin() {
      if (loading || preference.matches || water) return;
      try {
        water = waterSurface(canvas);
      } catch {
        water = null;
      }
      if (!water) return;
      scenery.append(canvas);
      size();

      canvas.hidden = !loading;
    }
    function finish() {
      if (!loading) return;
      clearTimeout(finishTimer);
      clearTimeout(releaseTimer);
      loading = false;
      document.documentElement.classList.remove("arriving");
      if (water) {
        scenery.append(canvas);
        canvas.hidden = true;
        size();
      }
      setIntro(false);
      begin();
    }
    function leave() {
      if (!loading || leaving) return;
      leaving = true;

      stage.classList.add("depart");
      stage.dispatchEvent(
        new CustomEvent("dock", {
          detail: { photo: scenery.querySelector(".approachStill"), finish },
        }),
      );
      releaseTimer = setTimeout(finish, 1750);
    }
    function paint(now) {
      frame = 0;
      if (off || !water || document.hidden || preference.matches) return;
      const t = now / 1000;
      if (!loading && t - last > 1.55) {
        canvas.hidden = true;
        return;
      }
      canvas.hidden = false;
      water.draw(
        t,
        0,
        scrollY < 2 && ready
          ? scenery.querySelector(".current video.decoded")
          : null,
      );
      frame = requestAnimationFrame(paint);
    }
    function wake() {
      if (!frame && water && !preference.matches)
        frame = requestAnimationFrame(paint);
    }
    function pointer(event) {
      if (preference.matches || !water) return;
      const area = (loading ? stage : scenery).getBoundingClientRect();
      const x = event.clientX - area.left,
        y = event.clientY - area.top;
      const t = time(),
        press = event.type === "pointerdown";
      if (y < 0 || y > area.height || x < 0 || x > area.width) return;
      if (!press && (t - last < 0.046 || Math.hypot(x - lastX, y - lastY) < 9))
        return;
      water.drop(x / area.width, y / area.height, t, press ? 0.023 : 0.006);
      lastX = x;
      lastY = y;
      last = t;
      wake();
    }
    function change() {
      if (preference.matches) {
        finish();
        canvas.hidden = true;
      } else {
        begin();
        wake();
      }
    }
    function skip(event) {
      if (loading && ["Escape", "Tab", "Enter", " "].includes(event.key))
        finish();
    }
    function scroll() {
      if (loading && scrollY > 5) finish();
    }
    if (loading) {
      document.documentElement.classList.add("arriving");
      const img = scenery.querySelector(".current img");
      Promise.allSettled([document.fonts.ready, img.decode()]).then(() => {
        if (!off && loading && !leaving) {
          clearTimeout(finishTimer);
          finishTimer = setTimeout(
            leave,
            Math.max(0, 2100 - (performance.now() - start)),
          );
        }
      });
      finishTimer = setTimeout(leave, 2600);
    }
    begin();
    wake();
    const visibility = () => {
      if (!document.hidden) wake();
    };
    const listeners = {
      resize: size,
      pointerdown: pointer,
      pointermove: pointer,
      keydown: skip,
      scroll,
    };
    for (const [name, fn] of Object.entries(listeners))
      window.addEventListener(name, fn, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    preference.addEventListener("change", change);
    const skipButton = stage?.querySelector("button");
    skipButton?.addEventListener("click", finish);
    ripple.current = () => {
      if (!loading && water && !preference.matches) {
        last = time();
        water.drop(0.68, 0.52, last, 0.017);
        wake();
      }
    };
    const settle = (event) => {
      if (event.target.matches(".current,.current video")) ready = true;
    };
    scenery.addEventListener("transitionend", settle);
    const switchFilm = (e) => {
      if (e.target.matches(".reel.current")) scenery.classList.add("switched");
      ready = false;
    };
    scenery.addEventListener("transitionstart", switchFilm);
    return () => {
      off = true;
      clearTimeout(finishTimer);
      clearTimeout(releaseTimer);
      document.documentElement.classList.remove("arriving");
      cancelAnimationFrame(frame);
      skipButton?.removeEventListener("click", finish);
      for (const [name, fn] of Object.entries(listeners))
        window.removeEventListener(name, fn);
      document.removeEventListener("visibilitychange", visibility);
      preference.removeEventListener("change", change);
      scenery.removeEventListener("transitionend", settle);
      scenery.removeEventListener("transitionstart", switchFilm);
      canvas.remove();
      ripple.current = null;
      water?.dispose();
    };
  }, []);
  useEffect(() => {
    ripple.current?.();
  }, [scene]);
  return intro
    ? createPortal(
        <div className="tideIntro" ref={overlay}>
          <Chart />
          <span role="status" className="sr-only">
            Loading GallePulse
          </span>
          <button type="button">
            Skip intro <span aria-hidden="true">↗</span>
          </button>
        </div>,
        document.body,
      )
    : null;
}
