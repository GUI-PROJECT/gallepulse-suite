import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import { groupPins } from "../data/spots";
import { useMap } from "../data/map";
import { useTheme } from "../theme";
import { colours, paint } from "./paint";

const start = { center: [6.0272, 80.2171], zoom: 15.7 }; // the whole Fort
const closest = 19;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Leaflet moves the view, our canvas draws it, and the pins are ordinary buttons.
   `free` is the part of the view that no card or chip covers. */
export default function GalleMap({ ref, ground, places, picked, here, renderPin, onEmpty, free }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const live = useRef(null);
  const [map, setMap] = useState(null);
  const [, moved] = useState("");
  const empty = useRef(onEmpty);
  const theme = useTheme((s) => s.theme);
  useEffect(() => {
    empty.current = onEmpty;
  });
  useLayoutEffect(() => {
    const map = L.map(box.current, {
      attributionControl: false, zoomControl: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false,
      zoomSnap: 0, zoomDelta: 1, maxZoom: closest, maxBounds: ground.box, maxBoundsViscosity: 1, bounceAtZoomLimits: false,
    });
    let colour = colours();
    const draw = () => {
      const { min } = map.getPixelBounds();
      const { x, y } = map.getSize();
      if (x && y) paint(canvas.current, ground, { zoom: map.getZoom(), left: min.x, top: min.y, width: x, height: y }, colour);
    };
    const fit = () => {
      map.invalidateSize({ pan: false });
      if (map.getSize().y) map.setMinZoom(map.getBoundsZoom(ground.box, true));
    };
    fit();
    const { center, zoom } = useMap.getState().view ?? start;
    map.setView(center, Math.max(zoom, map.getMinZoom()), { animate: false });
    // Pins move with the map by themselves. Only a new zoom gives them new places.
    const follow = () => moved(map.getZoom() + "|" + map.getPixelOrigin());
    const keep = () => useMap.setState({ view: { center: map.getCenter(), zoom: map.getZoom() } });
    map.on("move zoom viewreset resize", draw);
    map.on("move zoom viewreset", follow);
    map.on("moveend", keep);
    map.on("click", (e) => !e.originalEvent.target.closest?.("button") && empty.current());
    const size = new ResizeObserver(() => {
      fit();
      draw();
    });
    size.observe(box.current);
    draw();
    document.fonts.ready.then(() => live.current?.map === map && draw());
    live.current = {
      map,
      recolour() {
        colour = colours();
        draw();
      },
    };
    setMap(map);
    return () => {
      keep();
      size.disconnect();
      live.current = null;
      map.remove();
    };
  }, [ground]);
  // Day and Night fade for a second, and the map fades with them.
  useEffect(() => {
    let frame;
    const step = () => {
      live.current?.recolour();
      if (document.documentElement.classList.contains("theme-fade")) frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [theme]);
  useImperativeHandle(ref, () => {
    const go = (center, zoom) => {
      const { map } = live.current;
      const to = Math.min(closest, Math.max(map.getMinZoom(), zoom));
      if (calm()) map.setView(center, to, { animate: false });
      else map.flyTo(center, to, { duration: 0.3 });
    };
    /* The centre that puts `point` in the middle of the free part. */
    const centre = (point, zoom) => {
      const { map } = live.current;
      const { top, bottom } = free();
      return map.unproject(map.project(point, zoom).add([0, (bottom - top) / 2]), zoom);
    };
    return {
      zoom: (by) => go(live.current.map.getCenter(), live.current.map.getZoom() + by),
      show: (point, least = 0) => {
        const zoom = Math.max(live.current.map.getZoom(), least);
        go(centre(point, zoom), zoom);
      },
      /* Moves only as far as needed, so a tapped pin is not under its card. */
      reveal: (point) => {
        const { top, bottom } = free();
        live.current.map.panInside(point, { paddingTopLeft: [90, top + 34], paddingBottomRight: [90, bottom + 34], animate: !calm(), duration: 0.24 });
      },
      fit: (list, most = 18) => {
        const { map } = live.current;
        const { top, bottom } = free();
        const bounds = L.latLngBounds(list);
        const zoom = Math.min(most, map.getBoundsZoom(bounds, false, L.point(110, top + bottom + 90)));
        go(centre(bounds.getCenter(), zoom), zoom);
      },
      sees: (list) => list.some((point) => live.current.map.getBounds().contains(point)),
      covers: (point) => ground.box.contains(point),
    };
  }, [ground, free]);

  const toPoint = (coords) => map.latLngToLayerPoint(coords);
  const pins = map ? groupPins(places, toPoint, picked) : [];
  const dot = map && here && toPoint(here.coords);
  const across = map && here && (2 * here.accuracy * 2 ** map.getZoom() * 256) / (40075017 * Math.cos((here.coords[0] * Math.PI) / 180));
  return (
    <>
      <canvas ref={canvas} className="map-ground" aria-hidden="true" />
      <div ref={box} className="map-view" role="region" aria-label="Map of Galle. The List button shows the same places as text." />
      {map && createPortal(
        <>
          {dot && (
            <span className="map-here" style={{ left: dot.x, top: dot.y }} role="img" aria-label="You are here">
              {Number.isFinite(across) && across > 24 && <i style={{ width: across, height: across }} />}
              <b />
            </span>
          )}
          {pins.map((pin) => <span key={pin.ids[0]} className={"pin-spot" + (pin.ids[0] === picked ? " picked" : "")} style={{ left: pin.x, top: pin.y }}>{renderPin(pin.ids)}</span>)}
        </>,
        map.getPane("markerPane"),
      )}
    </>
  );
}
