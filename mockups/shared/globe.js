import * as THREE from 'three';

const DEG = Math.PI / 180;

const CITIES = {
  kyoto: [35.01, 135.77],
  lisbon: [38.72, -9.14],
  nairobi: [-1.29, 36.82],
  toronto: [43.65, -79.38],
  oaxaca: [17.07, -96.72],
  reykjavik: [64.15, -21.94],
  chennai: [13.08, 80.27],
  tbilisi: [41.72, 44.78],
  saoPaulo: [-23.55, -46.63],
  sydney: [-33.87, 151.21],
  seoul: [37.57, 126.98],
  lagos: [6.52, 3.38],
  helsinki: [60.17, 24.94],
};

export const ROUTES = [
  { from: 'kyoto', to: 'lisbon', label: 'Kyoto → Lisbon', msg: '“You made my morning softer.”' },
  { from: 'nairobi', to: 'toronto', label: 'Nairobi → Toronto', msg: '“I needed exactly this today.”' },
  { from: 'chennai', to: 'reykjavik', label: 'Chennai → Reykjavík', msg: '“Your city sounds like a dream.”' },
  { from: 'saoPaulo', to: 'tbilisi', label: 'São Paulo → Tbilisi', msg: '“Thank you, stranger.”' },
  { from: 'sydney', to: 'oaxaca', label: 'Sydney → Oaxaca', msg: '“I read it twice. Then once more.”' },
  { from: 'lagos', to: 'seoul', label: 'Lagos → Seoul', msg: '“You are not as alone as it feels.”' },
  { from: 'helsinki', to: 'chennai', label: 'Helsinki → Chennai', msg: '“Rest is not giving up.”' },
];

/** Rough continent silhouettes as [lat, lon, angular radius] circles; good enough for a dotted globe. */
const LAND = [
  [50, -100, 20], [40, -95, 15], [60, -120, 15], [65, -150, 10], [30, -100, 10], [20, -100, 8], [15, -88, 5],
  [70, -85, 12], [58, -72, 10], [72, -40, 10], [-10, -60, 15], [-25, -60, 12], [-40, -68, 8], [5, -68, 8],
  [-7, -40, 7], [50, 10, 12], [45, 0, 7], [60, 22, 9], [40, -4, 6], [42, 13, 4], [64, 14, 6], [54, -3, 4],
  [10, 20, 18], [-5, 25, 15], [-20, 25, 12], [25, 10, 14], [28, 30, 8], [6, -2, 9], [-30, 25, 7], [-19, 47, 4],
  [55, 90, 22], [62, 120, 18], [45, 70, 15], [35, 105, 15], [24, 79, 10], [15, 104, 8], [35, 45, 10],
  [24, 48, 8], [65, 150, 12], [37, 138, 4], [36, 128, 3], [-2, 114, 8], [-5, 140, 6], [-25, 134, 15],
  [-34, 146, 6], [-42, 172, 4],
].map(([lat, lon, r]) => ({ v: latLonToVec(lat, lon, 1), cos: Math.cos(r * DEG) }));

function latLonToVec(lat, lon, radius) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function isLand(unit) {
  return LAND.some((blob) => unit.dot(blob.v) > blob.cos);
}

function dotTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export const DEFAULT_PALETTE = {
  land: '#7A1E48',
  landAlt: '#C2537F',
  spark: '#E8A33D',
  sea: '#EBC9D7',
  arc: '#E8A33D',
  ghost: '#7A1E48',
  glow: '#E58AAE',
  marker: '#7A1E48',
  occluder: '#ffffff',
};

function buildDots(texture, palette) {
  const count = 16000;
  const land = { pos: [], col: [] };
  const sea = { pos: [] };
  const berry = new THREE.Color(palette.land);
  const rose = new THREE.Color(palette.landAlt);
  const gold = new THREE.Color(palette.spark);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const p = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
    if (isLand(p)) {
      land.pos.push(p.x, p.y, p.z);
      const c = Math.random() < 0.04 ? gold : berry.clone().lerp(rose, Math.random() * 0.6);
      land.col.push(c.r, c.g, c.b);
    } else if (i % 5 === 0) {
      sea.pos.push(p.x, p.y, p.z);
    }
  }

  const landGeo = new THREE.BufferGeometry();
  landGeo.setAttribute('position', new THREE.Float32BufferAttribute(land.pos, 3));
  landGeo.setAttribute('color', new THREE.Float32BufferAttribute(land.col, 3));
  const landPoints = new THREE.Points(
    landGeo,
    new THREE.PointsMaterial({ size: 0.021, map: texture, vertexColors: true, transparent: true, alphaTest: 0.4 }),
  );

  const seaGeo = new THREE.BufferGeometry();
  seaGeo.setAttribute('position', new THREE.Float32BufferAttribute(sea.pos, 3));
  const seaPoints = new THREE.Points(
    seaGeo,
    new THREE.PointsMaterial({ size: 0.013, map: texture, color: palette.sea, transparent: true, alphaTest: 0.4 }),
  );

  return [landPoints, seaPoints];
}

