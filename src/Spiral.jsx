import { useEffect, useRef } from "react";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const tau = Math.PI * 2;
const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const vertex = `
varying vec3 P,N;
varying vec2 U;
void main(){
  U=uv; N=normal; P=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const shared = `
varying vec3 P,N;
varying vec2 U;
uniform float dusk,night,lit;
uniform sampler2D fresnel,porthole;
uniform sampler2D study,afterDark,coast,town,coral,rampart,base,lantern;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
`;
const sky = `
void main(){
 vec3 ray=normalize(P-cameraPosition);
 float az=atan(ray.x,ray.z)/6.2831853+.5;
 float u=abs(fract(az*2.)*2.-1.);
 float h=ray.y+.055;
 vec3 clouds=texture2D(coast,vec2(.36+.63*u,.77+max(h,0.)*.26)).rgb;
 vec3 day=mix(vec3(.82,.89,.9),clouds,smoothstep(-.035,.18,h));
 vec3 sunset=mix(vec3(1.,.66,.43),texture2D(coral,vec2(.54+.45*u,.805+max(h,0.)*.19)).rgb,smoothstep(0.,.32,h));
 vec3 sky=mix(day,sunset,dusk);
 vec3 blue=mix(vec3(.14,.23,.34),vec3(.012,.023,.077),smoothstep(-.1,.44,h));
 sky=mix(sky,blue,night);
 vec2 star=ray.xz*410.;
 sky+=night*smoothstep(.1,.35,h)*step(.998,hash(floor(star)))*.56*(1.-smoothstep(.0,.32,length(fract(star)-.5)));
 vec2 uv=vec2(.5+.302*atan(ray.z,ray.x),.898+h*.87);
 vec3 land=texture2D(town,uv).rgb;
 vec3 sea=texture2D(coast,vec2(.683+.155*atan(ray.z,-ray.x),.703+h*.57)).rgb;
 float city=smoothstep(.0,.36,ray.x);
 vec3 shore=mix(sea,land,city);
 shore=mix(shore,vec3(.54,.67,.75),.11);
 float glow=pow(max(0.,dot(ray,normalize(vec3(.36,.068,-1.)))),48.);
 sky+=vec3(1.,.64,.32)*glow*dusk*(1.-night)*.55;
 shore*=mix(vec3(1.),vec3(1.12,.75,.59),dusk);
 vec2 block=uv*vec2(310.,180.);
 float lights=step(.962,hash(floor(block)))*(1.-smoothstep(.0,.42,length(fract(block)-.5)))*city*step(.30,uv.y)*smoothstep(.09,.29,uv.x)*(1.-smoothstep(.68,.84,uv.x));
 shore=mix(shore,shore*vec3(.14,.26,.51)+vec3(.93,.61,.28)*lights*land.r,night);
 // The rear window comes into view behind the gallery as the camera
 // crosses the outer glazing. Keep its horizon aligned with the exterior.
 vec2 windowUV=vec2(.50+.41*ray.x,.52+.66*ray.y);
 vec3 interior=texture2D(porthole,windowUV).rgb;
 interior=mix(interior,interior*vec3(.13,.23,.36)+vec3(.04,.03,.02),night);
 float inside=1.-smoothstep(2.05,5.15,length(cameraPosition.xz));
 gl_FragColor=vec4(mix(mix(shore,sky,smoothstep(-.058,.018,h)),interior,inside),1.);
}`;
const stone = `
void main(){
 vec3 n=normalize(N);
 float t=clamp(P.y/26.,0.,1.);
 // Project three different faces onto the taper. Each source uses its
 // own measured silhouette and vertical perspective. Blend only at grazing angles.
 vec2 dir=normalize(P.xz);
 vec2 a=vec2(-.686,.728), b=vec2(.973,.23), c=vec2(-.286,-.958);
 vec3 weights=pow(max(vec3(0.),vec3(dot(a,dir),dot(b,dir),dot(c,dir))),vec3(3.));
 weights/=dot(weights,vec3(1.));
 float s=dot(dir,vec2(a.y,-a.x));
 float h=dot(dir,vec2(b.y,-b.x));
 float j=dot(dir,vec2(c.y,-c.x));
 vec3 front=texture2D(study,vec2(.672+s*(.083-.028*t),.304+.401*t)).rgb;
 vec3 side=texture2D(rampart,vec2(.524-.034*t+h*(.263-.076*t),.145+.593*t)).rgb;
 float depth=t/(.61+.39*t);
 vec3 back=texture2D(base,vec2(.48+.035*depth+j*(.405-.231*depth),.09+.785*depth)).rgb;
 vec3 paint=front*weights.x+side*weights.y+back*vec3(1.04,1.,.96)*weights.z;
 vec3 flood=texture2D(afterDark,vec2(.53+s*(.038-.013*t),.471+.19*t)).rgb;
 float sun=dot(n,normalize(vec3(.72,.48,.42)));
 float edge=1.-abs(dot(n,normalize(cameraPosition-P)));
 float shade=.72+.38*smoothstep(-.54,.9,sun);
 vec3 color=paint*shade*mix(vec3(1.07,1.11,1.15),vec3(1.23,.83,.63),dusk);
 color=mix(color,flood*(.13+.76*pow(max(0.,sun),2.))+vec3(.032,.062,.1),night);
 color*=.68+.32*smoothstep(0.,2.4,26.-P.y);
 gl_FragColor=vec4(color+.095*edge,1.);
}`;

export function towerTextures(onLoad) {
  const uniforms = {
    dusk: { value: 0 },
    night: { value: 0 },
    lit: { value: 0 },
  };
  const loader = new T.TextureLoader();
  for (const [key, id] of Object.entries({
    study: "study",
    fresnel: "fresnel",
    porthole: "window",
    rampart: "rampart",
    base: "base",
    lantern: "lantern",
    afterDark: "night",
    coast: 91,
    town: 36,
    coral: 11,
  })) {
    const url =
      typeof id === "number"
        ? window.galleDeck?.[id] || "/images/" + id + ".jpg"
        : window.galleTowers?.[id] || "/lighthouse-" + id + ".jpg";
    uniforms[key] = {
      value: loader.load(url, onLoad),
    };
  }
  return uniforms;
}
export function build(scene, uniforms, towerOnly = false) {
  const shader = (fragment) =>
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: shared + fragment,
      uniforms,
    });
  if (!towerOnly) {
    const skyMat = shader(sky);
    skyMat.side = T.BackSide;
    scene.add(new T.Mesh(new T.SphereGeometry(320, 48, 28), skyMat));
  }
  const batches = new Map();
  const metal = (color, shine = 40) =>
    new T.MeshPhongMaterial({
      color,
      shininess: shine,
      specular: 0x9e9384,
      side: T.DoubleSide,
    });
  const wall = shader(stone),
    chalk = shader(`
    void main(){
     float angle=atan(P.x,P.z);
     vec2 uv=vec2(.512+.093*sin(angle),.309+.042*clamp((P.y-28.2)*1.6,-1.,1.));
     vec3 plaster=texture2D(lantern,uv).rgb;
     if(P.y<27.51)plaster=texture2D(lantern,vec2(.50+.29*sin(angle),.207-.101*clamp((27.51-P.y)/1.5,0.,1.))).rgb;
     if(abs(P.y-27.56)<.01)plaster=vec3(.77,.76,.74)*(.87+.13*smoothstep(2.,2.65,length(P.xz)));
     if(P.y>32.)plaster=texture2D(lantern,vec2(.505+.06*P.x,.60+.058*clamp(P.y-32.25,0.,1.2))).rgb;
     float ao=smoothstep(1.95,2.64,length(P.xz));
     float sun=max(0.,dot(normalize(N),normalize(vec3(.72,.48,.42))));
     vec3 day=plaster*(.53+.25*ao+.45*sun);
     vec3 blue=plaster*vec3(.16,.21,.29)+vec3(.76,.47,.20)*exp(-.54*distance(P,vec3(0.,30.62,0.)));
     gl_FragColor=vec4(mix(day,blue,night),1.);
    }`),
    brass = metal(0x936636),
    iron = metal(0x253536),
    enamel = metal(0xd7d7d3, 28);
  const glass = shader(`
    void main(){
      vec3 eye=normalize(cameraPosition-P);
      vec3 refl=reflect(-eye,normalize(N));
      vec3 clouds=texture2D(coast,vec2(.51+.46*refl.x,.68+.27*refl.y)).rgb;
      float pane=fract(atan(P.x,P.z)*1.27323954+.5);
      vec3 realGlass=texture2D(lantern,vec2(.397+.116*pane,.418+.137*U.y)).rgb;
      float fresnel=pow(1.-abs(dot(normalize(N),eye)),3.);
      vec3 reflection=mix(realGlass,clouds,.21+.48*fresnel);
      float opacity=smoothstep(2.35,7.5,length(cameraPosition.xz))*(.87-.66*lit);
      gl_FragColor=vec4(reflection*(1.-.55*night),opacity);
    }`);
  glass.transparent = true;
  glass.depthWrite = false;
  // Project the photographed prisms onto a turned glass profile. Horizontal
  // parallax comes from the curvature, with a separate view through the panes.
  const lens = shader(`
   void main(){
    vec3 eye=normalize(cameraPosition-P);
    vec3 normal=normalize(N);
    vec3 ray=reflect(-eye,normal);
    float y=(30.62-P.y)/.00346+344.;
    float x=154.+P.x/.00346;
    vec2 uv=vec2(abs(x)/430.,1.-y/631.);
    vec3 photo=texture2D(fresnel,uv).rgb;
    vec3 sheen=texture2D(porthole,vec2(.5+.4*ray.x,.5+.4*ray.y),2.).rgb;
    float edge=pow(1.-max(0.,dot(normal,eye)),2.);
    float dist=length(vec2(P.x,P.y-30.62));
    float centre=exp(-dist*5.);
    vec3 day=photo*(.99-.19*edge)+sheen*(.065+.16*edge);
    vec3 flame=vec3(1.,.66,.28)*(photo.r*1.07+.025)+vec3(1.,.81,.46)*centre*.85;
    gl_FragColor=vec4(mix(day,flame,lit),1.);
   }`);
  function add(mat, g) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(g);
  }
  function drum(mat, y, r, h, top = r) {
    add(
      mat,
      new T.CylinderGeometry(top, r, h, 80, 1, true).translate(0, y + h / 2, 0),
    );
  }
  function ring(mat, y, r, t) {
    add(
      mat,
      new T.TorusGeometry(r, t, 8, 80).rotateX(Math.PI / 2).translate(0, y, 0),
    );
  }
  function posts(mat, count, r, y, h, w, depth = w) {
    for (let i = 0; i < count; i++) {
      const a = (tau * (i + 0.5)) / count;
      add(
        mat,
        new T.BoxGeometry(w, h, depth).translate(0, y + h / 2, r).rotateY(a),
      );
    }
  }
  drum(wall, 0, 3.6, 26, 2.57);
  for (let i = 0; i < 4; i++) {
    const r = 2.58 + i * 0.34;
    drum(chalk, 26 + i * 0.39, r, 0.39, r + 0.34);
    ring(chalk, 26.39 + i * 0.39, r + 0.32, 0.083);
  }
  const floor = new T.RingGeometry(0.01, 3.98, 80)
    .rotateX(-Math.PI / 2)
    .translate(0, 27.56, 0);
  add(chalk, floor);
  drum(chalk, 27.05, 3.98, 0.51);
  posts(enamel, 16, 3.64, 27.56, 1.65, 0.038);
  for (const y of [27.96, 28.53, 29.12]) ring(enamel, y, 3.64, 0.022);
  drum(chalk, 27.56, 2.02, 1.91);
  ring(enamel, 29.41, 2.02, 0.061);
  drum(glass, 29.47, 1.957, 2.29);
  posts(enamel, 8, 1.98, 29.47, 2.29, 0.055, 0.054);
  for (const y of [29.52, 31.72, 31.81]) ring(enamel, y, 1.98, 0.043);
  drum(chalk, 31.76, 2.12, 0.17);
  ring(enamel, 31.9, 2.13, 0.044);
  add(
    chalk,
    new T.SphereGeometry(2.04, 64, 24, 0, tau, 0, Math.PI / 2)
      .scale(1, 0.87, 1)
      .translate(0, 31.91, 0),
  );
  drum(chalk, 33.55, 0.79, 0.68, 0.77);
  ring(enamel, 34.2, 0.8, 0.038);
  drum(enamel, 34.22, 0.88, 0.36, 0.08);
  drum(iron, 34.56, 0.046, 1.23, 0.016);
  for (const dx of [-0.83, 0.83])
    add(
      enamel,
      new T.CylinderGeometry(0.012, 0.016, 2.68, 8).translate(dx, 35.1, 0),
    );
  drum(iron, 27.57, 0.52, 1.72);
  drum(iron, 29.29, 0.54, 0.4, 0.45);
  add(
    brass,
    new T.CircleGeometry(0.46, 80).rotateX(-Math.PI / 2).translate(0, 29.69, 0),
  );
  // Silhouette samples in the reference's 430 x 631 coordinate space.
  const profile = [
    [603, 83],
    [584, 104],
    [561, 102],
    [562, 130],
    [525, 120],
    [521, 146],
    [487, 137],
    [486, 166],
    [459, 151],
    [452, 177],
    [421, 162],
    [412, 182],
    [365, 186],
    [311, 178],
    [310, 157],
    [290, 174],
    [272, 153],
    [265, 168],
    [239, 143],
    [235, 165],
    [205, 130],
    [197, 152],
    [168, 112],
    [159, 127],
    [131, 93],
    [123, 103],
    [90, 78],
    [81, 86],
    [61, 55],
    [24, 53],
  ].map(
    ([row, radius]) =>
      new T.Vector2(radius * 0.00346, 30.62 + (344 - row) * 0.00346),
  );
  add(lens, new T.LatheGeometry(profile, 128));
  ring(brass, 29.72, 0.39, 0.028);
  drum(iron, 31.66, 0.23, 0.14);
  for (const [m, gs] of batches) {
    scene.add(new T.Mesh(mergeGeometries(gs), m));
    gs.forEach((g) => g.dispose());
  }
  const sun = new T.DirectionalLight(0xffead0, 2);
  sun.position.set(7, 8, 4);
  const ambient = new T.HemisphereLight(0xdbeaff, 0xc1a890, 1.55);
  const lamp = new T.PointLight(0xffbf64, 0, 11);
  lamp.position.set(0, 30.62, 0);
  scene.add(sun, ambient, lamp);
  if (towerOnly) return;
  // A camera-facing halo, centred on the glass rather than the screen.
  const halo = new T.Mesh(
    new T.PlaneGeometry(14, 14),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;void main(){v=uv-.5;
 vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
 p.xy+=position.xy;
 gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 v;uniform float lit;void main(){
 float d=length(v);
 float a=.65*exp(-8.*d)+.58*exp(-26.*d)+.22*exp(-abs(v.y)*180.-abs(v.x)*8.);
 gl_FragColor=vec4(1.,.65,.27,a*lit*.63*(1.-smoothstep(.32,.5,d)));}`,
    }),
  );
  halo.renderOrder = 3;
  scene.add(halo);
  return (night, lit, camera) => {
    sun.intensity = 2.35 - 2.23 * night;
    ambient.intensity = 1.52 - night * 1.18;
    lamp.intensity = lit * 13;

    halo.position
      .copy(camera.position)
      .sub(lamp.position)
      .setLength(0.7)
      .add(lamp.position);
  };
}

