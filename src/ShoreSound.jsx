import { useEffect, useRef } from "react";
// Independent stereo surf. A slow swell and a shorter foamy wash share
// the same envelope so looping the ambience never makes an audible cut.
function makeSurf(ctx) {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, rate * 16, rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let low = 0,
      wash = 0,
      rumble = 0;
    for (let i = 0; i < samples.length; i++) {
      const phase = (Math.PI * 2 * i) / samples.length;
      const swell =
        0.5 -
        0.5 * Math.cos(2 * phase + 0.48 * Math.sin(phase) + 0.1 * channel);
      const random = Math.random() * 2 - 1;
      wash += 0.32 * (random - wash);
      low += 0.025 * (random - low);
      rumble += 0.006 * (low - rumble);
      samples[i] =
        Math.min(1, i / 350, (samples.length - i) / 350) *
        ((low - rumble) * (0.52 + swell) +
          wash * (0.026 + 0.17 * swell * swell));
    }
  }
  const src = ctx.createBufferSource();
  src.loop = true;
  src.buffer = buffer;
  src.connect(gain);
  src.start();
  return gain.gain;
}

export default function ShoreSound() {
  const ref = useRef(null);

  useEffect(() => {
    const shore = ref.current.closest(".shoreline"),
      run = shore.parentElement;
    let ctx,
      volume,
      raf,
      timer,
      visible = 0;
    let target = 0;
    const quiet = () => document.hidden || visible <= 0;
    function sync() {
      if (!ctx) return;
      const level = quiet() ? 0 : 0.19 * visible;

      if (level === target) return;
      target = level;
      clearTimeout(timer);
      if (ctx.state === "running") {
        volume.setTargetAtTime(
          level,
          ctx.currentTime,
          level === 0 ? 0.21 : 0.52,
        );
        if (!level)
          timer = setTimeout(() => {
            if (quiet() && ctx.state === "running")
              ctx.suspend().catch(() => {});
          }, 1450);
      }
    }
    function start() {
      if (quiet() || !window.AudioContext) return;
      if (!ctx) {
        try {
          ctx = new AudioContext();
          volume = makeSurf(ctx);
          ctx.onstatechange = () => {
            target = -1;
            sync();
          };
        } catch {
          return;
        }
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      sync();
    }
    function measure() {
      raf = 0;
      const rect = run.getBoundingClientRect();
      const span = Math.min(rect.height, innerHeight * 0.78);
      const clamp = (x) => Math.min(1, Math.max(0, x));
      const ease = (x) => x * x * (3 - 2 * x);
      const incoming = clamp((innerHeight - rect.top) / innerHeight);
      const approach = clamp((innerHeight - rect.top) / span);
      shore.toggleAttribute("data-landed", approach > 0.38);
      const tide = ease(incoming * 0.34 + approach * 0.66);
      const previous = visible;
      visible = ease(incoming) * (0.38 + 0.62 * approach);
      shore.style.setProperty("--tide", tide);
      shore.style.setProperty("--landing", approach);
      if (!previous && visible) start();
      else if (previous !== visible) sync();
    }
    function focus(event) {
      if (!event.target.matches(":focus-visible")) return;
      event.target.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
    const scroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const visibility = () => {
      if (document.hidden) sync();
      else start();
    };
    function unlock() {
      if (ctx?.state === "suspended") start();
    }
    const size = new ResizeObserver(scroll);
    size.observe(document.body);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("click", unlock);
    document.addEventListener("keydown", unlock);
    shore.addEventListener("focusin", focus);
    document.addEventListener("touchend", unlock, { passive: true });
    measure();
    return () => {
      size.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("click", unlock);
      document.removeEventListener("keydown", unlock);
      shore.removeEventListener("focusin", focus);
      document.removeEventListener("touchend", unlock);
      if (ctx) {
        ctx.onstatechange = null;
        ctx.close().catch(() => {});
      }
    };
  }, []);
  return <span hidden ref={ref} />;
}
