import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  VideoTexture,
  WebGLRenderer,
} from "three";

// The same tessellated surface carries the opening tide and the visitor's wake.
// Positions are in units of screen height so drops remain round on wide screens.
const vertexShader = `
uniform float clock, aspect, opening;
uniform vec4 drops[8];
varying vec2 st;
varying float heightField;
varying vec2 slope;
void main(){
  st=uv;
  vec2 p=(uv-.5)*vec2(aspect,1.);
  float t=clock*.82;
  float h=0.;
  slope=vec2(0.);
  if(opening>0.){
    float bend=p.y+.14*sin(p.x*3.+t)+.045*cos(p.x*5.-t*1.5);
    float a=11.*bend+1.4*t;
    float b=17.*bend-2.*p.x-t;
    float c=p.y*30.+2.*cos(5.*p.x+t)-t;
    float d=p.x*6.+p.y*4.+t;
    h=.082*sin(a)+.033*sin(b)+.017*sin(c)+.024*sin(d);
    vec2 grad=vec2(.42*cos(p.x*3.+t)-.225*sin(p.x*5.-t*1.5),1.);
    slope=opening*(.082*cos(a)*11.*grad+.033*cos(b)*(17.*grad-vec2(2.,0.))
       +.017*cos(c)*vec2(-10.*sin(5.*p.x+t),30.)+.024*cos(d)*vec2(6.,4.));
    h*=opening;
  }
  for(int i=0;i<8;i++){
    vec4 drop=drops[i];
    float age=clock-drop.z;
    if(age>=0. && age<1.65){
      float r=length((uv-drop.xy)*vec2(aspect,1.));
      float d=r-.32*age;
      float strength=drop.w*exp(-d*d*155.-age*3.3)*smoothstep(0.,.04,age);
      h+=strength*cos(62.*d);
      slope-=strength*(62.*sin(62.*d)+310.*d*cos(62.*d))*(uv-drop.xy)*vec2(aspect,1.)/max(.019,r);
    }
  }
  heightField=h;
  vec3 pos=position;
  pos.z=h;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`;

const fragmentShader = `
varying vec2 st;
varying float heightField;
varying vec2 slope;
uniform float clock,aspect,opening,hasFilm;
uniform vec2 crop,offset;
uniform sampler2D film;
void main(){
  vec2 p=(st-.5)*vec2(aspect,1.);
  vec3 n=normalize(vec3(-slope,1.));
  vec3 reflected=reflect(vec3(0.,0.,-1.),n);
  float shine=dot(reflected,normalize(vec3(.52,.76,.5)));
  float rim=pow(1.-abs(n.z),2.);
  vec3 gold=vec3(1.,.78,.48);
  if(opening>0.){
    float sky=reflected.y*.5+.5;
    vec3 color=mix(vec3(.012,.076,.108),vec3(.055,.35,.38),pow(sky,2.));
    color+=vec3(.08,.24,.21)*smoothstep(.7,1.,sky);
    color+=gold*(.39*pow(max(0.,shine),16.)+.48*pow(max(0.,shine),95.));
    color+=vec3(.25,.52,.54)*pow(max(0.,-reflected.x),9.)+gold*rim*.38;
    // Broad pearl reflection with a narrow gold highlight on the wave crest.
    float strip=reflected.x*.58+reflected.y*.82+.08*sin(4.*p.x+clock);
    color+=vec3(.24,.47,.48)*exp(-48.*pow(abs(strip-.51),2.));
    color+=gold*.68*exp(-1700.*pow(abs(strip-.62),2.));
    color*=.53+.47*smoothstep(.06,.53,length(p));
    float edge=st.y-opening*1.55+.26+heightField*.68+.068*sin(8.*st.x+clock*2.);
    float alpha=1.-smoothstep(-.035,.05,edge);
    color+=gold*.6*exp(-95.*abs(edge+.023));
    gl_FragColor=vec4(color,alpha);
  }else{
    float power=clamp(length(n.xy)*2.8,0.,1.);
    vec3 color=gold;
    float alpha=.25*power;
    if(hasFilm>.5 && power>.005){
      color=texture2D(film,clamp((st+n.xy*.022)*crop+offset,.001,.999)).rgb;
      alpha=power;
    }
    color+=gold*(.4*pow(max(0.,shine),9.)+.16*max(n.y,0.));
    gl_FragColor=vec4(color,alpha);
  }
}`;

export function waterSurface(canvas) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return null;
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: false,
  });
  const camera = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 4);
  camera.position.z = 2;
  const scene = new Scene();
  const drops = Array.from({ length: 8 }, () => new Vector4(0, 0, -50, 0));
  const uniforms = {
    clock: { value: 0 },
    aspect: { value: 1 },
    opening: { value: 1 },
    drops: { value: drops },
    film: { value: null },
    hasFilm: { value: 0 },
    crop: { value: new Vector2(1, 1) },
    offset: { value: new Vector2() },
  };
  const geometry = new PlaneGeometry(1, 1, 174, 122);
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  });
  scene.add(new Mesh(geometry, material));
  let cursor = 0,
    texture;
  return {
    resize(w, h) {
      const scale = Math.min(1.35, Math.sqrt(1150000 / (w * h)));
      renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
      uniforms.aspect.value = w / h;
    },
    drop(x, y, t, force) {
      drops[cursor++ % drops.length].set(x, 1 - y, t, force);
    },
    draw(clock, opening, video) {
      uniforms.clock.value = clock;
      uniforms.opening.value = opening;
      uniforms.hasFilm.value = 0;
      // Local file origins cannot be used as video textures in every browser.
      if (!opening && video?.videoWidth && location.protocol !== "file:") {
        if (texture?.image !== video) {
          texture?.dispose();
          texture = new VideoTexture(video);
          uniforms.film.value = texture;
        }
        const ratio =
          (uniforms.aspect.value * video.videoHeight) / video.videoWidth;
        const x = Math.min(1, ratio),
          y = Math.min(1, 1 / ratio);
        const sunset = video.classList.contains("sunset");
        uniforms.crop.value.set(x, y);
        uniforms.offset.value.set(
          (1 - x) * (sunset ? (innerWidth <= 900 ? 0.79 : 0.68) : 0.5),
          (1 - y) * (sunset ? 0.48 : 0.5),
        );
        uniforms.hasFilm.value = 1;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      texture?.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
