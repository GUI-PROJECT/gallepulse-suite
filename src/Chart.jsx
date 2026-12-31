import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  OrthographicCamera,
  Scene,
  Mesh,
  MeshBasicMaterial,
  WebGLRenderer,
} from "three";
import { build, towerTextures } from "./Spiral";
import "./signal.css";

const framing = (w, h) => Math.max(w / h < 0.96 ? 27 : 20.6, (6 * h) / w);
const mark = location.protocol === "file:" ? "./mark.svg" : "/mark.svg";
let studio;
function makeStudio() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  const scene = new Scene(),
    camera = new OrthographicCamera(-3, 3, 3, -3, 0.1, 110);
  const textures = towerTextures();
  build(scene, textures, true);
  const level = { value: -1 };
  const ink = new MeshBasicMaterial({
    wireframe: true,
    color: 0xafe6e4,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  // Use the flight geometry in world metres. The same travelling crest
  // cuts through both the photographic shaders and the painted railings.
  for (const mesh of [...scene.children]) {
    if (!mesh.isMesh) continue;
    scene.add(new Mesh(mesh.geometry, ink));
    mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.fillLevel = level;
      shader.vertexShader =
        "varying vec3 towerPoint;\n" +
        shader.vertexShader.replace(
          /void main\s*\(\s*\)\s*\{/,
          "void main(){ towerPoint=position;",
        );
      shader.fragmentShader =
        "varying vec3 towerPoint; uniform float fillLevel;\n" +
        shader.fragmentShader.replace(
          /}\s*$/,
          `
        float crestDepth=fillLevel-towerPoint.y+.48*sin(1.4*towerPoint.x-fillLevel*.7)+.31*cos(1.2*towerPoint.z+fillLevel*.6);
        if(crestDepth<0.) discard;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.08,.8,.85),.8*(1.-smoothstep(.05,1.65,crestDepth)));
        gl_FragColor.rgb+=vec3(.7,.98,1.)*exp(-crestDepth*8.);
      }`,
        );
    };
  }
  return { renderer, scene, camera, level, ink, textures };
}

