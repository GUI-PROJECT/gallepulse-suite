import {
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector4,
  Vector2,
  ShaderMaterial,
  WebGLRenderer,
} from "three";

// Approximate depth in the original photo, before the responsive crop.
// Smooth transitions keep the silhouettes intact as the camera moves.
const clamp = (v) => Math.max(0, Math.min(1, v));
function smooth(v) {
  const n = clamp(v);
  return n * n * (3 - 2 * n);
}
function relief(id, x, y) {
  const ground = smooth((y - 0.39) / 0.65);
  if (id === 32 || id === 54) {
    const centre = id === 32 ? 0.76 : 0.68 + 0.12 * y;
    const subject = Math.hypot(
      (x - centre) / (id === 32 ? 0.27 : 0.26),
      (y - 0.49) / 0.79,
    );
    return Math.max(ground, 0.67 * smooth((1 - subject) * 1.55));
  }
  if (id === 66 || id === 63 || id === 120 || id === 65)
    return (
      0.76 * smooth(1.06 - Math.hypot((x - 0.5) * 1.6, (y - 0.52) * 1.43)) +
      0.23 * y
    );
  if (id === 82) return Math.max(ground, 0.66 * smooth((x - 0.35) * 1.7));
  return 0.12 + 0.85 * ground;
}