function buildAtmosphere(palette) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 64, 64),
    new THREE.ShaderMaterial({
      uniforms: { glowColor: { value: new THREE.Color(palette.glow) } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 glowColor;
        varying vec3 vNormal;
        void main() {
          float rim = 1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0)));
          gl_FragColor = vec4(glowColor, pow(rim, 4.0) * 0.55);
        }`,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    }),
  );
}

function buildArc(route, index, palette) {
  const start = latLonToVec(...CITIES[route.from], 1.002);
  const end = latLonToVec(...CITIES[route.to], 1.002);
  const lift = 1 + start.distanceTo(end) * 0.42;
  const mid = start.clone().add(end).normalize().multiplyScalar(lift);
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const segments = 96;
  const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(segments));

  const ghost = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color: palette.ghost, transparent: true, opacity: 0.12 }),
  );
  const live = new THREE.Line(
    geometry.clone(),
    new THREE.LineBasicMaterial({ color: palette.arc, transparent: true, opacity: 0.95 }),
  );
  live.geometry.setDrawRange(0, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 16), new THREE.MeshBasicMaterial({ color: palette.arc }));

  return { route, curve, ghost, live, head, segments, phase: index / ROUTES.length };
}

function buildMarker(lat, lon, palette) {
  const position = latLonToVec(lat, lon, 1.004);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.018, 0.028, 32),
    new THREE.MeshBasicMaterial({ color: palette.marker, side: THREE.DoubleSide, transparent: true }),
  );
  ring.position.copy(position);
  ring.lookAt(position.clone().multiplyScalar(2));
  return ring;
}

/**
 * Mounts the dotted globe on a canvas. Returns controls for scroll-linked rotation and cleanup.
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion?: boolean, palette?: Partial<typeof DEFAULT_PALETTE> }} options
 */
export function createGlobe(canvas, { reducedMotion = false, palette: paletteOverrides = {} } = {}) {
  const palette = { ...DEFAULT_PALETTE, ...paletteOverrides };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (error) {
    console.error('Kindred globe: WebGL is unavailable, showing static fallback.', error);
    canvas.replaceWith(Object.assign(document.createElement('div'), { className: 'globe-fallback' }));
    return { setScroll() {}, setZoom() {}, dispose() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 4.4);

  const world = new THREE.Group();
  world.rotation.x = 0.32;
  scene.add(world);

  const texture = dotTexture();
  const occluder = new THREE.Mesh(
    new THREE.SphereGeometry(0.985, 64, 64),
    new THREE.MeshBasicMaterial({ color: palette.occluder, transparent: true, opacity: 0.88 }),
  );
  world.add(occluder, ...buildDots(texture, palette));
  scene.add(buildAtmosphere(palette));

  const arcs = ROUTES.map((route, i) => buildArc(route, i, palette));
  arcs.forEach((arc) => world.add(arc.ghost, arc.live, arc.head));
  const markers = Object.values(CITIES).map(([lat, lon]) => buildMarker(lat, lon, palette));
  world.add(...markers);

  let spin = 0;
  let velocity = 0;
  let scrollTurn = 0;
  let dragging = false;
  let lastX = 0;
  let visible = true;
  let zoom = 1;

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    velocity = (event.clientX - lastX) * 0.0009;
    spin += (event.clientX - lastX) * 0.005;
    lastX = event.clientX;
  });
  const release = () => (dragging = false);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = (w / h < 1 ? 6.2 : 5.3) * zoom;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  io.observe(canvas);

  const cycle = 4.2;
  const clock = new THREE.Clock();
  let frame = 0;

  const render = () => {
    frame = requestAnimationFrame(render);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    if (!dragging) {
      velocity *= 0.95;
      spin += velocity + (reducedMotion ? 0 : dt * 0.09);
    }
    world.rotation.y = spin + scrollTurn;

    arcs.forEach((arc) => {
      const raw = time / cycle + arc.phase * 3;
      const cycleIndex = Math.floor(raw);
      const t = raw - cycleIndex;
      const n = arc.segments + 1;
      if (t < 0.55) {
        const p = t / 0.55;
        arc.live.geometry.setDrawRange(0, Math.floor(p * n));
        arc.head.position.copy(arc.curve.getPoint(p));
        arc.head.visible = true;
      } else {
        const p = (t - 0.55) / 0.45;
        const startAt = Math.floor(p * n);
        arc.live.geometry.setDrawRange(startAt, n - startAt);
        arc.head.visible = false;
      }
    });

    markers.forEach((m, i) => m.scale.setScalar(1 + Math.sin(time * 2 + i) * 0.25));
    renderer.render(scene, camera);
  };
  render();

  return {
    setScroll(progress) {
      scrollTurn = progress * Math.PI * 1.2;
      world.position.y = progress * 0.25;
    },
    /** 1 = default framing; larger values pull the camera back. */
    setZoom(value) {
      zoom = value;
      resize();
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      io.disconnect();
      renderer.dispose();
    },
  };
}
