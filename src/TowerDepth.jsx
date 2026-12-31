import { useEffect, useRef } from "react";
import {
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
} from "three";

const smooth = (v) => {
  const n = Math.max(0, Math.min(1, v));
  return n * n * (3 - 2 * n);
};

// Give the foreground, tower and distant sky independent depths. Project
// each vertex back along its original ray so both lanterns remain aligned.
function relief() {
  const geo = new PlaneGeometry(1.36, 1, 160, 110);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i),
      v = 1 - uv.getY(i);
    const x = Math.abs(u - 0.5),
      radius =
        0.035 + 0.023 * v + 0.014 * Math.exp(-((v - 0.285) ** 2) / 0.0009);
    const tower =
      smooth((radius + 0.03 - x) / 0.036) *
      smooth((v - 0.15) / 0.06) *
      smooth((0.88 - v) / 0.09);
    const terrain = smooth((v - 0.53) / 0.49);
    const z =
      0.24 * tower +
      0.12 * terrain * (1 - tower) +
      0.22 * smooth((v - 0.78) / 0.22);
    const projection = 1 - z / 2;
    pos.setXYZ(i, pos.getX(i) * projection, pos.getY(i) * projection, z);
  }
  return geo;
}

export default function TowerDepth() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      host = canvas.closest(".towerPair");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const images = [...host.querySelectorAll("img")];
    let disposed = false,
      visible = false,
      initialized = false,
      frame = 0;
    let renderer, geo, material, scene, camera, textures;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      previous = 0,
      clock = 0;
    function draw(time) {
      frame = 0;
      if (!visible || !renderer || document.hidden || disposed) return;
      const still = host.dataset.paused === "true" || reduced.matches;
      const dt = Math.min(60, time - previous);
      previous = time;
      if (!still) {
        clock += dt * 0.00019;
        const k = 1 - Math.exp(-dt / 150);
        x += (tx - x) * k;
        y += (ty - y) * k;
      }
      const night = document.documentElement.dataset.theme === "dark";
      material.map = textures[+night];
      camera.position.set(
        0.054 * Math.sin(clock) + x * 0.108,
        y * 0.058 + 0.018 * Math.sin(clock * 0.72),
        1.91 - 0.035 * Math.sin(clock * 0.67),
      );
      camera.lookAt(0, 0, 0.21);
      renderer.render(scene, camera);
      canvas.style.opacity = "1";
      if (!still) frame = requestAnimationFrame(draw);
    }
    function wake() {
      if (!frame && visible && renderer) frame = requestAnimationFrame(draw);
    }
    function resize() {
      if (!renderer) return;
      renderer.setSize(
        Math.max(1, canvas.clientWidth),
        Math.max(1, canvas.clientHeight),
        false,
      );
      wake();
    }
    async function init() {
      if (initialized || reduced.matches) return;
      initialized = true;
      try {
        await Promise.all(images.map((i) => i.decode()));
        if (disposed) return;
        const gl = canvas.getContext("webgl2", {
          alpha: true,
          antialias: true,
        });
        if (!gl) return;
        renderer = new WebGLRenderer({ canvas, context: gl, alpha: true });
        renderer.setPixelRatio(Math.max(1.25, Math.min(2, devicePixelRatio)));
        geo = relief();
        scene = new Scene();
        camera = new PerspectiveCamera(
          (2 * Math.atan(0.25) * 180) / Math.PI,
          1.36,
          0.1,
          8,
        );
        textures = images.map((img, i) => {
          const tex = new Texture(img);
          tex.colorSpace = SRGBColorSpace;
          const [w, h, left, top] = i
            ? [1.1195, 2.03, 0.0935, 0.355]
            : [2.0735, 1.88, 0.516, 0.5528];
          tex.repeat.set(1 / w, 1 / h);
          tex.offset.set(left / w, 1 - (top + 1) / h);
          tex.needsUpdate = true;
          renderer.initTexture(tex);
          return tex;
        });
        material = new MeshBasicMaterial({ map: textures[0] });
        scene.add(new Mesh(geo, material));
        resize();
      } catch {
        canvas.style.opacity = "0";
        renderer?.dispose();
        renderer = null;
      }
    }
    function sync(records = []) {
      visible =
        intersecting &&
        host.getAttribute("aria-hidden") === "false" &&
        !reduced.matches;
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.style.opacity = "0";
        return;
      }
      init();
      // Draw the new light before the browser takes the theme snapshot.
      if (
        renderer &&
        Array.isArray(records) &&
        records.some((r) => r.attributeName === "data-theme")
      ) {
        cancelAnimationFrame(frame);
        draw(performance.now());
      } else wake();
    }
    let intersecting = false;
    const observer = new IntersectionObserver(([e]) => {
      intersecting = e.isIntersecting;
      sync();
    });
    observer.observe(host);
    const changes = new MutationObserver(sync);
    changes.observe(host, {
      attributes: true,
      attributeFilter: ["data-paused", "aria-hidden"],
    });
    changes.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    function move(e) {
      const r = host.getBoundingClientRect();
      tx = (2 * (e.clientX - r.left)) / r.width - 1;
      ty = 1 - (2 * (e.clientY - r.top)) / r.height;
    }
    function reset() {
      tx = ty = 0;
    }
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", wake);
    reduced.addEventListener("change", sync);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", wake);
      reduced.removeEventListener("change", sync);
      observer.disconnect();
      changes.disconnect();
      resizeObserver.disconnect();
      geo?.dispose();
      textures?.forEach((tex) => tex.dispose());
      material?.dispose();
      renderer?.dispose();
    };
  }, []);
  return <canvas className="towerDepth" aria-hidden="true" ref={ref} />;
}
