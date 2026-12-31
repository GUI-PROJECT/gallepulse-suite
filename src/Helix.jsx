import { useEffect, useRef } from "react";
import {
  BufferGeometry,
  BoxGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  Points,
  PointsMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";

// The treads and particles share the photographs' quarter-turn pitch.
export default function Helix() {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current,
      stage = el.parentElement,
      deck = stage.querySelector(".categories");
    const gl = el.getContext("webgl2", { alpha: true, antialias: true });
    if (!gl) return;
    const renderer = new WebGLRenderer({
      canvas: el,
      context: gl,
      alpha: true,
    });
    const scene = new Scene(),
      camera = new PerspectiveCamera(37, 1, 0.1, 30);
    camera.position.z = 5;
    const steps = new InstancedMesh(
      new BoxGeometry(0.92, 0.025, 0.35),
      new MeshBasicMaterial({
        color: 0x96dbd6,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
      104,
    );
    const matrix = new Object3D();
    for (let i = 0; i < 104; i++) {
      matrix.rotation.y = i * 0.129;
      matrix.position.y = (i - 52) * 0.041;
      matrix.updateMatrix();
      steps.setMatrixAt(i, matrix.matrix);
    }
    scene.add(steps);
    const dust = [];
    for (let i = 1; i <= 740; i++) {
      const a = i * 2.39996,
        r = 0.62 + 1.88 * ((i * 0.618) % 1);
      dust.push(
        new Vector3(
          Math.sin(a) * r,
          (((i * 0.754877) % 1) - 0.5) * 3.85,
          Math.cos(a) * r,
        ),
      );
    }
    const particles = new Points(
      new BufferGeometry().setFromPoints(dust),
      new PointsMaterial({
        size: 0.012,
        color: 0xcdebe7,
        opacity: 0.46,
        transparent: true,
        depthWrite: false,
      }),
    );
    scene.add(particles);
    let raf,
      until = 0,
      active = false;
    const style = getComputedStyle(deck);
    function draw() {
      raf = 0;
      if (!active) return;
      const read = (name) => parseFloat(style.getPropertyValue(name)) || 0;
      const phase =
        read("--turn") - read("--pull") * 1.55 - read("--entry") * 1.45;
      steps.rotation.y = (-phase * Math.PI) / 2;
      particles.rotation.y = -phase * 0.25;
      particles.rotation.z = phase * 0.045;
      renderer.render(scene, camera);
      if (performance.now() < until) raf = requestAnimationFrame(draw);
    }
    function wake() {
      until = performance.now() + 85;
      if (active && !raf) raf = requestAnimationFrame(draw);
    }
    const io = new IntersectionObserver(([e]) => {
      active = e.isIntersecting;
      wake();
    });
    io.observe(stage);
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(1.45, devicePixelRatio, Math.sqrt(940000 / (w * h))),
      );
      renderer.setSize(w, h, false);
      wake();
    });
    ro.observe(el);
    const mo = new MutationObserver(wake);
    mo.observe(deck, { attributes: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();

      scene.children.forEach((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry.dispose();
        o.material.dispose();
      });
      renderer.dispose();
    };
  }, []);
  return <canvas className="spiralGuide" aria-hidden="true" ref={canvas} />;
}
