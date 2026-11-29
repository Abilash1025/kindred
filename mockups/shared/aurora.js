import * as THREE from 'three';

// 3D simplex noise by Ian McEwan / Ashima Arts (MIT).
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform float uScroll;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uD;
uniform float uStrength;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv;
  vec2 p = uv * vec2(uRes.x / uRes.y, 1.0);
  float t = uTime * 0.05;
  float n1 = snoise(vec3(p * 0.9, t + uScroll * 0.6));
  float n2 = snoise(vec3(p * 1.6 + 4.0, t * 1.3));
  float n3 = snoise(vec3(p * 0.6 - 2.0, t * 0.8 - uScroll));
  vec3 col = mix(uA, uB, smoothstep(-0.6, 0.8, n1));
  col = mix(col, uC, smoothstep(0.1, 0.9, n2) * 0.7);
  col = mix(col, uD, smoothstep(0.2, 1.0, n3) * 0.6);
  vec2 m = uMouse * vec2(uRes.x / uRes.y, 1.0);
  float glow = smoothstep(0.55, 0.0, distance(p, m));
  col = mix(col, uB, glow * 0.35);
  float grain = fract(sin(dot(uv * uRes, vec2(12.9898, 78.233))) * 43758.5453) * 0.025;
  gl_FragColor = vec4(mix(vec3(1.0), col, uStrength) - grain, 1.0);
}`;

/**
 * Full-screen pastel aurora. White-dominant: `strength` controls how much colour shows through.
 * @param {HTMLCanvasElement} canvas
 */
export function createAurora(canvas, { colors = ['#FFE3DE', '#FF9E94', '#CDBDFF', '#BFEFDC'], strength = 0.55, animate = true } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  } catch (error) {
    console.error('Kindred aurora: WebGL unavailable, using CSS gradient fallback.', error);
    canvas.style.background = 'radial-gradient(circle at 30% 30%, #ffe3de, #fff 60%)';
    return { setScroll() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  const uniforms = {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uScroll: { value: 0 },
    uA: { value: new THREE.Color(colors[0]) },
    uB: { value: new THREE.Color(colors[1]) },
    uC: { value: new THREE.Color(colors[2]) },
    uD: { value: new THREE.Color(colors[3]) },
    uStrength: { value: strength },
  };

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }',
        fragmentShader: FRAGMENT,
      }),
    ),
  );

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const target = new THREE.Vector2(0.5, 0.5);
  window.addEventListener('pointermove', (e) => target.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight));

  const clock = new THREE.Clock();
  const frame = () => {
    uniforms.uTime.value = animate ? clock.getElapsedTime() : 0;
    uniforms.uMouse.value.lerp(target, 0.05);
    renderer.render(scene, camera);
    if (animate) requestAnimationFrame(frame);
  };
  frame();

  return {
    setScroll(value) {
      uniforms.uScroll.value = value;
      if (!animate) renderer.render(scene, camera);
    },
  };
}
