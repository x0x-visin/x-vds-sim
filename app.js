// X-VDS simulation · AYT.X Developer
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';

const $ = (id) => document.getElementById(id);
const CY = 0x00f0ff, OR = 0xff8800;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sec = (s) => (calm ? 0.01 : s);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const gateScene = new THREE.Scene(), room = new THREE.Scene();
gateScene.background = new THREE.Color(0x030508);
room.background = new THREE.Color(0x06090d);
room.fog = new THREE.Fog(0x06090d, 14, 40);
let scene = gateScene;
const controls = new OrbitControls(camera, renderer.domElement);
controls.enabled = false;
controls.enableDamping = true;
controls.maxDistance = 16;
controls.minDistance = 1.5;

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // Keep the scene's width in view on tall phone screens.
  camera.fov = camera.aspect < 1.4 ? Math.min(85, 50 * (1.4 / camera.aspect) ** 0.6) : 50;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.4, ...extra });
const glow = (color) => new THREE.MeshBasicMaterial({ color });
function box(parent, w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ---------- gate: holographic globe ----------
const globe = new THREE.Group();
gateScene.add(globe);
const R = 2;
function onSphere(lat, lon, r = R) {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 48, 32),
  new THREE.MeshBasicMaterial({ color: 0x021019, transparent: true, opacity: 0.85 })));
globe.add(new THREE.Mesh(new THREE.SphereGeometry(R, 36, 18),
  new THREE.MeshBasicMaterial({ color: CY, wireframe: true, transparent: true, opacity: 0.13 })));

// Very coarse continent outlines [lon,lat], filled with dots.
const LAND = [
  [[-168,66],[-140,70],[-95,72],[-60,60],[-55,50],[-75,38],[-81,25],[-97,26],[-90,17],[-78,8],[-105,20],[-124,40],[-135,58]],
  [[-80,8],[-60,10],[-35,-6],[-40,-22],[-58,-38],[-72,-53],[-71,-30],[-81,-5]],
  [[-17,15],[-10,35],[10,37],[32,31],[43,12],[51,12],[40,-15],[32,-29],[18,-34],[12,-18],[9,4],[-8,5]],
  [[-10,36],[-9,44],[-2,49],[8,55],[5,62],[25,71],[60,70],[110,74],[180,68],[160,60],[140,54],[122,39],[120,23],[105,10],[95,17],[80,8],[72,20],[57,25],[48,30],[36,36],[27,40],[15,38],[3,43]],
  [[35,30],[48,30],[60,22],[43,13]],
  [[113,-22],[130,-12],[142,-11],[153,-28],[146,-39],[115,-34]],
  [[-52,60],[-20,70],[-20,82],[-60,82]],
];
function inside([x, y], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const dots = [];
for (let lat = -56; lat <= 82; lat += 2.2)
  for (let lon = -180; lon < 180; lon += 2.2 / Math.max(0.2, Math.cos(lat * Math.PI / 180)))
    if (LAND.some((p) => inside([lon, lat], p))) dots.push(onSphere(lat, lon, R * 1.005));
globe.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots),
  new THREE.PointsMaterial({ color: CY, size: 0.028 })));

const marker = new THREE.Group();
marker.visible = false;
const pin = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), glow(0xff1744));
const ring = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.12, 40),
  new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, side: THREE.DoubleSide }));
marker.add(pin, ring);
globe.add(marker);

const starPos = [];
for (let i = 0; i < 1400; i++)
  starPos.push(new THREE.Vector3((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 40, -Math.random() * 80 + 10));
const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(starPos),
  new THREE.PointsMaterial({ color: 0x9feaff, size: 0.05 }));
gateScene.add(stars);
camera.position.set(0, 0, 7);
camera.lookAt(0, 0, 0);