// A single camera and GPU surface are shared across every grid.
function makeLens() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  canvas.className = "depthLens";
  canvas.setAttribute("aria-hidden", "true");
  const camera = new PerspectiveCamera(
    (2 * Math.atan(0.25) * 180) / Math.PI,
    1,
    0.1,
    5,
  );
  const scene = new Scene();
  const plane = new PlaneGeometry(1, 1, 72, 56);
  // A short trail of impacts refracts the image itself, in card space.
  const impacts = Array.from({ length: 7 }, () => new Vector4(0, 0, -99, 0));
  const uniforms = {
    photo: { value: null },
    clock: { value: 0 },
    scaleUV: { value: new Vector2() },
    size: { value: new Vector2() },
    impacts: { value: impacts },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 sampleUV;
      void main(){
        sampleUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D photo;
      uniform vec4 impacts[7];
      uniform vec2 size,scaleUV;
      uniform float clock;
      varying vec2 sampleUV;
      void main(){
        vec2 aspect=vec2(size.x/size.y,1.);
        vec2 position=gl_FragCoord.xy/size;
        vec2 normal=vec2(0.);
        for(int j=0;j<7;j++){
          vec4 hit=impacts[j];
          float age=clock-hit.z;
          if(age<0. || age>1.55)continue;
          vec2 direction=(position-hit.xy)*aspect;
          float radius=length(direction);
          float front=radius-.52*age;
          float falloff=exp(-front*front*77.-age*2.95)*smoothstep(.0,.055,age);
          normal+=direction/max(radius,.018)*hit.w*falloff*sin(front*64.);
        }
        vec2 bend=normal/(1.+length(normal)*.44);
        vec2 coords=sampleUV+.048*scaleUV*bend/aspect;
        vec3 tint=texture2D(photo,clamp(coords,.001,.999)).rgb;
        float caustic=dot(bend,vec2(-.42,.72));
        tint*=1.+caustic*.48;
        tint+=vec3(.95,.84,.6)*pow(max(.0,caustic),2.)*.54;
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  });
  let cursor = 0,
    last = -99,
    lastX = 0,
    lastY = 0;
  scene.add(new Mesh(plane, material));
  let frame;
  return {
    attach(photo) {
      const img = photo.querySelector("img");
      if (!img?.naturalWidth) return;
      const width = photo.clientWidth,
        height = photo.clientHeight;
      if (!width || !height) return;
      frame = photo;
      const aspect = width / height;
      const ratio = (aspect * img.naturalHeight) / img.naturalWidth;
      const w = Math.min(1, ratio),
        h = Math.min(1, 1 / ratio);
      const [left, top] = getComputedStyle(img)
        .objectPosition.split(" ")
        .map((v) => parseFloat(v) / 100);
      const id = Number(img.dataset.photo);
      const { position, uv } = plane.attributes;
      for (let i = 0; i < position.count; i++) {
        const u = (i % 73) / 72,
          v = Math.floor(i / 73) / 56;
        const x = u * w + left * (1 - w),
          y = v * h + top * (1 - h);
        const z = 0.23 * relief(id, x, y);
        // Compensate perspective at rest. Moving the eye then produces parallax.
        position.setXYZ(
          i,
          (u - 0.5) * aspect * (1 - z / 2),
          (0.5 - v) * (1 - z / 2),
          z,
        );
        uv.setXY(i, x, 1 - y);
      }
      position.needsUpdate = uv.needsUpdate = true;
      plane.computeBoundingSphere();
      // WebGL texture storage has fixed dimensions. Do not reuse it for a different image.
      if (uniforms.photo.value?.image !== img) {
        uniforms.photo.value?.dispose();
        uniforms.photo.value = new Texture(img);
        uniforms.photo.value.colorSpace = SRGBColorSpace;
        uniforms.photo.value.needsUpdate = true;
      }
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      const scale = Math.min(
        Math.max(1.7, devicePixelRatio),
        2,
        980 / Math.max(width, height),
      );
      renderer.setSize(
        Math.round(width * scale),
        Math.round(height * scale),
        false,
      );
      uniforms.size.value.set(canvas.width, canvas.height);
      uniforms.scaleUV.value.set(w, h);
      impacts.forEach((v) => (v.z = -99));
      last = -99;
      photo.append(canvas);
    },
    stroke(event) {
      if (!frame) return;
      const box = frame.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width,
        y = 1 - (event.clientY - box.top) / box.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const t = performance.now() / 1000;
      const distance = Math.hypot(
        (x - lastX) * box.width,
        (y - lastY) * box.height,
      );
      const press = event.type === "pointerdown";
      if (!press && (t - last < 0.055 || distance < 9)) return;
      const strength = press
        ? 1.48
        : last < 0
          ? 0.79
          : Math.min(1.14, 0.42 + distance / 130);
      impacts[cursor++ % impacts.length].set(x, y, t, strength);
      last = t;
      lastX = x;
      lastY = y;
    },
    paint(x, y, lift, now) {
      if (!frame) return;
      camera.position.set(x * 0.26, -y * 0.22, 2 - lift * 0.145);
      camera.lookAt(0, 0, 0.07);
      uniforms.clock.value = now / 1000;
      renderer.render(scene, camera);
      return now / 1000 - last < 1.55;
    },
    detach() {
      frame = null;
      canvas.remove();
    },
    dispose() {
      canvas.remove();
      material.dispose();
      plane.dispose();
      uniforms.photo.value?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function bindDepth() {
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let lens,
    active,
    frame,
    previous,
    box,
    pressed = false;
  let x = 0,
    y = 0,
    lift = 0,
    tx = 0,
    ty = 0,
    target = 0;
  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (active) {
      active.removeAttribute("data-near");
      for (const name of [
        "--pose",
        "--shine",
        "--drift",
        "--float",
        "--shade",
        "--depth",
      ])
        active.style.removeProperty(name);
    }
    active = null;
    lens?.detach();
    x = y = lift = tx = ty = target = 0;
  }
  function animate(now) {
    frame = 0;
    if (!active?.isConnected || !motion.matches || document.hidden)
      return clear();
    const dt = Math.max(1, now - previous);
    previous = now;
    const blend = 1 - Math.exp(-dt / 86);
    x += (tx - x) * blend;
    y += (ty - y) * blend;
    lift += (target - lift) * (1 - Math.exp(-dt / 115));
    if (!target && lift < 0.005) return clear();
    const style = active.style;
    const zoom = Math.min(32, box.width * 0.1);
    style.setProperty(
      "--pose",
      `perspective(980px) translate3d(0,${-lift * 5}px,${zoom * lift}px) rotateX(${-y * 8 + lift * 1.4}deg) rotateY(${x * 10}deg)`,
    );
    style.setProperty("--shine", `${x * 50 + 50}% ${y * 50 + 50}%`);
    style.setProperty(
      "--drift",
      `translate3d(${-x * 2.3}%,${-y * 2.3}%,0) scale(${1 + lift * 0.1})`,
    );
    style.setProperty(
      "--float",
      `translate3d(${x * 4}px,${y * 3 - lift * 1.5}px,${3 + lift * 18}px)`,
    );
    style.setProperty(
      "--shade",
      `${-x * 10}px ${lift * 17 + 4 - y * 5}px ${14 + lift * 25}px -10px rgb(3 23 27 / ${0.16 + lift * 0.22})`,
    );
    style.setProperty("--depth", lift.toFixed(3));
    const moving = lens?.paint(x, y, lift, now);
    if (
      moving ||
      Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(lift - target) > 0.002
    )
      frame = requestAnimationFrame(animate);
  }
  function start() {
    if (!frame) {
      previous = performance.now() - 16;
      frame = requestAnimationFrame(animate);
    }
  }
  function leave() {
    if (!active) return;
    box = active.getBoundingClientRect();
    tx = ty = target = 0;
    start();
  }
  function engage(event) {
    if (!motion.matches || (event.pointerType === "touch" && !pressed)) return;
    const slot = event.target.closest?.(".depthSlot");
    if (!slot || (slot.dataset.order && slot.dataset.order !== "0"))
      return leave();
    if (slot !== active) {
      if (active && lift > 0.08) {
        const old = active.querySelector(".card,.category");
        old.animate(
          [
            { transform: getComputedStyle(old).transform },
            { transform: "none" },
          ],
          { duration: 360, easing: "cubic-bezier(.2,.75,.22,1)" },
        );
      }
      clear();
      active = slot;
      box = slot.getBoundingClientRect();
      active.dataset.near = "";
      if (
        location.protocol !== "file:" ||
        slot.querySelector(".depthPhoto img")?.src.startsWith("data:")
      ) {
        try {
          if (lens === undefined) lens = makeLens();
          lens?.attach(slot.querySelector(".depthPhoto"));
        } catch {
          lens?.dispose();
          lens = null;
        }
      }
    }
    box = slot.getBoundingClientRect();
    lens?.stroke(event);
    target = 1;
    tx = 2 * clamp((event.clientX - box.left) / box.width) - 1;
    ty = 2 * clamp((event.clientY - box.top) / box.height) - 1;
    start();
  }
  function down(e) {
    pressed = true;
    engage(e);
  }
  function up(e) {
    pressed = false;
    if (e.pointerType === "touch") leave();
  }
  function reset() {
    pressed = false;
    clear();
  }
  const listeners = {
    pointermove: engage,
    pointerdown: down,
    pointerup: up,
    pointercancel: up,
    blur: reset,
    resize: reset,
    scroll: leave,
    navigate: reset,
    popstate: reset,
  };
  for (const [key, fn] of Object.entries(listeners))
    window.addEventListener(key, fn, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  motion.addEventListener("change", reset);
  return () => {
    reset();
    lens?.dispose();
    document.documentElement.removeEventListener("pointerleave", leave);
    motion.removeEventListener("change", reset);
    for (const [key, fn] of Object.entries(listeners))
      window.removeEventListener(key, fn);
  };
}
