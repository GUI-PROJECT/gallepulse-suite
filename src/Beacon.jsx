import { useEffect, useRef, useState } from "react";
import {
  Scene,
  OrthographicCamera,
  WebGLRenderer,
  Group,
  Mesh,
  LineSegments,
  LineBasicMaterial,
  EdgesGeometry,
  PlaneGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  CylinderGeometry,
  SphereGeometry,
  BoxGeometry,
  TorusGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  DoubleSide,
  IcosahedronGeometry,
  DirectionalLight,
  HemisphereLight,
  AdditiveBlending,
  ShaderMaterial,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);

// A scale study inspired by Galle's lighthouse. Measurements are illustrative.
export function buildBeacon() {
  const root = new Group(),
    parts = [],
    paints = new Map();
  function group() {
    const g = new Group();
    root.add(g);
    parts.push(g);
    return g;
  }
  const sea = group(),
    shore = group(),
    tower = group(),
    rail = group(),
    lantern = group();
  const stone = 0xf4e8ce,
    trim = 0xfff7df,
    metal = 0x153740,
    brass = 0xe7a656,
    roof = 0xad4932;
  function paint(color) {
    if (!paints.has(color))
      paints.set(
        color,
        typeof color === "string"
          ? new MeshBasicMaterial({ color })
          : new MeshStandardMaterial({
              color,
              roughness: 0.64,
              metalness: color === brass ? 0.46 : 0.07,
              side: DoubleSide,
            }),
      );
    return paints.get(color);
  }
  function put(g, shape, color, x, y, z) {
    const m = new Mesh(shape, paint(color));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  function drum(g, y, r, h, color, top = r, x = 0, z = 0, n = 48) {
    return put(g, new CylinderGeometry(top, r, h, n), color, x, y, z);
  }
  function box(g, x, y, z, w, h, d, color) {
    return put(g, new BoxGeometry(w, h, d), color, x, y, z);
  }
  function ring(g, y, r, stroke, color) {
    const m = put(g, new TorusGeometry(r, stroke, 5, 96), color, 0, y, 0);
    m.rotation.x = Math.PI / 2;
  }
  function radial(g, count, r, y, w, h, d, color) {
    for (let k = 0; k < count; k++) {
      const a = (k * tau) / count;
      box(g, r * Math.sin(a), y, r * Math.cos(a), w, h, d, color).rotation.y =
        a;
    }
  }
  drum(sea, -0.26, 2.22, 0.14, metal);
  drum(sea, -0.17, 2.24, 0.06, 0x207578);
  ring(sea, -0.205, 2.231, 0.012, brass);
  for (const r of [2.31, 2.62]) ring(sea, -0.17, r, 0.006, "#569194");
  radial(sea, 96, 2.45, -0.17, 0.012, 0.01, 0.072, "#548d91");
  radial(sea, 16, 2.47, -0.163, 0.019, 0.01, 0.18, "#ffcd88");
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14;
    const m = put(
      sea,
      new TorusGeometry(1.86 + 0.18 * Math.sin(i * 2), 0.009, 4, 12, 0.22),
      0x8bcdbe,
      0,
      -0.127,
      0,
    );
    m.rotation.set(Math.PI / 2, 0, a);
  }
  drum(shore, -0.025, 1.8, 0.22, 0x7c6c58, 1.68, 0, 0, 16);
  drum(shore, 0.095, 1.69, 0.035, 0x839764, 1.66, 0, 0, 16);
  for (let i = 0; i < 39; i++) {
    const a = i * 2.4,
      r = 1.65 + 0.18 * Math.sin(i * 7);
    const m = put(
      shore,
      new IcosahedronGeometry(0.17 + 0.09 * Math.cos(i * 3.6)),
      [0x495857, 0x8d8878, 0x676b61][i % 3],
      Math.sin(a) * r,
      -0.034,
      Math.cos(a) * r,
    );
    m.scale.set(1.4, 0.82, 1);
    m.rotation.y = a;
  }
  for (let i = 0; i < 6; i++)
    box(
      shore,
      0,
      0.119 - i * 0.002,
      0.7 + i * 0.163,
      0.46,
      0.018,
      0.144,
      stone,
    );
  // Keeper's cottage, hipped clay roof and a shaded veranda.
  box(shore, -0.95, 0.42, -0.24, 0.79, 0.61, 0.96, stone);
  drum(shore, 0.866, 0.82, 0.32, roof, 0.31, -0.95, -0.24, 4).rotation.y =
    Math.PI / 4;
  for (const x of [-1.21, -0.95, -0.69]) {
    box(shore, x, 0.43, 0.248, 0.137, 0.25, 0.02, metal);
    box(shore, x, 0.43, 0.263, 0.018, 0.25, 0.01, brass);
    box(shore, x, 0.36, 0.46, 0.035, 0.47, 0.035, trim);
  }
  box(shore, -0.95, 0.655, 0.37, 0.95, 0.06, 0.41, roof).rotation.x = 0.21;
  for (const z of [-0.51, -0.13])
    box(shore, -1.35, 0.43, z, 0.02, 0.26, 0.19, metal);
  // Curved, folded palm fronds with a central ridge.
  function palm(x, z, s) {
    const y = 0.12 + 1.42 * s;
    drum(
      shore,
      0.12 + 0.71 * s,
      0.065 * s,
      1.42 * s,
      0x805435,
      0.037 * s,
      x,
      z,
      9,
    );
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4,
        pts = [],
        indices = [];
      for (let i = 0; i <= 10; i++) {
        const v = i / 10,
          w = Math.sin(v * Math.PI) * 0.112 * s;
        const d = v * (0.63 + 0.13 * Math.cos(j)) * s;
        const h = y + s * (v * (j % 2 ? 0.73 : 1.03) - v * v * 0.93);
        for (const k of [-1, 0, 1])
          pts.push(
            x + d * Math.cos(a) - w * k * Math.sin(a),
            h - Math.abs(k) * w * 0.42,
            z + d * Math.sin(a) + w * k * Math.cos(a),
          );
        if (i)
          for (let b = i * 3 - 3; b < i * 3 - 1; b++)
            indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
      }
      const leaf = new BufferGeometry();
      leaf.setAttribute("position", new Float32BufferAttribute(pts, 3));
      leaf.setIndex(indices);
      leaf.computeVertexNormals();
      put(shore, leaf, [0x256558, 0x488253, 0x69975a][j % 3], 0, 0, 0);
    }
  }
  palm(1.19, -0.31, 1.28);
  palm(0.92, 0.62, 0.84);
  palm(-1.22, 0.71, 0.66);
  // Tapered shaft with individual masonry bands and radial window frames.
  drum(tower, 0.19, 0.61, 0.16, trim);
  drum(tower, 0.32, 0.55, 0.16, stone, 0.5);
  drum(tower, 1.83, 0.5, 2.9, trim, 0.345);
  for (let i = 0; i < 5; i++) {
    const y = 0.66 + i * 0.55,
      r = 0.5 - (y - 0.38) * 0.0534;
    for (const a of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
      function pane(radius, w, h, col) {
        const obj = box(
          tower,
          Math.sin(a) * radius,
          y,
          Math.cos(a) * radius,
          w,
          h,
          0.024,
          col,
        );
        obj.rotation.order = "YXZ";
        obj.rotation.y = a;
        obj.rotation.x = -0.054;
      }
      pane(r, 0.145, 0.26, stone);
      pane(r + 0.014, 0.095, 0.2, metal);
      pane(r + 0.026, 0.095, 0.018, brass);
    }
  }
  drum(rail, 3.29, 0.36, 0.17, stone, 0.57);
  drum(rail, 3.4, 0.61, 0.08, trim);
  radial(rail, 16, 0.449, 3.235, 0.055, 0.19, 0.048, stone);
  radial(rail, 24, 0.567, 3.585, 0.019, 0.305, 0.019, metal);
  for (const y of [3.48, 3.6, 3.735])
    ring(rail, y, 0.57, 0.014, y > 3.7 ? brass : metal);
  drum(rail, 3.62, 0.338, 0.37, trim);
  drum(lantern, 3.82, 0.38, 0.07, metal);
  drum(lantern, 4.06, 0.272, 0.45, "#ffcf79");
  radial(lantern, 12, 0.32, 4.06, 0.03, 0.45, 0.03, metal);
  for (const y of [3.87, 4.05, 4.27]) ring(lantern, y, 0.316, 0.014, brass);
  drum(lantern, 4.31, 0.396, 0.067, metal);
  put(
    lantern,
    new SphereGeometry(0.358, 30, 12, 0, tau, 0, Math.PI / 2),
    metal,
    0,
    4.33,
    0,
  ).scale.y = 0.74;
  drum(lantern, 4.69, 0.061, 0.29, brass, 0.014);
  put(lantern, new SphereGeometry(0.052, 10, 8), brass, 0, 4.83, 0);
  // Batch static parts by finish, retaining independent assembly transforms.
  for (const g of parts) {
    const sets = new Map();
    for (const m of g.children) {
      m.updateMatrix();
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      geo.deleteAttribute("uv");
      geo.applyMatrix4(m.matrix);
      if (!sets.has(m.material)) sets.set(m.material, []);
      sets.get(m.material).push(geo);
      if (geo !== m.geometry) m.geometry.dispose();
    }
    g.clear();
    for (const [mat, list] of sets) {
      g.add(new Mesh(mergeGeometries(list), mat));
      list.forEach((item) => item.dispose());
    }
  }
  // Outline the masonry and metalwork while the structure assembles.
  const ink = new LineBasicMaterial({
    color: 0xffda98,
    transparent: true,
    depthWrite: false,
  });
  const frames = [];
  for (const part of [sea, shore, tower, rail, lantern]) {
    const edges = part.children.map((m) => new EdgesGeometry(m.geometry, 28));
    const outlines = new LineSegments(mergeGeometries(edges), ink);
    outlines.scale.setScalar(1.001);
    edges.forEach((e) => e.dispose());
    part.add(outlines);
    frames.push(outlines);
  }
  const shadow = new Mesh(
    new PlaneGeometry(2.75, 2.15),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){float d=length(v-.5);gl_FragColor=vec4(.015,.057,.08,.55*(1.-smoothstep(.1,.49,d)));}`,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.17, 0.116, -0.12);
  shore.add(shadow);
  const halo = new Mesh(
    new PlaneGeometry(1.88, 1.88),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `varying vec2 v;void main(){v=uv;vec4 pin=modelViewMatrix*vec4(0.,0.,0.,1.);pin.xy+=position.xy;gl_Position=projectionMatrix*pin;}`,
      fragmentShader: `varying vec2 v;void main(){float d=length(v-.5);gl_FragColor=vec4(1.,.62,.23,.48*exp(-d*d*21.)*(1.-smoothstep(.34,.5,d)));}`,
    }),
  );
  halo.position.y = 4.06;
  lantern.add(halo);
  const light = new Mesh(
    new CylinderGeometry(0.11, 0.6, 3.1, 32, 1, true),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      vertexShader: `varying float f;void main(){f=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float f;void main(){gl_FragColor=vec4(1.,.73,.36,.265*f*f);}`,
    }),
  );
  light.rotation.z = Math.PI / 2;
  light.position.set(1.55, 4.06, 0);
  const sweep = new Group();
  sweep.add(light);
  lantern.add(sweep);
  return { root, parts, sweep, ink, frames };
}
export default function Beacon({ intro = false, view = 0, paused = false }) {
  const host = useRef(null),
    driver = useRef(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const node = host.current;
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    let stopped = false;
    let renderer,
      model,
      scene,
      camera,
      frame,
      visible = false,
      angle = -0.48,
      goal = -0.48,
      zoom = 0,
      aim = 0,
      tilt = 0.32,
      tiltGoal = 0.32,
      drag,
      previous,
      elapsed = 0,
      age = 0,
      scrollPhase = 0;
    function resize() {
      if (!renderer) return;
      const w = node.clientWidth,
        h = node.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      const half = Math.max(3.08, (2.92 * h) / w);
      camera.left = (-half * w) / h;
      camera.right = -camera.left;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
      request();
    }
    let attempted = false;
    function init() {
      if (attempted) return;
      attempted = true;
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
      });
      if (!context) {
        fail(true);
        return;
      }
      renderer = new WebGLRenderer({
        canvas,
        context,
        antialias: true,
        alpha: true,
      });
      renderer.setPixelRatio(Math.min(1.65, devicePixelRatio));
      node.append(canvas);
      scene = new Scene();
      const sky = new HemisphereLight(0xccefff, 0xbb8364, 1.68);
      const key = new DirectionalLight(0xffdfaf, 2.3);
      key.position.set(-4, 7, 5);
      const rim = new DirectionalLight(0x75ecff, 2);
      rim.position.set(3, 4, -4);
      camera = new OrthographicCamera(-3, 3, 3, -3, 0.1, 60);
      model = buildBeacon();
      scene.add(sky, key, rim, model.root);
      resize();
    }
    function request() {
      if (!frame && visible && renderer && !document.hidden)
        frame = requestAnimationFrame(render);
    }
    function render(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min(0.06, (now - (previous ?? now - 16)) / 1000);
      previous = now;
      const still = reduced.matches || stopped;
      const k = still ? 1 : 1 - Math.exp(-dt * 7.6);
      if (!still) elapsed += dt;
      age += dt;
      angle += (goal - angle) * k;
      zoom += (aim - zoom) * k;
      tilt += (tiltGoal - tilt) * k;
      const arrive = intro ? ease(age / 1.55) : 1;
      model.parts.forEach((part, i) => {
        const stage = intro ? ease((age - 0.09 * i) / 0.56) : 1;
        part.position.y = (1 - stage) * (i ? 1.45 : -0.7);
        part.scale.setScalar(0.58 + 0.42 * stage);
        part.visible = stage > 0;
      });
      model.root.rotation.y =
        angle +
        (intro
          ? (1 - arrive) * 1.48 + elapsed * 0.24
          : scrollPhase * 0.65 + Math.sin(elapsed * 0.36) * 0.115);
      model.ink.opacity = intro ? 1 - ease((age - 0.82) / 1.12) : 0;
      model.frames.forEach((f) => (f.visible = model.ink.opacity > 0.01));
      model.sweep.rotation.y = 0.45 - elapsed * 1.18;
      const focus = 2.05 + zoom * 1.84;
      const elevation = tilt - zoom * 0.18 + (1 - arrive) * 0.39;
      camera.position.set(
        0,
        focus + 15 * Math.sin(elevation),
        15 * Math.cos(elevation),
      );
      camera.lookAt(0, focus, 0);
      camera.zoom = (0.77 + 0.23 * arrive) * (1 + zoom * 0.96);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      if (!still) request();
    }
    function scroll() {
      if (!visible || intro || reduced.matches || stopped) return;
      const rect = node.getBoundingClientRect();
      scrollPhase =
        clamp((innerHeight - rect.top) / (innerHeight + rect.height)) - 0.45;
    }
    function down(e) {
      if (intro || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, angle: goal, tilt: tiltGoal };
      node.setPointerCapture(e.pointerId);
    }
    function move(e) {
      if (!drag) return;
      goal = drag.angle + (e.clientX - drag.x) * 0.012;
      tiltGoal = Math.max(
        0.12,
        Math.min(0.86, drag.tilt + (e.clientY - drag.y) * 0.005),
      );
      request();
    }
    function up() {
      drag = null;
    }
    function key(e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      goal += e.key === "ArrowLeft" ? -0.48 : 0.48;
      request();
    }
    let lastView = -1;
    driver.current = (v, frozen) => {
      stopped = frozen;
      if (lastView === v) {
        request();
        return;
      }
      lastView = v;
      aim = v === 1 ? 1 : 0;
      goal = v === 1 ? 1.22 : -0.48;
      tiltGoal = 0.32;
      request();
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !renderer) init();
      scroll();
      request();
    });
    const observer = new ResizeObserver(resize);
    watcher.observe(node);
    observer.observe(node);
    if (intro) {
      visible = true;
      init();
    }
    const listeners = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: up,
      lostpointercapture: up,
      keydown: key,
    };
    for (const [type, fn] of Object.entries(listeners))
      node.addEventListener(type, fn);
    window.addEventListener("scroll", scroll, { passive: true });
    reduced.addEventListener("change", request);
    document.addEventListener("visibilitychange", request);
    return () => {
      visible = false;
      driver.current = null;
      watcher.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const [type, fn] of Object.entries(listeners))
        node.removeEventListener(type, fn);
      window.removeEventListener("scroll", scroll);
      reduced.removeEventListener("change", request);
      document.removeEventListener("visibilitychange", request);
      scene?.traverse((m) => {
        m.geometry?.dispose();
        m.material?.dispose();
      });
      renderer?.domElement.remove();
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, [intro]);
  useEffect(() => {
    driver.current?.(view, paused);
  }, [view, paused]);
  return (
    <div
      className={"beaconModel" + (failed ? " flat" : "")}
      ref={host}
      aria-hidden={intro || failed || undefined}
      role={intro || failed ? undefined : "group"}
      tabIndex={intro || failed ? undefined : 0}
      aria-label={
        intro || failed
          ? undefined
          : "Galle lighthouse model. Drag or use left and right arrows to rotate."
      }
    />
  );
}