let facing = null;
function placeMarker(lat, lon) {
  const p = onSphere(lat, lon, R * 1.02);
  marker.position.copy(p);
  ring.lookAt(p.clone().multiplyScalar(2));
  marker.visible = true;
  facing = -Math.atan2(p.x, p.z);
  gsap.to(globe.rotation, { y: facing, x: lat * Math.PI / 180 * 0.6, duration: sec(2), ease: 'power2.out' });
}

// ---------- visitor telemetry ----------
async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function locate() {
  const sources = [
    ['ipwho.is', 'https://ipwho.is/', (d) => d.success !== false && { ip: d.ip, city: d.city, region: d.region, country: d.country, isp: d.connection?.isp, lat: d.latitude, lon: d.longitude }],
    ['ipapi.co', 'https://ipapi.co/json/', (d) => !d.error && { ip: d.ip, city: d.city, region: d.region, country: d.country_name, isp: d.org, lat: d.latitude, lon: d.longitude }],
  ];
  for (const [name, url, read] of sources) {
    try {
      const v = read(await getJson(url));
      if (v && Number.isFinite(v.lat) && Number.isFinite(v.lon)) return { ...v, source: name };
    } catch { /* try the next one */ }
  }
  return { ip: '203.0.113.42', city: 'Cairo', region: 'Cairo', country: 'Egypt', isp: 'Example ISP', lat: 30.04, lon: 31.24, source: 'SIMULATED (lookup failed)' };
}
function type(el, text) {
  if (calm) { el.textContent = text; return; }
  let i = 0;
  const t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(t); }, 28);
}
locate().then((v) => {
  for (const k of ['ip', 'city', 'region', 'country', 'isp', 'source']) $(k).textContent = v[k] || 'unknown';
  $('coords').textContent = `${v.lat.toFixed(2)}, ${v.lon.toFixed(2)}`;
  placeMarker(v.lat, v.lon);
  type($('typed'), `Welcome, traveler, from ${v.city || 'an unknown city'}, ${v.country || 'Earth'}. Coordinates locked. Initializing security handshake...`);
});

// ---------- password gate (a browser-side demo, not real security) ----------
const HASH = '39d0a72a1da5b5709ead9e6e450e4cb8c0703c4b019598a0e87c3c53a5ac16b1';
const MAX = 6, COOL = 90;
let memory = { fails: 0, until: 0 };
function load() {
  try { return JSON.parse(localStorage.getItem('xvds-gate')) || memory; } catch { return memory; }
}
function store(v) {
  memory = v;
  try { localStorage.setItem('xvds-gate', JSON.stringify(v)); } catch { /* private mode */ }
}
let cooling = null;
function cooldown() {
  clearInterval(cooling);
  const tick = () => {
    const left = Math.ceil((load().until - Date.now()) / 1000);
    const locked = left > 0;
    $('pw').disabled = $('enter').disabled = locked;
    if (locked) $('status').textContent = `Access Denied: Too many failed attempts. Cooling down... ${left}s`;
    else {
      clearInterval(cooling);
      if (load().until) { store({ fails: 0, until: 0 }); $('status').textContent = 'You may try again.'; }
    }
  };
  cooling = setInterval(tick, 250);
  tick();
}
if (load().until) cooldown();

async function sha256(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (load().until > Date.now()) return;
  const value = $('pw').value;
  $('pw').value = '';
  if (await sha256(value) === HASH) {
    store({ fails: 0, until: 0 });
    warp();
  } else {
    const fails = load().fails + 1;
    store(fails >= MAX ? { fails, until: Date.now() + COOL * 1000 } : { fails, until: 0 });
    if (fails >= MAX) cooldown();
    else $('status').textContent = `Wrong password. ${MAX - fails} attempt(s) left.`;
  }
});

function warp() {
  $('gate').hidden = true;
  gsap.to(stars.scale, { z: 6, duration: sec(1.6), ease: 'power3.in' });
  gsap.to(camera, { fov: 110, duration: sec(1.6), onUpdate: () => camera.updateProjectionMatrix() });
  gsap.to(camera.position, { z: -12, duration: sec(1.6), ease: 'power3.in', onComplete: enterRoom });
}

