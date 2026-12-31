import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The masonry, lantern rail and windows share a single draw call.
function fort() {
  const parts = [];
  function add(shape, color, x, y, z, yaw = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute("uv");
    g.rotateY(yaw);
    g.translate(x, y, z);
    const c = new T.Color(color),
      attr = new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      );
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", attr);
    parts.push(g);
  }
  const milk = 0xfff3d6,
    iron = 0x233941,
    brass = 0xe1a558;
  const drum = (y, h, top, bottom, c) =>
    add(new T.CylinderGeometry(top, bottom, h, 48), c, 0, y + h / 2, 0);
  drum(0, 0.26, 0.71, 0.81, 0x9f9276);
  drum(0.26, 0.09, 0.75, 0.75, milk);
  drum(0.35, 2.47, 0.385, 0.6, milk);
  for (let i = 0; i < 4; i++)
    drum(0.42 + i * 0.57, 0.027, 0.61 - i * 0.05, 0.61 - i * 0.05, 0xf0d8ad);
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 2,
      y = 0.67 + Math.floor(i / 4) * 0.58,
      x = Math.sin(a),
      z = Math.cos(a);
    const r = 0.589 - (y - 0.35) * 0.087;
    add(new T.BoxGeometry(0.119, 0.235, 0.052), iron, r * x, y, r * z, a);
    add(
      new T.BoxGeometry(0.163, 0.027, 0.086),
      milk,
      r * x,
      y - 0.114,
      r * z,
      a,
    );
    add(
      new T.BoxGeometry(0.105, 0.028, 0.058),
      brass,
      r * x,
      y + 0.035,
      r * z,
      a,
    );
  }
  drum(2.82, 0.19, 0.57, 0.385, milk);
  drum(3.01, 0.064, 0.63, 0.63, iron);
  drum(3.07, 0.18, 0.36, 0.4, milk);
  drum(3.25, 0.36, 0.307, 0.32, 0xffbc58);
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    add(
      new T.CylinderGeometry(0.012, 0.012, 0.26, 5),
      iron,
      0.59 * Math.sin(a),
      3.2,
      0.59 * Math.cos(a),
    );
    if (i % 2 === 0)
      add(
        new T.CylinderGeometry(0.017, 0.017, 0.39, 5),
        iron,
        0.32 * Math.sin(a),
        3.43,
        0.32 * Math.cos(a),
      );
  }
  for (const y of [3.21, 3.33])
    add(
      new T.TorusGeometry(0.59, 0.014, 5, 48).rotateX(Math.PI / 2),
      iron,
      0,
      y,
      0,
    );
  drum(3.61, 0.07, 0.41, 0.41, iron);
  add(
    new T.SphereGeometry(0.397, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(
      1,
      0.65,
      1,
    ),
    milk,
    0,
    3.68,
    0,
  );
  drum(3.9, 0.23, 0.012, 0.024, brass);
  add(new T.SphereGeometry(0.048, 12, 8), brass, 0, 4.12, 0);
  for (let i = 0; i < 41; i++) {
    const a = i * 2.4,
      r = 0.73 + 0.42 * Math.sin(i * 13.8) ** 2;
    add(
      new T.DodecahedronGeometry(0.24 + 0.13 * Math.cos(i * 4) ** 2)
        .scale(1.2, 0.77, 1)
        .rotateZ(i * 0.95),
      [0x505a52, 0x746556, 0x414746, 0x8b7960][i % 4],
      r * Math.sin(a),
      -0.13,
      r * Math.cos(a),
      i,
    );
  }
  const mesh = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
  );
  parts.forEach((g) => g.dispose());
  return mesh;
}
function sea() {
  const plane = new T.PlaneGeometry(56, 28, 130, 88);
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, night: { value: 0 } },
    vertexShader: `uniform float time;varying vec3 p;
 void main(){
 p=position.xzy;
 p.y=.04*sin(p.x*3.+time)*cos(p.z*2.+time*.7)+.028*sin(5.*p.z+time*1.4+p.x);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `varying vec3 p;uniform float time,night;
 void main(){
 float d=length(p.xz);
 float ripple=sin(18.*d-2.*time+sin(4.*p.x+time));
 float f=pow(max(0.,cos(24.*p.z+3.*sin(2.*p.x+time)+p.y*25.)),10.);
 vec3 base=mix(vec3(.065,.31,.34),vec3(.025,.105,.14),night);
 vec3 tint=mix(vec3(.94,.74,.45),vec3(.3,.68,.78),night);
 vec3 c=base+vec3(.06,.55,.52)*p.y*3.+f*tint*(.07+.7*exp(-abs(p.x+.5)*2.));
 c+=smoothstep(.24,.9,ripple)*.29*exp(-abs(d-1.33)*2.);
 gl_FragColor=vec4(c,1.);
 }`,
    side: T.DoubleSide,
  });
  const water = new T.Mesh(plane, material);
  water.position.y = -0.19;
  return water;
}
export function mount(canvas, chart, inspect) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.1, 75),
    group = new T.Group();
  const sun = new T.DirectionalLight(0xffdfac, 2.7),
    sky = new T.HemisphereLight(0xfff9ef, 0x86b8c6, 1.65);
  sun.position.set(-4, 6, 3);
  scene.add(group, sun, sky);
  const ring = [],
    ray = new T.Raycaster(),
    point = new T.Vector2();
  let water, light, beam;
  if (chart) {
    const total = chart.reduce((s, v) => s + v, 0);
    let a = 0.12;
    chart.forEach((v, i) => {
      if (!v) return;
      const len = (Math.PI * 2 * v) / total;
      const path = new T.Shape();
      const gap = Math.min(0.025, len * 0.07);
      path.absarc(0, 0, 1.52, a + gap, a + len - gap, false);
      path.absarc(0, 0, 0.88, a + len - gap, a + gap, true);
      path.closePath();
      const slice = new T.Mesh(
        new T.ExtrudeGeometry(path, {
          depth: 0.29,
          bevelThickness: 0.028,
          bevelSize: 0.018,
          bevelSegments: 3,
          curveSegments: 45,
        }),
        new T.MeshStandardMaterial({
          color: [0x218d8c, 0xe99262, 0xe9bc68, 0x568eaf][i % 4],
          roughness: 0.38,
          metalness: 0.18,
        }),
      );
      slice.userData.index = i;
      ring.push(slice);
      group.add(slice);
      a += len;
    });
  } else {
    group.add(fort());
    water = sea();
    scene.add(water);
    light = new T.PointLight(0xffb04c, 3, 2.8);
    light.position.set(0, 3.4, 0.48);
    group.add(light);
    beam = new T.Group();
    beam.position.y = 3.43;
    group.add(beam);
    const glow = new T.Mesh(
      new T.ConeGeometry(0.65, 6, 32, 1, true)
        .rotateZ(Math.PI / 2)
        .translate(3, 0, 0),
      new T.ShaderMaterial({
        vertexShader:
          "varying float brightness;void main(){brightness=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying float brightness;void main(){gl_FragColor=vec4(1.,.86,.58,.23*brightness*brightness);}",
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    );
    beam.add(glow);
  }
  let paused = false;
  let frame = 0,
    last = 0,
    t = 0,
    visible = false,
    drag = null,
    target = 0.33,
    x = 0,
    y = 0,
    hover = -1,
    tilt = 0,
    night = 0,
    awake = true;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const isNight = () =>
    Number(document.documentElement.dataset.theme === "dark");
  night = isNight();
  function loop(stamp) {
    frame = 0;
    if (!visible || document.hidden || !awake) return;
    const dt = Math.min(0.05, (stamp - last) / 1000 || 0.016);
    last = stamp;
    const k = reduce.matches ? 1 : 1 - Math.exp(-dt * 8);
    if (!reduce.matches && !paused) t += dt;
    night += (isNight() - night) * k;
    if (chart) {
      group.rotation.x += (-0.68 - 0.18 * y - group.rotation.x) * k;
      group.rotation.y += (x * 0.24 - group.rotation.y) * k;
      ring.forEach((r) => {
        const hot = r.userData.index === hover;
        r.position.z += ((hot ? 0.27 : 0) - r.position.z) * k;
        r.material.emissive.setScalar(hot ? 0.06 : 0);
      });
    } else {
      group.rotation.y += (target + x * 0.52 - group.rotation.y) * k;
      tilt += (y * 0.45 - tilt) * k;
      camera.position.y = 3.33 + tilt;
      camera.lookAt(0, 1.96, 0);
      water.material.uniforms.time.value = t;
      water.material.uniforms.night.value = night;
      beam.rotation.y = 2.44 + Math.sin(t * 0.55) * 1.1;
      beam.visible = night > 0.28;
      light.intensity = 0.7 + night * 4;
      sky.intensity = 1.65 - night * 0.86;
      sun.intensity = 2.7 - night * 1.64;
    }
    renderer.render(scene, camera);
    canvas.classList.add("ready");
    if (
      !reduce.matches &&
      ((!chart &&
        (!paused ||
          Math.abs(target + x * 0.52 - group.rotation.y) > 0.001 ||
          Math.abs(tilt - y * 0.45) > 0.001 ||
          Math.abs(night - isNight()) > 0.001)) ||
        (chart &&
          (Math.abs(group.rotation.y - x * 0.24) > 0.001 ||
            ring.some(
              (r) =>
                Math.abs(
                  r.position.z - (r.userData.index === hover ? 0.27 : 0),
                ) > 0.001,
            ) ||
            Math.abs(group.rotation.x + 0.68 + 0.18 * y) > 0.001)))
    )
      frame = requestAnimationFrame(loop);
  }
  function start() {
    if (!frame && visible && !document.hidden && awake)
      frame = requestAnimationFrame(loop);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = chart ? 7.65 : 10.65;
    camera.setViewOffset(
      w,
      h,
      chart || canvas.closest("#officeBoot") ? 0 : -w * 0.235,
      0,
      w,
      h,
    );
    camera.updateProjectionMatrix();
    start();
  }
  function move(e) {
    const b = canvas.getBoundingClientRect();
    x = ((e.clientX - b.left) / b.width) * 2 - 1;
    y = ((e.clientY - b.top) / b.height) * 2 - 1;
    if (chart) {
      ray.setFromCamera(point.set(x, -y), camera);
      hover = ray.intersectObjects(ring)[0]?.object.userData.index ?? -1;
      inspect(hover);
    }
    if (drag !== null) {
      target += (e.clientX - drag) * 0.018;
      drag = e.clientX;
    }
    start();
  }
  function leave() {
    drag = null;
    x = y = 0;
    hover = -1;
    inspect(-1);
    start();
  }
  const resizeWatch = new ResizeObserver(resize);
  resizeWatch.observe(canvas);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  view.observe(canvas);
  const theme = new MutationObserver(start);
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const controller = new AbortController();
  function on(el, event, callback) {
    el.addEventListener(event, callback, { signal: controller.signal });
  }
  on(document, "visibilitychange", start);
  on(reduce, "change", start);
  on(canvas, "pointermove", move);
  on(canvas, "pointerleave", leave);
  on(canvas, "pointercancel", leave);
  on(canvas, "pointerdown", (e) => {
    if (!chart) {
      drag = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    }
    move(e);
  });
  on(canvas, "pointerup", () => {
    drag = null;
  });
  on(canvas, "webglcontextlost", () => {
    awake = false;
    canvas.classList.remove("ready");
  });
  on(canvas, "webglcontextrestored", () => {
    awake = true;
    start();
  });
  resize();
  return {
    pause(value) {
      paused = value;
      start();
    },
    rotate(delta) {
      target += delta;
      start();
    },
    select(i) {
      hover = i;
      start();
    },
    dispose() {
      awake = false;
      cancelAnimationFrame(frame);
      resizeWatch.disconnect();
      theme.disconnect();
      view.disconnect();
      controller.abort();
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      canvas.classList.remove("ready");
    },
  };
}