export default function Spiral() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      rail = canvas.closest(".approach");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    } catch {
      return;
    }
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(52, 1, 0.026, 450);
    let disposed = false,
      loaded = 0,
      raf = 0,
      last = 0;
    const theme = () =>
      Number(document.documentElement.dataset.theme === "dark");
    let dark = theme();
    const uniforms = towerTextures(() => {
      loaded++;
      draw();
    });
    const lighting = build(scene, uniforms);
    function draw() {
      if (disposed || loaded < 10) return;
      const p = Number(rail.style.getPropertyValue("--flight"));
      if (motion.matches || p >= 0.91) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const portrait = w / h < 0.96;
      // Centre the photographic lantern first, rise above the gallery, then
      // finish facing the gap between mullions before crossing the glass.
      const q = smooth(0.07, 0.82, p);
      const angle = (q - 1) * tau * 1.12;
      const entry = smooth(0.52, 0.975, p);
      const imageWidth = portrait
        ? Math.max(w * 1.26, h * 0.69)
        : Math.max(0.75 * w, 0.98 * h);
      const initialRange =
        h / (2 * Math.tan((26 * Math.PI) / 180) * imageWidth * 0.022);
      const r =
        Math.sqrt(Math.max(400, initialRange ** 2 - 15.62 ** 2)) * (1 - q) +
        10 * q -
        8.79 * entry;
      const y = 15 + 20 * smooth(0, 0.48, p) - 4.38 * smooth(0.44, 0.78, p);
      const aim = 30.62 - 3.55 * Math.sin(Math.PI * smooth(0.105, 0.756, p));
      const center = 1 - smooth(0.085, 0.42, p);
      camera.setViewOffset(
        w,
        h,
        -w * (portrait ? 0.12 : 0.27) * center,
        h * (portrait ? 0.265 : 0.179) * center,
        w,
        h,
      );
      camera.position.set(r * Math.sin(angle), y, r * Math.cos(angle));
      camera.lookAt(0, aim, 0);
      camera.rotateZ(0.048 * Math.sin(q * tau));
      const night = dark * smooth(0.14, 0.69, p);
      const lit = dark * smooth(0.365, 0.63, p);
      uniforms.dusk.value = dark;
      uniforms.night.value = night;
      uniforms.lit.value = lit;
      lighting(night, lit, camera);
      renderer.render(scene, camera);
      canvas.classList.add("ready");
    }
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.65, Math.sqrt(1450000 / (w * h))),
      );
      renderer.setSize(w, h, false);
      draw();
    }
    function blend(now) {
      raf = 0;
      const diff = theme() - dark;
      dark += Math.sign(diff) * Math.min(Math.abs(diff), (now - last) / 660);
      last = now;
      draw();
      if (dark !== theme()) raf = requestAnimationFrame(blend);
    }
    const observer = new MutationObserver(() => {
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(blend);
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
      attributes: true,
    });
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    rail.addEventListener("approach", draw);
    const lost = () => canvas.classList.remove("ready");
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", resize);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      size.disconnect();
      rail.removeEventListener("approach", draw);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", resize);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      Object.values(uniforms).forEach((u) => u.value.dispose?.());
      renderer.dispose();
    };
  }, []);
  return <canvas className="flight" ref={ref} aria-hidden="true" />;
}