// ---------- command centre ----------
room.add(new THREE.AmbientLight(0x6688aa, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(3, 7, 6);
room.add(sun);
for (const [c, x, y, z] of [[CY, -5, 3, 2], [OR, 6, 1.5, 2.5]]) {
  const l = new THREE.PointLight(c, 2.5, 0, 0.6);
  l.position.set(x, y, z);
  room.add(l);
}
box(room, 40, 0.1, 30, mat(0x0d1217), 0, -0.05, 0);
for (let x = -6; x <= 6; x += 4) box(room, 2.4, 0.05, 0.1, glow(0x9fdfff), x, 5.2, -3);

const leds = [];
for (let i = -5; i <= 5; i++) {
  const x = i * 1.6;
  box(room, 1.3, 4, 0.8, mat(0x151b22), x, 2, -5);
  for (let k = 0; k < 14; k++)
    leds.push(box(room, 0.06, 0.04, 0.02, glow(k % 5 ? CY : OR), x - 0.45 + Math.random() * 0.9, 0.3 + k * 0.26, -4.59));
}

// desk, keyboard and two angled monitors
box(room, 6.4, 0.12, 1.6, mat(0x222b34), 0, 1, 0);
for (const x of [-3, 3]) box(room, 0.12, 1, 1.3, mat(0x11161c), x, 0.5, 0);
for (const x of [-1.2, 1.2]) box(room, 1.1, 0.05, 0.35, mat(0x0a0d11), x, 1.09, 0.45);

const screens = [-1, 1].map((side) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.position.set(side * 1.55, 2.2, -0.35);
  g.rotation.y = -side * 0.2;
  box(g, 3.06, 1.94, 0.08, mat(0x0a0d11));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.84), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.z = 0.05;
  g.add(face);
  box(g, 0.14, 0.4, 0.1, mat(0x161c22), 0, -1.1, -0.05);
  room.add(g);
  return { canvas, texture };
});

const WALL = [['#3a1c71', '#d76d77'], ['#0f3443', '#34e89e'], ['#1e3c72', '#2a9df4'], ['#42275a', '#ff5fa2'], ['#232526', '#ff8800']];
function drawPhones({ canvas, texture }, from, total) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  g.fillStyle = '#060c12';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#00f0ff';
  g.font = '22px monospace';
  g.fillText(`X-VDS  ANDROID GRID  ${total ? from + '-' + (from + total - 1) : 'waiting'}`, 20, 30);
  if (total) {
    const cols = Math.ceil(Math.sqrt(total * 2.4)), rows = Math.ceil(total / cols);
    const cw = (W - 24) / cols, ch = (H - 52) / rows;
    const h = Math.min(ch - 10, (cw - 10) * 2), w = h / 2;
    for (let i = 0; i < total; i++) {
      const x = 12 + (i % cols) * cw + (cw - w) / 2, y = 46 + Math.floor(i / cols) * ch + (ch - h) / 2;
      const n = from + i, [a, b] = WALL[n % WALL.length];
      const grad = g.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, a);
      grad.addColorStop(1, b);
      g.fillStyle = '#000';
      g.fillRect(x - 3, y - 3, w + 6, h + 6);
      g.fillStyle = grad;
      g.fillRect(x, y, w, h);
      g.fillStyle = '#fffc';
      for (let k = 0; k < 8; k++) g.fillRect(x + w * (0.12 + (k % 4) * 0.21), y + h * (0.7 + Math.floor(k / 4) * 0.11), w * 0.12, w * 0.12);
      if (w > 28) { g.font = `${Math.min(18, w / 5)}px monospace`; g.fillText(String(n).padStart(3, '0'), x + 4, y + h * 0.16); }
    }
  }
  texture.needsUpdate = true;
}