export default function Chart({ route = false }) {
  const sheet = useRef(null),
    counter = useRef(null);
  useLayoutEffect(() => {
    const root = sheet.current;
    const duration = route ? 620 : 2040;
    let frame, view, landing;
    const stage = root.parentElement;
    const smooth = (v) => {
      const u = Math.min(1, Math.max(0, v));
      return u * u * (3 - 2 * u);
    };
    try {
      studio ??= makeStudio();
      view = studio;
      root.prepend(view.renderer.domElement);
    } catch {
      root.classList.add("noGl");
    }
    function measure() {
      if (landing) {
        const { photo, reel } = landing;
        reel.style.removeProperty("transform");
        const bounds = photo.getBoundingClientRect();
        // The lantern centre and balcony span in the original 1920px photograph.
        landing.x = bounds.left + (bounds.width * 322) / 480;
        landing.y = bounds.top + (bounds.height * 170) / 720;
        landing.unit = (bounds.width * 336) / 1920 / 7.96;
        reel.style.transformOrigin = landing.x + "px " + landing.y + "px";
      }
      if (!view) return;
      const { camera, renderer } = view;
      const w = root.clientWidth,
        h = root.clientHeight;
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.55, Math.sqrt(870000 / (w * h))),
      );
      renderer.setSize(w, h, false);
      const half = framing(w, h);
      camera.left = (-half * w) / h;
      camera.right = -camera.left;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
    }
    measure();
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const progress = t * t * (3 - 2 * t);
      root.style.setProperty("--level", progress);
      counter.current.textContent =
        String(Math.floor(100 * progress)).padStart(2, "0") + "%";
      if (view) {
        const { camera, renderer, scene, level, ink, textures } = view;
        level.value = -1 + 38.5 * progress;
        ink.opacity = 0.15 * (1 - progress);
        textures.lit.value = Math.max(0, (progress - 0.8) * 5);
        const angle = 1.08 - progress * 1.33;
        camera.position.set(
          46 * Math.sin(angle),
          29 - progress * 7,
          46 * Math.cos(angle),
        );
        camera.lookAt(0, 18, 0);
        renderer.render(scene, camera);
      }
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    // Move the camera around the filled model until its projected
    // lantern coincides with the responsive crop. During the overlap both
    // the model and the photograph follow the same optical centre.
    function land(now) {
      const { x, y, unit, reel, start: began, finish } = landing;
      const t = Math.max(0, Math.min(1, (now - began) / 1280));
      const move = smooth(t / 0.72);
      const zoom = 1 + 0.065 * (1 - smooth((t - 0.5) / 0.5));
      const backdrop = smooth((t - 0.65) / 0.28);
      const blend = smooth((t - 0.74) / 0.26);
      const width = root.clientWidth,
        height = root.clientHeight;
      const first = height / (2 * framing(width, height));
      const px = first + (unit * zoom - first) * move;
      const pitch = Math.atan2(4, 46) - move * 0.39;
      const angle = -0.25 - 0.505 * move;
      const cx = width / 2 + (x - width / 2) * move;
      const initialY = height / 2 - 12.62 * first * Math.cos(Math.atan2(4, 46));
      const cy = initialY + (y - initialY) * move;
      reel.style.transform =
        "translate3d(" +
        (cx - x) +
        "px," +
        (cy - y) +
        "px,0) scale(" +
        zoom +
        ")";
      stage.style.setProperty("--backdrop", 1 - backdrop);
      stage.style.setProperty("--model", 1 - blend);
      // Let the lower masonry blend behind the title before the lantern.
      stage.style.setProperty("--foot", 1 - smooth((t - 0.6) / 0.18));
      if (t > 0.68) document.documentElement.classList.remove("arriving");
      if (view) {
        const { camera, renderer, scene, textures } = view;
        camera.left = -cx / px;
        camera.right = (width - cx) / px;
        camera.top = cy / px + 12.62 * Math.cos(pitch);
        camera.bottom = camera.top - height / px;
        camera.updateProjectionMatrix();
        camera.position.set(
          46 * Math.sin(angle),
          18 + 46 * Math.tan(pitch),
          46 * Math.cos(angle),
        );
        camera.lookAt(0, 18, 0);
        textures.lit.value = 1 - move;
        renderer.render(scene, camera);
      }
      if (t < 1) frame = requestAnimationFrame(land);
      else finish();
    }
    function dock({ detail }) {
      cancelAnimationFrame(frame);
      tick(start + duration);
      landing = {
        ...detail,
        reel: detail.photo.parentElement,
        start: performance.now(),
      };
      measure();
      frame = requestAnimationFrame(land);
    }
    if (!route) stage.addEventListener("dock", dock);
    tick(start);
    window.addEventListener("resize", measure);
    return () => {
      stage.removeEventListener("dock", dock);
      if (landing) {
        landing.reel.style.removeProperty("transform");
        landing.reel.style.removeProperty("transform-origin");
      }
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      if (view?.renderer.domElement.parentNode === root)
        view.renderer.domElement.remove();
    };
  }, [route]);
  return (
    <div
      ref={sheet}
      className={"chartSheet signalSheet" + (route ? " crossing" : "")}
      aria-hidden="true"
    >
      <div className="signalGrid" />
      <div className="signalLockup">
        <div className="signalIcon">
          {[0, 1, 2].map((i) => (
            <img key={i} src={mark} alt="" />
          ))}
        </div>
        <strong>GallePulse</strong>
        <div className="signalMeter">
          Loading <span ref={counter} />
        </div>
        <i />
      </div>
    </div>
  );
}

let active;
export function passage(commit) {
  if (
    matchMedia("(prefers-reduced-motion:reduce)").matches ||
    document.hidden
  ) {
    commit();
    return;
  }
  active?.();
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node);
  flushSync(() => root.render(<Chart route />));
  let switched = false;
  const change = () => {
    if (!switched) {
      switched = true;
      commit();
    }
  };
  const swap = setTimeout(change, 290);
  const done = setTimeout(cleanup, 730);
  function skip(e) {
    if (e.key === "Escape") {
      change();
      cleanup();
    }
  }
  function cleanup() {
    clearTimeout(swap);
    clearTimeout(done);
    document.removeEventListener("keydown", skip);
    window.removeEventListener("popstate", cleanup);
    root.unmount();
    node.remove();
    active = null;
  }
  active = cleanup;
  document.addEventListener("keydown", skip);
  window.addEventListener("popstate", cleanup);
}
