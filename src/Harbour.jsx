import { useEffect, useState, useRef } from "react";
import { Rotate3d, Pause, Play } from "lucide-react";
import { HarbourClock } from "./OfficeMotion";
import { assets } from "./geo";
import "./harbour.css";

function useScene(values) {
  const ref = useRef(null),
    controller = useRef(null);
  const [ready, set] = useState(false),
    [hover, inspect] = useState(-1);
  const key = JSON.stringify(values || null);
  useEffect(() => {
    let cancelled = false;
    const canvas = ref.current;
    set(false);
    inspect(-1);
    import("./harbour3d")
      .then(({ mount }) => {
        if (cancelled) return;
        const scene = mount(canvas, JSON.parse(key), inspect);
        if (scene) {
          controller.current = scene;
          set(true);
        }
      })
      .catch(() => {
        if (!cancelled) set(false);
      });
    return () => {
      cancelled = true;
      controller.current?.dispose();
      controller.current = null;
    };
  }, [key]);
  return { ref, controller, ready, hover };
}
export function Harbour({ time }) {
  const { ref, controller, ready } = useScene();
  const [paused, pause] = useState(false);
  return (
    <section
      className={"postcard harbour" + (ready ? " hasScene" : "")}
      style={{ "--scene": "url(" + assets + "sunset.jpg)" }}
      aria-label="Galle Fort demo clock"
    >
      <canvas ref={ref} aria-hidden="true" />
      <div className="harbourInfo">
        <HarbourClock time={time} />
        <span className="eyeline">Galle Fort · Demo</span>
        <h3>
          {time} <i>LK</i>
        </h3>
        {ready && (
          <div className="harbourControls">
            <button
              title="Rotate lighthouse or drag across the scene"
              aria-label="Rotate lighthouse"
              onClick={() => controller.current?.rotate(Math.PI * 0.5)}
            >
              <Rotate3d size={19} />
            </button>
            <button
              aria-label={
                paused ? "Resume harbour motion" : "Pause harbour motion"
              }
              onClick={() => {
                controller.current?.pause(!paused);
                pause(!paused);
              }}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
export function ReportRing({ series, actual }) {
  const { ref, controller, ready, hover } = useScene(series.map((v) => v[1]));
  return (
    <>
      <div className="ringPlot" hidden={!ready}>
        <canvas ref={ref} aria-hidden="true" />
        <span aria-hidden>
          {hover < 0 ? (actual ? "Actions" : "Visitors") : series[hover]?.[0]}
          <b>
            {hover < 0
              ? series.reduce((n, p) => n + p[1], 0)
              : series[hover]?.[1]}
            {actual ? "" : "%"}
          </b>
        </span>
      </div>
      {series.map(([name, n], i) => (
        <div
          key={name}
          className={"reportKey" + (hover === i ? " selected" : "")}
          onPointerEnter={() => controller.current?.select(i)}
          onPointerLeave={() => controller.current?.select(-1)}
        >
          <div className="between">
            {name}
            <b>
              {n}
              {actual ? "" : "%"}
            </b>
          </div>
          <div>
            <i
              style={{
                width:
                  (n /
                    Math.max(1, ...series.map((v) => v[1]), actual ? 0 : 100)) *
                    100 +
                  "%",
              }}
            />
          </div>
        </div>
      ))}
    </>
  );
}
