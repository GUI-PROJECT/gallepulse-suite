// Expand the selected photograph out of its real on-screen bounds, then
// continue through it as the destination comes into focus underneath.
let cancel;
export function enterPhoto(photo, commit) {
  if (
    !photo?.naturalWidth ||
    !photo.animate ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    commit();
    return;
  }
  cancel?.();
  const root = document.documentElement;
  const rect = photo.getBoundingClientRect();
  const w = innerWidth,
    h = innerHeight;
  if (!rect.width || rect.bottom < 0 || rect.top > h) {
    commit();
    return;
  }
  const zoom = Math.max(w / rect.width, h / rect.height) * 1.015;
  const pane = document.createElement("div");
  const image = photo.cloneNode(false);
  image.removeAttribute("class");
  image.removeAttribute("style");
  image.alt = "";
  image.loading = "eager";
  Object.assign(image.style, {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: getComputedStyle(photo).objectPosition,
  });
  Object.assign(pane.style, {
    position: "fixed",
    left: rect.left + "px",
    top: rect.top + "px",
    width: rect.width + "px",
    height: rect.height + "px",
    overflow: "hidden",
    zIndex: 3100,
    background: "#102f35",
    pointerEvents: "auto",
    transformOrigin: "center",
  });
  pane.append(image);
  document.body.append(pane);
  root.classList.add("diving");
  const dx = w / 2 - rect.left - rect.width / 2,
    dy = h / 2 - rect.top - rect.height / 2;
  const cover = "translate3d(" + dx + "px," + dy + "px,0) scale(" + zoom + ")";
  // A fixed vanishing point links the moving photograph to the next page.
  const corridor = document.createElement("div");
  corridor.className = "diveHall";
  corridor.setAttribute("aria-hidden", "true");
  const tunnel = document.createElement("div");
  tunnel.className = "lightHall";
  tunnel.style.setProperty(
    "--scene",
    "url(" + JSON.stringify(photo.currentSrc || photo.src) + ")",
  );
  for (let i = 0; i < 4; i++) tunnel.append(document.createElement("i"));
  corridor.append(tunnel);
  document.body.append(corridor);
  const duration = 1260;
  tunnel.animate(
    [
      { transform: "scale(.74)", opacity: 0, offset: 0 },
      { transform: "scale(.84)", opacity: 0, offset: 0.15 },
      {
        transform: "scale(1)",
        opacity: 1,
        offset: 0.38,
        easing: "cubic-bezier(.48,.08,.44,.98)",
      },
      { transform: "scale(3.35)", opacity: 1, offset: 0.94 },
      { transform: "scale(3.7)", opacity: 0 },
    ],
    { duration, fill: "both" },
  );
  const flight = pane.animate(
    [
      {
        transform: "none",
        borderRadius: "18px",
        offset: 0,
        easing: "cubic-bezier(.53,.03,.22,1)",
      },
      {
        transform: cover,
        borderRadius: "0",
        offset: 0.56,
        opacity: 1,
        easing: "linear",
      },
      {
        transform: cover + " scale(1.1)",
        opacity: 1,
        offset: 0.66,
        easing: "cubic-bezier(.35,0,.32,1)",
      },
      { transform: cover + " scale(1.25)", opacity: 0, borderRadius: "0" },
    ],
    { duration, fill: "both" },
  );
  // Keep the landmark in view as the landscape card fills a phone.
  const focus =
    photo.closest(".category") &&
    photo.closest("a")?.getAttribute("href")?.endsWith("/attractions")
      ? 0.85
      : 0.5;
  const pan = (focus - 0.5) * Math.max(0, rect.width - w / zoom);
  image.animate(
    [
      { transform: "scale(1)" },
      { transform: "translateX(" + -pan + "px) scale(1.035)", offset: 0.5 },
      { transform: "translateX(" + -pan + "px) scale(1.21)" },
    ],
    { duration, easing: "cubic-bezier(.33,0,.38,1)", fill: "both" },
  );
  const swap = setTimeout(() => {
    commit();
    const target = document.querySelector(".enter");
    target?.animate(
      [
        {
          transformOrigin: "50% 35vh",
          transform: "perspective(1200px) translateZ(-280px)",
          opacity: 0.45,
        },
        { transformOrigin: "50% 35vh", transform: "none", opacity: 1 },
      ],
      { duration: 540, easing: "cubic-bezier(.2,.72,.2,1)" },
    );
  }, duration * 0.56);
  function cleanup() {
    clearTimeout(swap);
    flight.cancel();
    pane.remove();
    corridor.remove();
    root.classList.remove("diving");
    window.removeEventListener("popstate", cleanup);
    cancel = null;
  }
  cancel = cleanup;
  window.addEventListener("popstate", cleanup);
  flight.onfinish = cleanup;
}
