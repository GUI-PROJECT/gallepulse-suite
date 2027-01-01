import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowUpRight, X, MapPin, LocateFixed } from "lucide-react";
import { validPoint, locationUrl, assets, webHref } from "./geo";
import "./geo.css";
export function LocationLink({ p }) {
  return (
    <a
      className="geoLink"
      href={locationUrl(p)}
      target="_blank"
      rel="noopener noreferrer"
      title="Opens in a new tab"
    >
      {!validPoint(p.coords)
        ? "Search Google Maps"
        : p.precision === "Area only"
          ? "Open area in Maps"
          : "Open in Google Maps"}{" "}
      <ArrowUpRight size={16} />
    </a>
  );
}
export default function AreaMap({
  items,
  focus,
  route = false,
  pick,
  navigate,
}) {
  const shell = useRef(null),
    instance = useRef(null),
    actions = useRef({}),
    [group, select] = useState([]),
    [pins, setPins] = useState([]);
  actions.current = { pick, items };
  const signature = JSON.stringify(items.map((p) => [p.id, p.coords, p.name]));
  const current = items.filter((p) => group.includes(p.id));
  useEffect(() => {
    const bounds = [
      [5.998, 80.195],
      [6.052, 80.265],
    ];
    const map = L.map(shell.current, {
      attributionControl: false,
      scrollWheelZoom: false,
      maxBounds: bounds,
      minZoom: 13,
      maxZoom: 19,
      zoomAnimation: false,
      fadeAnimation: false,
      zoomSnap: 0.25,
    });
    instance.current = map;
    L.imageOverlay(assets + "galle.svg", bounds).addTo(map);
    const points = items.map((p) => p.coords).filter(validPoint);
    if (route && points.length > 1)
      L.polyline(points, {
        color: "#ac482c",
        weight: 3,
        dashArray: "6 6",
      }).addTo(map);
    function draw() {
      const groups = [];
      items.forEach((p, i) => {
        if (!validPoint(p.coords)) return;
        const pos = map.latLngToContainerPoint(p.coords);
        // A GPS pin marks an exact position, so it never joins a cluster.
        const cluster =
          !p.gps && groups.find((g) => !g.gps && g.pos.distanceTo(pos) < 43);
        if (cluster) cluster.ids.push(p.id);
        else groups.push({ pos, ids: [p.id], order: i + 1, gps: p.gps });
      });
      setPins(groups);
    }
    map.on("move zoom", draw);
    if (points.length)
      map.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: [52, 48],
        paddingBottomRight: [45, 82],
        maxZoom: 17,
      });
    else map.setView([6.027, 80.217], 16);
    map.on("click", (e) =>
      actions.current.pick?.([
        +e.latlng.lat.toFixed(7),
        +e.latlng.lng.toFixed(7),
      ]),
    );
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(shell.current);
    select([]);
    draw();
    return () => {
      ro.disconnect();
      map.remove();
      instance.current = null;
    };
  }, [signature, route]);
  useEffect(() => {
    const p = items.find((v) => v.id === focus);
    if (validPoint(p?.coords))
      instance.current?.panInside(p.coords, {
        padding: [56, 76],
        animate: false,
      });
  }, [focus]);
  const active = items.find((p) => p.id === focus) || items[0];
  return (
    <div className={"mapbox geo" + (pick ? " picking" : "")}>
      <div ref={shell} className="ground" aria-label="Galle street map" />
      {pins.map(({ pos, ids, order }) => {
        const p = items.find((v) => v.id === ids[0]);
        if (!p) return null;
        return (
          <button
            type="button"
            key={p.id}
            style={{ left: pos.x, top: pos.y }}
            className={
              "pin" +
              (ids.includes(active?.id) ? " hot" : "") +
              (p.precision === "Area only" ? " approximate" : "") +
              (p.gps ? " gps" : "")
            }
            title={p.name}
            aria-label={
              ids.length > 1 ? "Show " + ids.length + " nearby places" : p.name
            }
            onClick={() => select(ids)}
          >
            {ids.length > 1 ? (
              ids.length
            ) : route ? (
              order
            ) : p.gps ? (
              <LocateFixed size={19} />
            ) : (
              <MapPin size={17} />
            )}
          </button>
        );
      })}
      {current.length > 0 ? (
        <div className="cluster">
          <div className="geoHead">
            <b>{current.length > 1 ? "Nearby places" : "Location"}</b>
            <button
              type="button"
              aria-label="Close nearby places"
              onClick={() => select([])}
            >
              <X size={17} />
            </button>
          </div>
          {current.map((p) => (
            <div key={p.id}>
              {navigate ? (
                <a
                  href={webHref("/place/" + p.id)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/place/" + p.id);
                  }}
                >
                  {p.name}
                </a>
              ) : (
                <b>{p.name}</b>
              )}
              <small>{p.precision}</small>
              <LocationLink p={p} />
            </div>
          ))}
        </div>
      ) : (
        active &&
        !pick && (
          <div className="geoInfo">
            <strong>{active.name}</strong>
            <small>
              {active.precision}
              {validPoint(active.coords)
                ? " · " + active.coords.join(", ")
                : " · No confirmed pin"}
            </small>
            <LocationLink p={active} />
          </div>
        )
      )}
      <a
        className="mapCredit"
        target="_blank"
        rel="noreferrer"
        href="https://www.openstreetmap.org/copyright"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
}
