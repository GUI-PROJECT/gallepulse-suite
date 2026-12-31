import { useEffect, useRef, useState } from "react";

// Only request a clip when its scene is selected. Preserve the still if playback fails.
export function Film({ source, active, running, name }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (active && video.readyState > 0) video.currentTime = 0;
  }, [active]);
  useEffect(() => {
    const video = ref.current;
    if (!active || !running) return;
    const area = video.closest(".scenery").getBoundingClientRect();
    if (area.bottom < area.height * 0.55) return;
    if (!video.hasAttribute("src")) video.src = source;
    if (video.ended) video.currentTime = 0;
    video.play().catch((error) => {
      if (error.name !== "AbortError") setReady(false);
    });
    return () => video.pause();
  }, [source, active, running]);
  return (
    <video
      ref={ref}
      muted
      playsInline
      disablePictureInPicture
      aria-hidden="true"
      preload="none"
      onPlaying={() => setReady(true)}
      onError={() => setReady(false)}
      className={"film " + name + (ready ? " on" : "")}
    />
  );
}

// One small WebGL surface follows the active button. No full-window render loop.
function lens(canvas) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
  });
  if (!gl) return;
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }
  shader(
    gl.VERTEX_SHADER,
    `
 attribute vec2 p;
 varying vec2 uv;
 void main(){ uv=p*.5+.5;gl_Position=vec4(p,0.,1.); }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `
 precision mediump float;
 varying vec2 uv;
 uniform vec2 focus;
 uniform float aspect,elapsed;
 void main(){
   vec2 delta=(uv-focus)*vec2(aspect,1.);
   float r=length(delta);
   float t=elapsed;
   float wave=sin(14.*r-9.*t)*exp(-3.*abs(r-t*1.45));
   float band=uv.y+.11*sin(uv.x*6.+t*2.)+.09*wave;
   float line=exp(-35.*abs(band-.72));
   float light=exp(-2.8*r)*.30 + line*.19 + max(0.,wave)*.15;
   gl_FragColor=vec4(1.,.94,.81,light*min(1.,t*9.));
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (key) => gl.getUniformLocation(program, key);
  const focus = uniform("focus"),
    aspect = uniform("aspect"),
    elapsed = uniform("elapsed");
  return (x, y, time) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(focus, x, 1 - y);
    gl.uniform1f(aspect, canvas.width / canvas.height);
    gl.uniform1f(elapsed, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function useLiquid() {
  useEffect(() => {
    const motion = matchMedia(
      "(prefers-reduced-motion: no-preference) and (hover:hover)",
    );
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "liquidLight";
    let current, draw, frame, start, x, y, px, py, previous;
    const controls =
      ".pill,.circle,.save,.mode,.saved,.tabs button,.scenePicker button,.storyNav button,.stop button,.playScene,.textlink,.back,nav>a,.explorer>button,.suggest a";
    const stop = () => {
      cancelAnimationFrame(frame);
      canvas.remove();
      if (current) {
        for (const prop of ["--tilt", "--glow-x", "--glow-y"])
          current.style.removeProperty(prop);
        current.classList.remove("flowing");
      }
      current = null;
    };
    const paint = (now) => {
      if (!current?.isConnected || document.hidden) return stop();
      const t = Math.max(0, (now - start) / 1000);
      // Ease toward the pointer using elapsed time, independent of frame rate.
      const mix = 1 - Math.exp(-Math.max(1, now - previous) / 80);
      previous = now;
      px += (x - px) * mix;
      py += (y - py) * mix;
      const angle = 12;
      const style = current.style;
      style.setProperty("--glow-x", px * 100 + "%");
      style.setProperty("--glow-y", py * 100 + "%");
      style.setProperty(
        "--tilt",
        "perspective(740px) rotateX(" +
          (0.5 - py) * angle +
          "deg) rotateY(" +
          (px - 0.5) * angle +
          "deg) translate3d(" +
          (px - 0.5) * 6 +
          "px," +
          (py - 0.5) * 5 +
          "px,0)",
      );
      if (canvas.parentNode) draw(px, py, t);
      if (
        (canvas.parentNode && t < 2.5) ||
        Math.abs(x - px) + Math.abs(y - py) > 0.002
      )
        frame = requestAnimationFrame(paint);
      else frame = 0;
    };
    const move = (e) => {
      if (!motion.matches || e.pointerType === "touch") return;
      const target = e.target.closest?.(controls);
      if (target !== current) {
        stop();
        if (!target) return;
        current = target;
        target.classList.add("flowing");
        px = py = 0.5;
        start = previous = performance.now();
        frame = 0;
        if (target.matches(".pill,.circle")) {
          draw ??= lens(canvas);
          if (draw) {
            canvas.width = target.offsetWidth * 2;
            canvas.height = target.offsetHeight * 2;
            target.append(canvas);
          }
        }
      }
      if (!target) return;
      const rect = target.getBoundingClientRect();
      x = (e.clientX - rect.left) / rect.width;
      y = (e.clientY - rect.top) / rect.height;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    function press(event) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const el = event.target.closest?.(controls);
      if (!el) return;
      el.animate(
        [
          { scale: "1 1" },
          { scale: "1.055 .90", offset: 0.22 },
          { scale: ".98 1.055", offset: 0.52 },
          { scale: "1 1" },
        ],
        { duration: 480, easing: "cubic-bezier(.17,.76,.36,1)" },
      );
      if (el === current && canvas.parentNode) {
        start = performance.now();
        if (!frame) frame = requestAnimationFrame(paint);
      }
    }
    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", stop);
    motion.addEventListener("change", stop);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", press);
      document.documentElement.removeEventListener("pointerleave", stop);
      motion.removeEventListener("change", stop);
      window.removeEventListener("blur", stop);
    };
  }, []);
}