// ---------- workstation (Z820-class, procedural) ----------
const tower = new THREE.Group();
tower.position.set(5.1, 0, 0.3);
tower.rotation.y = -0.25;
room.add(tower);
const metal = mat(0x8d969e, { metalness: 0.85, roughness: 0.35 }), dark = mat(0x171b20), board = mat(0x103a2c, { metalness: 0.2 });
const Y = 1.35;
box(tower, 2.4, 2.3, 0.06, metal, 0, Y, -0.5);                       // back wall
for (const y of [-1.18, 1.18]) box(tower, 2.5, 0.08, 1.1, metal, 0, Y + y, 0);
box(tower, 0.08, 2.3, 1.06, metal, -1.22, Y, 0);                     // rear
box(tower, 0.2, 2.3, 1.06, dark, 1.2, Y, 0);                         // front grille
for (let k = 0; k < 12; k++) box(tower, 0.02, 0.03, 0.85, mat(0x3a424a), 1.31, Y - 0.9 + k * 0.16, 0);
for (const y of [-1, 1]) box(tower, 0.12, 0.3, 0.2, metal, 1.36, Y + y, 0);
box(tower, 2.1, 2.05, 0.03, board, -0.1, Y, -0.45);

const fans = [], parts = { cpu: [], ram: [], gpu: [], psu: [] };
for (const x of [-0.6, 0.3]) {                                       // two CPU coolers
  for (let k = 0; k < 11; k++) parts.cpu.push(box(tower, 0.4, 0.016, 0.34, mat(0xb8733f), x, Y + 0.23 + k * 0.035, -0.24));
  const fan = new THREE.Group();
  fan.position.set(x, Y + 0.4, -0.04);
  for (let k = 0; k < 7; k++) {
    const blade = box(fan, 0.05, 0.15, 0.015, dark, 0, 0, 0);
    blade.rotation.z = (k / 7) * Math.PI * 2;
    blade.position.set(-Math.sin(blade.rotation.z) * 0.09, Math.cos(blade.rotation.z) * 0.09, 0);
  }
  fan.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 8, 32), glow(CY)));
  tower.add(fan);
  fans.push(fan);
  for (const dy of [0.73, 0.02])                                     // 16 DIMMs
    for (let k = 0; k < 4; k++)
      parts.ram.push(box(tower, 0.62, 0.028, 0.12, glow(k % 2 ? CY : OR), x, Y + dy + k * 0.045, -0.37));
}
for (const y of [-0.38, -0.76]) {                                    // two GPUs
  parts.gpu.push(box(tower, 1.55, 0.2, 0.62, mat(0x2b3138), -0.4, Y + y, -0.13));
  box(tower, 0.5, 0.05, 0.01, glow(OR), -0.45, Y + y, 0.185);
}
parts.psu.push(box(tower, 0.55, 0.5, 0.7, mat(0x232a31), 0.8, Y - 0.82, -0.1));
for (let k = 0; k < 4; k++) box(tower, 0.55, 0.16, 0.6, dark, 0.82, Y + 0.1 + k * 0.2, -0.1);
const panel = new THREE.Group();
box(panel, 2.45, 2.3, 0.06, mat(0x2a3037, { metalness: 0.9 }));
box(panel, 0.5, 0.14, 0.04, metal, 0.8, 0, 0.05);
box(panel, 1.2, 0.02, 0.01, glow(CY), -0.3, 0.8, 0.04);
panel.position.set(0, Y, 0.54);
tower.add(panel);
box(room, 1.8, 0.14, 1.3, mat(0x11161c), 5.1, 0.07, 0.3);

let open = false;
function setChassis(value) {
  open = value;
  $('chassis').textContent = open ? 'Close chassis' : 'Open chassis';
  gsap.killTweensOf(panel.position);
  gsap.to(panel.position, { x: open ? -2.55 : 0, z: open ? 0.78 : 0.54, duration: sec(1.8), ease: 'power2.inOut' });
}

// ---------- camera ----------
const VIEWS = {
  room: [[1.2, 3.1, 9.2], [1, 1.6, 0]],
  monitors: [[0, 2.35, 4.6], [0, 2.1, -0.4]],
  tower: [[3.7, 2.2, 4.7], [4.9, 1.35, 0.2]],
  cpu: [[4.6, 2.2, 2.8], [4.9, 1.75, 0]],
  gpu: [[4.2, 1.1, 3.0], [4.7, 0.8, 0.1]],
};
function fly(name, duration = 2) {
  const [p, t] = VIEWS[name];
  // Step back on narrow screens.
  const k = Math.max(1, Math.min(1.7, 1.1 / camera.aspect));
  const pos = p.map((v, i) => t[i] + (v - t[i]) * k);
  gsap.killTweensOf([camera.position, controls.target]);
  gsap.to(camera.position, { x: pos[0], y: pos[1], z: pos[2], duration: sec(duration), ease: 'power3.inOut' });
  gsap.to(controls.target, { x: t[0], y: t[1], z: t[2], duration: sec(duration), ease: 'power3.inOut' });
}

// ---------- load model (a what-if estimate, not a measurement) ----------
let devices = 0;
function model(n) {
  const cpu = Math.min(99, 4 + n * 0.92), u = cpu / 100;
  return {
    cpu, ram: 6 + n * 2.45, temp: 36 + 43 * u, gpu: 34 + 40 * Math.min(1, n / 100),
    watts: 180 + 260 * u + 2 * (25 + 120 * n / 100),
  };
}
function setDevices(n) {
  devices = n;
  const m = model(n);
  const rows = { N: [`${n} / 100`, n], Cpu: [`${m.cpu.toFixed(0)} %`, m.cpu], Ram: [`${m.ram.toFixed(0)} / 256 GB`, m.ram / 2.56],
    Temp: [`${m.temp.toFixed(0)} °C`, m.temp], Gpu: [`${m.gpu.toFixed(0)} °C`, m.gpu], W: [`${m.watts.toFixed(0)} / 1125 W`, m.watts / 11.25] };
  for (const [k, [text, pct]] of Object.entries(rows)) {
    $('v' + k).textContent = text;
    $('b' + k).style.width = Math.min(100, pct) + '%';
  }
  $('range').value = Math.max(1, n);
  $('rangeV').textContent = n;
  const left = Math.ceil(n / 2);
  drawPhones(screens[0], 1, left);
  drawPhones(screens[1], left + 1, n - left);
}

// ---------- Julia ----------
let voice = true;
function say(text) {
  $('say').textContent = text;
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  if (!voice) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  speechSynthesis.speak(u);
}

// ---------- scenarios ----------
let run = 0, countdown = null;
class Stopped extends Error {}
async function wait(ms, id) {
  await new Promise((r) => setTimeout(r, ms));
  if (id !== run) throw new Stopped();
}
const ignoreStop = (e) => { if (!(e instanceof Stopped)) throw e; };

function begin(mode) {
  clearInterval(countdown);
  $('banner').hidden = true;
  $('mode').textContent = mode;
  $('manual').hidden = mode !== 'MANUAL';
  controls.enabled = mode === 'MANUAL';
  return ++run;
}

async function hardwareTour(id) {
  fly('tower', 3);
  say('One hundred devices are on screen. Let us look at the machine carrying them: a workstation modelled on the HP Z820.');
  await wait(5000, id);
  setChassis(true);
  say('The side panel is open. This model has two twelve-core Xeon processors, 256 gigabytes of ECC memory and two graphics cards.');
  await wait(8000, id);
  const m = model(devices);
  const steps = [
    ['cpu', 'cpu', `Processors: the model puts them at ${m.cpu.toFixed(0)} percent and ${m.temp.toFixed(0)} degrees. Forty-eight threads are shared by ${devices} devices, so busy apps would slow down.`],
    ['cpu', 'ram', `Memory: ${m.ram.toFixed(0)} of 256 gigabytes, assuming two gigabytes per device plus overhead. This is the tightest limit.`],
    ['gpu', 'gpu', `Graphics: two cards share screen rendering, near ${m.gpu.toFixed(0)} degrees.`],
    ['tower', 'psu', `Power: about ${m.watts.toFixed(0)} watts from an 1125 watt supply. These are estimates; measure real hardware before buying.`],
  ];
  for (const [view, part, text] of steps) {
    fly(view);
    say(text);
    const scales = parts[part].map((p) => p.scale);
    gsap.to(scales, { z: 1.25, duration: sec(0.5), yoyo: true, repeat: 5 });
    await wait(9000, id);
  }
  fly('room');
}

async function autoRun() {
  const id = begin('AUTO');
  setChassis(false);
  setDevices(0);
  fly('monitors');
  say('Hello, I am Julia. We will scale from one Android device to one hundred and watch the host.');
  await wait(4500, id);
  const lines = { 1: 'Device one is booting.', 10: 'Ten devices. The host is comfortable.', 25: 'Twenty-five devices. Fans are speeding up.',
    50: 'Fifty devices. Half the memory is in use.', 65: 'Sixty-five. This is the running limit of one computer in the real X-VDS app. The rest of this run is a what-if.',
    100: 'One hundred devices in this model.' };
  for (let n = 1; n <= 100; n++) {
    setDevices(n);
    if (lines[n]) { say(lines[n]); await wait(n === 65 ? 7000 : 2200, id); }
    else await wait(n < 10 ? 350 : 140, id);
  }
  await wait(2000, id);
  await hardwareTour(id);
  begin('MANUAL');
  say('Simulation complete. You have manual control.');
}

function manual() {
  begin('MANUAL');
  if (!devices) setDevices(1);
  fly('room');
  say('Manual mode. Move the slider, drag to look around, or open the workstation.');
}

function enterRoom() {
  scene = room;
  camera.position.set(0, 4, 16);
  controls.target.set(0, 1.6, 0);
  resize();
  $('app').hidden = false;
  setDevices(0);
  fly('room', 2.5);
  let left = 10;
  $('count10').textContent = left;
  countdown = setInterval(() => {
    $('count10').textContent = --left;
    if (left <= 0) autoRun().catch(ignoreStop);
  }, 1000);
}

$('startAuto').onclick = $('toAuto').onclick = () => autoRun().catch(ignoreStop);
$('startManual').onclick = $('toManual').onclick = manual;
$('range').oninput = (e) => setDevices(Number(e.target.value));
$('chassis').onclick = () => setChassis(!open);
$('tour').onclick = () => {
  const id = begin('TOUR');
  if (!devices) setDevices(1);
  hardwareTour(id).then(() => begin('MANUAL')).catch(ignoreStop);
};
document.querySelectorAll('[data-cam]').forEach((b) => { b.onclick = () => fly(b.dataset.cam); });
$('mute').onclick = () => {
  voice = !voice;
  $('mute').textContent = `Voice: ${voice ? 'on' : 'off'}`;
  $('mute').setAttribute('aria-pressed', String(!voice));
  if (!voice && 'speechSynthesis' in window) speechSynthesis.cancel();
};

// ---------- loop ----------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  if (scene === gateScene) {
    if (facing === null && !calm) globe.rotation.y += dt * 0.35;
    else if (!gsap.isTweening(globe.rotation) && !calm) globe.rotation.y = facing + Math.sin(t * 0.3) * 0.35;
    const s = 1 + (t % 1.4);
    ring.scale.setScalar(s);
    ring.material.opacity = Math.max(0, 1.8 - s);
  } else {
    if (!calm) for (const f of fans) f.rotation.z -= dt * (4 + devices * 0.18);
    leds.forEach((l, i) => { l.visible = calm || Math.sin(t * 3 + i * 7.3) > -0.6; });
    controls.update();
    if (!controls.enabled) camera.lookAt(controls.target);
  }
  renderer.render(scene, camera);
});
window.xvdsReady = true;
