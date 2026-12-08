/* Cena 3D do laboratório (Three.js): oficina, painel com módulos, inversor CFW500, motor, cabos e
   interações por ponteiro. Não conhece as regras do exercício: apenas avisa o app por callbacks. */
import * as T from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { buildRoom } from './room.js';
import { MODULES, TERMINALS, CABLE_COLORS, ROW_TOP, ROW_MID, ROW_BOT, PANEL_H } from './layout.js';
import {
  moduleCanvas,
  texOf,
  hmiFaceCanvas,
  HMI,
  paintLcd,
  canvasOf,
  nameplateCanvas,
  motorBoxCanvas,
  rotorCanvas,
} from './textures.js';

export const INV_POS = { x: 0.3775, y: ROW_BOT };
export const VIEWS = {
  geral: { pos: [0.5, 1.5, 1.9], target: [-0.1, 1.4, 0] },
  amplo: { pos: [0.1, 1.6, 3.7], target: [0.05, 1.55, 0] },
  painel: { pos: [0.0, 1.6, 2.3], target: [-0.1, 1.56, 0] },
  inversor: { pos: [0.55, 1.21, 0.95], target: [0.5, 1.14, 0.03] },
  display: { pos: [0.3775, 1.23, 0.42], target: [0.3775, 1.225, 0.05] },
  motor: { pos: [1.05, 1.4, 2.0], target: [1.25, 0.95, 0.35] },
  placa: { pos: [1.3, 1.45, 0.95], target: [1.3, 1.08, 0.32] },
};
export const VIEW_CYCLE = ['painel', 'inversor', 'motor', 'amplo', 'geral'];

const matCache = new Map();
function mat(color, metalness = 0, roughness = 0.58) {
  const k = [color, metalness, roughness].join();
  if (!matCache.has(k)) matCache.set(k, new T.MeshStandardMaterial({ color, metalness, roughness }));
  return matCache.get(k);
}
function box(parent, x, y, z, w, h, d, color, metal = 0, rough = 0.58) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color, metal, rough));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(parent, x, y, z, r, h, color, axis = 'z', metal = 0.3, rough = 0.5, seg = 24) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg), mat(color, metal, rough));
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class LabScene {
  constructor(container, cb) {
    this.cb = cb;
    this.el = container;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#8f8d88');
    this.camera = new T.PerspectiveCamera(50, 1, 0.03, 50);
    this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    container.append(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Laboratório 3D de inversor de frequência');

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.25;
    this.controls.maxDistance = 7;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.minAzimuthAngle = -Math.PI * 0.46;
    this.controls.maxAzimuthAngle = Math.PI * 0.46;
    this.controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.ROTATE, RIGHT: T.MOUSE.ROTATE };
    this.controls.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN };
    this.controls.addEventListener('start', () => (this.fly = null));

    this.scene.add(new T.HemisphereLight('#f4f4f0', '#9a9a94', 2.1));
    const sun = new T.DirectionalLight('#fff4e3', 2.6);
    sun.position.set(-1.5, 5, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -2, near: 0.5, far: 14 });
    sun.shadow.normalBias = 0.02;
    sun.target.position.set(0.3, 1, 0);
    this.scene.add(sun, sun.target);
    const fill = new T.DirectionalLight('#bedff4', 1.0);
    fill.position.set(3, 2, 3);
    this.scene.add(fill);

    buildRoom({ scene: this.scene, box, cyl, mat });
    this.world = new T.Group();
    this.scene.add(this.world);
    this.pickKeys = [];
    this.pickSwitches = [];
    this.pickEyes = [];
    this.cableMeshes = new Map();
    this.cableGroup = new T.Group();
    this.scene.add(this.cableGroup);
    this.buildBench();
    this.buildRack();
    this.buildTerminals();
    this.buildInverter();
    this.buildMotor();
    this.buildOverlays();

    this.mode = 'add';
    this.color = CABLE_COLORS[0].id;
    this.preview = null;
    this.hover = null;
    this.fly = null;
    this.lcdKey = '';
    this.eyes = [];
    this.fps = 60;
    this._frames = 0;
    this._t0 = performance.now();
    this.ray = new T.Raycaster();
    this.pointer = new T.Vector2();
    this.bindPointer();
    this.setView('amplo', 0);
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.clock = new T.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /* ---------------------------------------------------------------- construção */

  buildBench() {
    const g = this.world;
    /* Mesa baixa e comprida, base azul tronco-piramidal (chapa dobrada) sob o rack e pedestal branco do motor. */
    const TT = 0.475;
    box(g, 0.3, TT - 0.03, 0.34, 3.3, 0.06, 0.98, '#ece8dc', 0, 0.6);
    for (const x of [-1.25, 1.85]) box(g, x, (TT - 0.06) / 2, 0.34, 0.22, TT - 0.06, 0.98, '#e7e3d7', 0, 0.6);
    box(g, 1.5, (TT + 0.72) / 2, 0.35, 0.8, 0.72 - TT, 0.62, '#efece2', 0, 0.55);
    const blue = new T.MeshStandardMaterial({ color: '#1d44c6', roughness: 0.38, metalness: 0.25, flatShading: true, side: T.DoubleSide });
    const yT = 0.775,
      yB = TT;
    const top = { x0: -0.935, x1: 0.735, z0: -0.1, z1: 0.03 };
    const bot = { x0: -1.07, x1: 0.87, z0: -0.1, z1: 0.52 };
    const P = (o, x, z, y) => [x === 0 ? o.x0 : o.x1, y, z === 0 ? o.z0 : o.z1];
    const quads = [
      [P(top, 0, 1, yT), P(top, 1, 1, yT), P(bot, 1, 1, yB), P(bot, 0, 1, yB)],
      [P(top, 0, 0, yT), P(top, 0, 1, yT), P(bot, 0, 1, yB), P(bot, 0, 0, yB)],
      [P(top, 1, 1, yT), P(top, 1, 0, yT), P(bot, 1, 0, yB), P(bot, 1, 1, yB)],
    ];
    const pos = [];
    for (const [a, b, c, d] of quads) pos.push(...a, ...d, ...b, ...b, ...d, ...c);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const base = new T.Mesh(geo, blue);
    base.castShadow = base.receiveShadow = true;
    g.add(base);
    /* Perfil de alumínio na borda inferior da frente e pés pretos nos cantos. */
    const sl = Math.atan2(bot.z1 - top.z1, yT - yB);
    box(g, (bot.x0 + bot.x1) / 2, yB + 0.012, bot.z1 + 0.004, bot.x1 - bot.x0 + 0.02, 0.026, 0.03, '#8a8f93', 0.7, 0.4);
    for (const x of [bot.x0 + 0.02, bot.x1 - 0.02]) box(g, x, yB + 0.02, bot.z1 - 0.02, 0.05, 0.04, 0.05, '#17181a', 0.1, 0.6);
    for (const [fx, fy] of [[0.04, 0.2], [0.96, 0.2], [0.04, 0.8], [0.96, 0.8]]) {
      const x = top.x0 + (top.x1 - top.x0) * fx + (bot.x0 - top.x0) * fy * (fx < 0.5 ? 1 : 0) + (bot.x1 - top.x1) * fy * (fx > 0.5 ? 1 : 0);
      const y = yT - (yT - yB) * fy,
        z = top.z1 + (bot.z1 - top.z1) * fy;
      const sc = new T.Mesh(new T.CylinderGeometry(0.007, 0.007, 0.004, 10), mat('#b5b8c0', 0.8, 0.3));
      sc.position.set(x, y + 0.002, z + 0.002);
      sc.rotation.x = Math.PI / 2 - sl;
      g.add(sc);
    }
  }

  buildRack() {
    const g = this.world;
    const X0 = -0.9,
      X1 = 0.7,
      cx = (X0 + X1) / 2,
      W = X1 - X0;
    /* Fundo e montantes do rack (perfis de alumínio prateados com faixa preta). */
    const rackY = (ROW_TOP + ROW_BOT) / 2,
      rackH = ROW_TOP - ROW_BOT + PANEL_H + 0.2;
    box(g, cx, rackY, -0.075, W + 0.06, rackH, 0.03, '#5d6469', 0.5);
    for (const x of [X0 - 0.035, X1 + 0.035]) {
      box(g, x, rackY, -0.03, 0.07, rackH + 0.02, 0.13, '#a2a8ac', 0.7, 0.38);
      box(g, x, rackY, 0.037, 0.022, rackH + 0.02, 0.004, '#1b1d1f', 0.3);
      box(g, x + (x < cx ? 0.03 : -0.03), rackY, 0.038, 0.01, rackH + 0.02, 0.003, '#c9cdcf', 0.7);
    }
    /* Travessas entre as fileiras: perfil prateado, faixa preta e filete azul sob a placa de cima. */
    const bars = [ROW_BOT - 0.2575, (ROW_BOT + ROW_MID) / 2, (ROW_MID + ROW_TOP) / 2, ROW_TOP + 0.2575];
    for (const y of bars) {
      box(g, cx, y, -0.02, W + 0.14, 0.072, 0.1, '#a7adb1', 0.7, 0.38);
      box(g, cx, y, 0.032, W + 0.14, 0.02, 0.004, '#1b1d1f', 0.2, 0.6);
      box(g, cx, y + 0.034, 0.032, W + 0.1, 0.006, 0.004, '#2c6cb0', 0.2, 0.5);
    }
    this.modMesh = {};
    for (const m of MODULES) {
      if (m.kind === 'motor-box') continue;
      const front = new T.MeshStandardMaterial({ map: texOf(moduleCanvas(m)), roughness: 0.62, metalness: 0.06 });
      const side = mat('#7d7d76');
      const p = new T.Mesh(new T.BoxGeometry(m.w - 0.004, m.h - 0.004, 0.012), [side, side, side, side, front, side]);
      p.position.set(m.x, m.y, -0.006);
      p.receiveShadow = true;
      g.add(p);
      this.modMesh[m.id] = p;
      this.decorate(m);
    }
  }

  /* Adesivo com recorte fotográfico de um componente real (PNG com alfa), em pixels de captura (920 px/m). */
  sticker(parent, name, x, y, z, wpx, hpx, color = '#ffffff') {
    this.texLoader ||= new T.TextureLoader();
    const tex = this.texLoader.load(`./img/dev/${name}.png`);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = new T.Mesh(
      new T.PlaneGeometry(wpx / 920, hpx / 920),
      new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, color }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  /* Componente: volume escuro discreto atrás + foto na frente. */
  part(m, name, lx, ly, wpx, hpx, depth, body) {
    const g = this.world;
    const w = wpx / 920,
      h = hpx / 920;
    box(g, m.x + lx, m.y + ly, depth / 2, w * 0.9, h * 0.9, depth, body, 0.15, 0.55);
    return this.sticker(g, name, m.x + lx, m.y + ly, depth + 0.0015, wpx, hpx);
  }

  decorate(m) {
    const g = this.world;
    const X = m.x,
      Y = m.y;
    switch (m.kind) {
      case 'contactor': {
        if (m.id === 'K1' || m.id === 'K3') this.part(m, 'k3', 0.0819, 0.1147, 118, 139, 0.05, '#8d9093');
        else this.part(m, 'k4', 0.0985, 0.1141, 170, 138, 0.055, '#55585b');
        break;
      }
      case 'timer': {
        this.part(m, 'timer', -0.0028, 0.0902, 70, 160, 0.04, '#9a9c9e');
        const d = canvasOf(128, 128, (c, w, h) => {
          c.fillStyle = '#3a3b42';
          c.beginPath();
          c.roundRect(0, 0, w, h, 22);
          c.fill();
          c.strokeStyle = '#ff5a5a';
          c.shadowColor = '#ff2a2a';
          c.shadowBlur = 10;
          c.lineWidth = 9;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(42, 30);
          c.lineTo(86, 30);
          c.lineTo(86, 98);
          c.lineTo(42, 98);
          c.closePath();
          c.stroke();
        });
        const s = new T.Mesh(new T.PlaneGeometry(0.072, 0.072), new T.MeshBasicMaterial({ map: texOf(d) }));
        s.position.set(X - 0.107, Y + 0.0864, 0.0125);
        g.add(s);
        break;
      }
      case 'breaker': {
        this.part(m, 'breaker2', 0, 0.0984, 150, 167, 0.06, '#9fb0bc');
        /* Manopla clicável (cobre a manopla removida da foto). */
        const lever = new T.Group();
        lever.position.set(X - 0.032, Y + 0.0793, 0.066);
        const hubM = cyl(lever, 0, 0, 0.004, 0.019, 0.016, '#0f1011', 'z', 0.2, 0.4, 6);
        const arm = box(lever, -0.012, -0.004, 0.012, 0.03, 0.014, 0.012, '#0f1011', 0.2);
        const tip = box(lever, -0.03, -0.004, 0.012, 0.012, 0.016, 0.014, '#e6e6e6', 0.2);
        g.add(lever);
        const hit = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.05), new T.MeshBasicMaterial({ visible: false }));
        hit.position.set(X - 0.032, Y + 0.0793, 0.08);
        hit.userData.switch = 'breaker';
        g.add(hit);
        this.pickSwitches.push(hit);
        this.breakerLever = lever;
        this.breakerTip = tip;
        void hubM;
        void arm;
        break;
      }
      case 'supply': {
        this.part(m, 'sel2', -0.0043, -0.0071, 117, 163, 0.03, '#1a1a1a');
        const kx = X - 0.0048,
          ky = Y + 0.0119;
        const knob = new T.Group();
        knob.position.set(kx, ky, 0.034);
        cyl(knob, 0, 0, 0.004, 0.017, 0.02, '#0e0f10', 'z', 0.2, 0.4, 20);
        const bar = box(knob, 0, -0.03, 0.006, 0.022, 0.072, 0.014, '#0e0f10', 0.2);
        void bar;
        g.add(knob);
        this.supplyKnob = knob;
        const hit = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.05, 12), new T.MeshBasicMaterial({ visible: false }));
        hit.rotation.x = Math.PI / 2;
        hit.position.set(kx, ky - 0.015, 0.05);
        hit.userData.switch = 'supply';
        g.add(hit);
        this.pickSwitches.push(hit);
        this.part(m, 'lamp', -0.011, 0.1489, 65, 50, 0.026, '#e8a39e');
        this.part(m, 'emsup', -0.0408, -0.1848, 124, 82, 0.05, '#e8531e');
        break;
      }
      case 'fuse': {
        this.part(m, 'fuse', 0.0457, 0.0304, 220, 320, 0.075, '#d8d2bf');
        break;
      }
      case 'emergency': {
        this.part(m, 'em', -0.0277, 0.0832, 80, 51, 0.05, '#e8531e');
        break;
      }
      case 'buttons': {
        for (const ly of [0.1772, -0.0413]) {
          cyl(g, X - 0.006, Y + ly, 0.011, 0.026, 0.022, '#17191b', 'z', 0.1);
          this.sticker(g, 'pb', X - 0.006, Y + ly, 0.0225, 54, 54);
        }
        break;
      }
      case 'leds': {
        const body = { 1: '#7fd566', 2: '#e87565', 3: '#8c84e6', 4: '#b8aab8', 5: '#b9a096', 6: '#aaa98d' };
        const ys = [0.1625, 0.0239, -0.1141];
        m.nums.forEach((n, i) => {
          cyl(g, X, Y + ys[i], 0.01, 0.025, 0.02, body[n], 'z', 0.0, 0.5);
          this.sticker(g, `led${n}`, X, Y + ys[i], 0.0205, 52, 52);
        });
        break;
      }
      case 'inverter-io': {
        cyl(g, X - 0.0815, Y - 0.114, 0.012, 0.03, 0.022, '#17191b', 'z', 0.3);
        cyl(g, X - 0.0815, Y - 0.114, 0.024, 0.021, 0.004, '#26292c', 'z', 0.3);
        box(g, X - 0.0815 + 0.006, Y - 0.114 + 0.01, 0.027, 0.005, 0.02, 0.004, '#f0f0f0');
        break;
      }
    }
  }

  buildTerminals() {
    const ids = Object.keys(TERMINALS);
    this.termIds = ids;
    const n = ids.length;
    const core = new T.CylinderGeometry(0.0105, 0.0105, 0.018, 16).rotateX(Math.PI / 2);
    const rim = new T.CylinderGeometry(0.0155, 0.0155, 0.005, 20).rotateX(Math.PI / 2);
    const hit = new T.SphereGeometry(0.022, 8, 6);
    this.termCore = new T.InstancedMesh(core, mat('#0c0c0d', 0.5, 0.35), n);
    this.termRim = new T.InstancedMesh(rim, mat('#a8aaac', 0.8, 0.3), n);
    this.termHit = new T.InstancedMesh(hit, new T.MeshBasicMaterial({ visible: false }), n);
    const mtx = new T.Matrix4();
    ids.forEach((id, i) => {
      const t = TERMINALS[id];
      mtx.makeTranslation(t.x, t.y, t.z + 0.004);
      this.termCore.setMatrixAt(i, mtx);
      this.termRim.setMatrixAt(i, mtx);
      this.termHit.setMatrixAt(i, mtx);
    });
    this.termHit.computeBoundingSphere();
    this.world.add(this.termCore, this.termRim, this.termHit);
  }

  buildInverter() {
    const g = this.world;
    const { x, y } = INV_POS;
    box(g, x, y, 0.025, HMI.w, HMI.h, 0.05, '#d5d8dc', 0.15);
    const invTex = new T.TextureLoader().load('./img/inversor.jpg');
    invTex.colorSpace = T.SRGBColorSpace;
    invTex.anisotropy = 8;
    const face = new T.Mesh(
      new T.PlaneGeometry(HMI.w, HMI.h),
      new T.MeshStandardMaterial({ map: invTex, roughness: 0.55 }),
    );
    face.position.set(x, y, 0.0505);
    g.add(face);
    /* Visor LCD dinâmico. */
    this.lcdCanvas = canvasOf(660, 360, () => {});
    this.lcdTex = texOf(this.lcdCanvas, 4);
    const lcd = new T.Mesh(new T.PlaneGeometry(HMI.lcd.w, HMI.lcd.h), new T.MeshBasicMaterial({ map: this.lcdTex, toneMapped: false }));
    lcd.position.set(x + HMI.lcd.x, y + HMI.lcd.y, 0.0512);
    lcd.userData.eye = 'display';
    g.add(lcd);
    this.pickEyes.push(lcd);
    this.lcdMesh = lcd;
    /* Teclas: áreas de clique e realce de pressionamento. */
    this.keyFx = {};
    for (const [key, s] of Object.entries(HMI.keys)) {
      const w = s.w || s.r * 2,
        h = s.h || s.r * 2;
      const hit = new T.Mesh(new T.BoxGeometry(w, h, 0.012), new T.MeshBasicMaterial({ visible: false }));
      hit.position.set(x + s.x, y + s.y, 0.056);
      hit.userData.key = key;
      g.add(hit);
      this.pickKeys.push(hit);
      const fx = new T.Mesh(
        s.r ? new T.CircleGeometry(s.r, 24) : new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }),
      );
      fx.position.set(x + s.x, y + s.y, 0.0516);
      g.add(fx);
      this.keyFx[key] = fx;
    }
    /* Cabos pretos de comando saindo da base. */
    for (const dx of [-0.05, -0.02, 0.01, 0.04]) {
      const c = new T.CatmullRomCurve3([
        new T.Vector3(x + dx, y - 0.22, 0.03),
        new T.Vector3(x + dx * 1.4, y - 0.27, 0.05),
        new T.Vector3(x + dx * 2, y - 0.3, 0.12),
      ]);
      const m = new T.Mesh(new T.TubeGeometry(c, 8, 0.006, 6), mat('#0e0e10', 0.1, 0.6));
      g.add(m);
    }
  }

  buildMotor() {
    const g = this.world;
    const mm = MODULES.find(m => m.kind === 'motor-box');
    /* Caixa de ligação com os bornes na frente. */
    const front = new T.MeshStandardMaterial({ map: texOf(motorBoxCanvas(mm)), roughness: 0.6 });
    const side = mat('#d5d8d6');
    const b = new T.Mesh(new T.BoxGeometry(mm.w, mm.h, 0.1), [side, side, side, side, front, side]);
    b.position.set(mm.x, mm.y, mm.z - 0.05);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
    /* Motor: corpo, aletas, tampas e pés. */
    const mc = { x: 1.3, y: 0.89, z: 0.28 };
    const teal = '#1f8f9b';
    cyl(g, mc.x, mc.y, mc.z, 0.115, 0.34, teal, 'x', 0.35, 0.4, 36);
    for (let i = 0; i < 8; i++) cyl(g, mc.x - 0.15 + i * 0.043, mc.y, mc.z, 0.122, 0.012, '#187a85', 'x', 0.35, 0.4, 36);
    cyl(g, mc.x + 0.2, mc.y, mc.z, 0.105, 0.09, '#17717b', 'x', 0.35, 0.45, 36);
    cyl(g, mc.x - 0.19, mc.y, mc.z, 0.095, 0.06, '#176f79', 'x', 0.35, 0.45, 36);
    box(g, mc.x, 0.735, mc.z, 0.34, 0.03, 0.2, '#17717b', 0.3);
    /* Eixo e disco giratório (extremidade voltada para o inversor). */
    cyl(g, mc.x - 0.25, mc.y, mc.z, 0.016, 0.06, '#aab0b5', 'x', 0.8, 0.25);
    this.rotor = new T.Group();
    this.rotor.position.set(mc.x - 0.285, mc.y, mc.z);
    const disc = new T.Mesh(
      new T.CircleGeometry(0.05, 36),
      new T.MeshBasicMaterial({ map: texOf(rotorCanvas(), 4), side: T.DoubleSide }),
    );
    disc.rotation.y = -Math.PI / 2;
    this.rotor.add(disc);
    g.add(this.rotor);
    /* Placa de identificação (clicável) sobre o corpo, inclinada para o aluno. */
    const plateTex = new T.TextureLoader().load('./img/placa.jpg');
    plateTex.colorSpace = T.SRGBColorSpace;
    plateTex.anisotropy = 8;
    const plate = new T.Group();
    plate.position.set(mc.x, mc.y + 0.135, mc.z + 0.01);
    plate.rotation.x = -Math.PI / 2 + 0.75;
    const p = new T.Mesh(new T.PlaneGeometry(0.19, 0.1415), new T.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.2 }));
    p.position.z = 0.003;
    p.userData.eye = 'plate';
    plate.add(p);
    box(plate, 0, 0, 0, 0.196, 0.147, 0.004, '#404446', 0.5);
    g.add(plate);
    this.pickEyes.push(p);
    this.anchors = { plate: new T.Vector3(mc.x, mc.y + 0.2, mc.z + 0.05), display: new T.Vector3(INV_POS.x, INV_POS.y + 0.2, 0.06) };
  }

  buildOverlays() {
    /* Anéis tracejados (verde = destino possível; ciano = dica). */
    const c = canvasOf(128, 128, (ctx, w, h) => {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 9;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.stroke();
    });
    this.haloTex = texOf(c, 4);
    this.halos = [];
    this.hoverRing = this.makeHalo('#ffd33d');
    this.hoverRing.visible = false;
    this.haloData = [];
  }

  makeHalo(color, size = 0.05) {
    const m = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({ map: this.haloTex, color, transparent: true, depthTest: false, depthWrite: false }),
    );
    m.renderOrder = 20;
    this.scene.add(m);
    return m;
  }

  /* ---------------------------------------------------------------- estado visual */

  /* Caixas translúcidas verdes de destaque: [{x,y,w,h}]. */
  setHintBoxes(list) {
    this.hintBoxes ||= [];
    while (this.hintBoxes.length < list.length) {
      const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#3ddc5a', transparent: true, opacity: 0.35, depthWrite: false }));
      m.renderOrder = 15;
      this.scene.add(m);
      this.hintBoxes.push(m);
    }
    this.hintBoxes.forEach((m, i) => {
      const d = list[i];
      m.visible = !!d;
      if (d) {
        m.position.set(d.x, d.y, d.z ?? 0.07);
        m.scale.set(d.w, d.h, 1);
      }
    });
  }

  /* list: [{ pos: Vector3, color, size }]. */
  setHalos(list) {
    this.haloData = list;
    while (this.halos.length < list.length) this.halos.push(this.makeHalo('#2bd35a'));
    this.halos.forEach((h, i) => {
      const d = list[i];
      h.visible = !!d;
      if (d) {
        h.position.copy(d.pos);
        h.material.color.set(d.color);
        h.scale.setScalar((d.size || 0.05) / 0.05);
      }
    });
  }

  terminalPos(id) {
    const t = TERMINALS[id];
    return new T.Vector3(t.x, t.y, t.z + 0.012);
  }

  setSwitchState(name, on) {
    if (name === 'supply') this.supplyKnob.rotation.z = on ? 1.25 : -0.12;
    else if (name === 'breaker') {
      this.breakerLever.rotation.z = on ? 0.9 : -0.45;
    }
  }

  switchPos(name) {
    const m = MODULES.find(k => k.id === (name === 'supply' ? 'SUP' : 'DJ'));
    return name === 'supply' ? new T.Vector3(m.x - 0.0048, m.y - 0.004, 0.07) : new T.Vector3(m.x - 0.032, m.y + 0.0793, 0.1);
  }

  keyPos(key) {
    const s = HMI.keys[key];
    return new T.Vector3(INV_POS.x + s.x, INV_POS.y + s.y, 0.058);
  }

  pressKey(key, down) {
    const fx = this.keyFx[key];
    if (fx) fx.material.opacity = down ? 0.45 : 0;
  }

  setLcd(d, blink) {
    const k = JSON.stringify(d) + (blink ? 1 : 0);
    if (k === this.lcdKey) return;
    this.lcdKey = k;
    paintLcd(this.lcdCanvas.getContext('2d'), 660, 360, d, blink);
    this.lcdTex.needsUpdate = true;
  }

  setRotor(angle) {
    this.rotor.rotation.x = angle;
  }

  /* ---------------------------------------------------------------- cabos */

  cableCurve(p0, p1, k = 0) {
    const a0 = p0.clone().add(new T.Vector3(0, 0, 0.05));
    const a1 = p1.clone().add(new T.Vector3(0, 0, 0.05));
    const d = p0.distanceTo(p1);
    const mid = a0.clone().add(a1).multiplyScalar(0.5);
    const high = (p0.y + p1.y) / 2 > 0.95;
    mid.y += high ? Math.min(0.32, 0.03 + d * 0.13) + k * 0.012 : -0.015 + k * 0.01;
    mid.z += Math.min(0.28, 0.05 + d * 0.09) + k * 0.014;
    return new T.CatmullRomCurve3([p0, a0, mid, a1, p1], false, 'centripetal');
  }

  makeCable(p0, p1, color, k = 0) {
    const group = new T.Group();
    const curve = this.cableCurve(p0, p1, k);
    const col = new T.Color(color);
    const tube = new T.Mesh(new T.TubeGeometry(curve, 64, 0.0072, 10), new T.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.05 }));
    tube.castShadow = true;
    group.add(tube);
    const pm = new T.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.08 });
    const steel = new T.MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.3, metalness: 0.8 });
    for (const p of [p0, p1]) {
      const ring = new T.Mesh(new T.CylinderGeometry(0.0125, 0.0125, 0.006, 14), steel);
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(p).add(new T.Vector3(0, 0, 0.004));
      group.add(ring);
      const sleeve = new T.Mesh(new T.CylinderGeometry(0.0105, 0.0115, 0.03, 14), pm);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.copy(p).add(new T.Vector3(0, 0, 0.022));
      sleeve.castShadow = true;
      group.add(sleeve);
      const elbow = new T.Mesh(new T.BoxGeometry(0.024, 0.046, 0.022), pm);
      elbow.position.copy(p).add(new T.Vector3(0, -0.01, 0.048));
      elbow.castShadow = true;
      group.add(elbow);
      const cap = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.006, 10), steel);
      cap.position.copy(p).add(new T.Vector3(0, 0.0, 0.058));
      cap.rotation.x = Math.PI / 2;
      group.add(cap);
    }
    group.userData.tube = tube;
    group.userData.base = col;
    return group;
  }

  /* Sincroniza os cabos da cena com a lista do modelo [{id,a,b,color}]. */
  setCables(list) {
    const keep = new Set(list.map(c => c.id));
    for (const [id, grp] of this.cableMeshes)
      if (!keep.has(id)) {
        this.cableGroup.remove(grp);
        grp.traverse(o => o.geometry && o.geometry.dispose());
        this.cableMeshes.delete(id);
      }
    const pairCount = {};
    list.forEach(c => {
      const pk = TERMINALS[c.a].module + TERMINALS[c.b].module;
      const k = (pairCount[pk] = (pairCount[pk] || 0) + 1) - 1;
      if (this.cableMeshes.has(c.id)) return;
      const hex = CABLE_COLORS.find(x => x.id === c.color)?.hex || '#d3202a';
      const grp = this.makeCable(this.terminalPos(c.a), this.terminalPos(c.b), hex, k % 5);
      grp.userData.cableId = c.id;
      grp.userData.tube.userData.cableId = c.id;
      this.cableGroup.add(grp);
      this.cableMeshes.set(c.id, grp);
    });
  }

  startPreview(termId) {
    this.stopPreview();
    this.preview = { from: termId, group: null, end: this.terminalPos(termId).add(new T.Vector3(0.05, -0.05, 0.1)) };
    this.updatePreview();
  }
  stopPreview() {
    if (this.preview?.group) {
      this.scene.remove(this.preview.group);
      this.preview.group.traverse(o => o.geometry && o.geometry.dispose());
    }
    this.preview = null;
  }
  updatePreview() {
    const p = this.preview;
    if (!p) return;
    if (p.group) {
      this.scene.remove(p.group);
      p.group.traverse(o => o.geometry && o.geometry.dispose());
    }
    const hex = CABLE_COLORS.find(x => x.id === this.color)?.hex || '#d3202a';
    p.group = this.makeCable(this.terminalPos(p.from), p.end, hex, 0);
    p.group.traverse(o => o.isMesh && (o.raycast = () => {}));
    this.scene.add(p.group);
  }

  setCableHighlight(id) {
    for (const [cid, grp] of this.cableMeshes) {
      const m = grp.userData.tube.material;
      m.emissive.set(cid === id ? '#ff5a2a' : '#000000');
      m.emissiveIntensity = cid === id ? 0.8 : 0;
    }
  }

  /* ---------------------------------------------------------------- câmera */

  setView(name, dur = 1) {
    const v = typeof name === 'string' ? VIEWS[name] : name;
    const p1 = new T.Vector3(...v.pos),
      t1 = new T.Vector3(...v.target);
    if (!dur) {
      this.camera.position.copy(p1);
      this.controls.target.copy(t1);
      this.controls.update();
      this.fly = null;
      return;
    }
    this.fly = { t: 0, dur, p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1, t1 };
  }

  zoom(f) {
    const off = this.camera.position.clone().sub(this.controls.target);
    off.multiplyScalar(f);
    const len = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, off.length()));
    off.setLength(len);
    this.fly = {
      t: 0,
      dur: 0.25,
      p0: this.camera.position.clone(),
      t0: this.controls.target.clone(),
      p1: this.controls.target.clone().add(off),
      t1: this.controls.target.clone(),
    };
  }

  resize() {
    const w = this.el.clientWidth || 1,
      h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ---------------------------------------------------------------- ponteiro */

  setPointer(ev) {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
  }

  /* Alvo sob o ponteiro: tecla da IHM, chave, olho (placa/visor), borne ou (modo remover) cabo. */
  pick() {
    const hits = [];
    const add = (list, kind, fn) => {
      for (const h of this.ray.intersectObjects(list, false)) hits.push({ kind, dist: h.distance, ...fn(h) });
    };
    add(this.pickKeys, 'key', h => ({ id: h.object.userData.key }));
    add(this.pickSwitches, 'switch', h => ({ id: h.object.userData.switch }));
    add(this.pickEyes, 'eye', h => ({ id: h.object.userData.eye }));
    add([this.termHit], 'terminal', h => ({ id: this.termIds[h.instanceId] }));
    if (this.mode === 'remove') {
      const tubes = [...this.cableMeshes.values()].map(g => g.userData.tube);
      add(tubes, 'cable', h => ({ id: h.object.userData.cableId }));
    }
    hits.sort((a, b) => a.dist - b.dist);
    /* Em modo de cabos, um borne perto do ponteiro vence peças atrás dele. */
    return hits[0] || null;
  }

  bindPointer() {
    const el = this.canvas;
    let down = null;
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointermove', ev => {
      this.setPointer(ev);
      const hit = this.pick();
      this.hover = hit;
      if (this.preview) {
        const target = hit?.kind === 'terminal' ? this.terminalPos(hit.id) : this.planePoint();
        if (target) {
          this.preview.end = target;
          this.updatePreview();
        }
      }
      el.style.cursor = hit ? 'pointer' : this.preview ? 'crosshair' : 'grab';
      if (hit?.kind === 'terminal') {
        this.hoverRing.visible = true;
        this.hoverRing.position.copy(this.terminalPos(hit.id));
      } else this.hoverRing.visible = false;
      if (this.mode === 'remove') this.setCableHighlight(hit?.kind === 'cable' ? hit.id : null);
      this.cb.onHover?.(hit, ev.clientX, ev.clientY);
    });
    el.addEventListener('pointerleave', () => {
      this.hoverRing.visible = false;
      this.cb.onHover?.(null);
    });
    el.addEventListener('pointerdown', ev => {
      this.setPointer(ev);
      const hit = this.pick();
      down = { x: ev.clientX, y: ev.clientY, hit, button: ev.button };
      if (hit?.kind === 'key' && ev.button === 0) {
        this.controls.enabled = false;
        this.heldKey = hit.id;
        this.pressKey(hit.id, true);
        this.cb.onKey?.(hit.id, true);
        el.setPointerCapture(ev.pointerId);
      }
    });
    const up = ev => {
      if (this.heldKey) {
        const k = this.heldKey;
        this.heldKey = null;
        this.controls.enabled = true;
        this.pressKey(k, false);
        this.cb.onKey?.(k, false);
        down = null;
        return;
      }
      if (!down) return;
      const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      const hit = down.hit;
      down = null;
      if (moved > 6 || !hit || ev.button !== 0) {
        if (!hit && moved <= 6 && ev.button === 0) this.cb.onEmptyClick?.();
        return;
      }
      if (hit.kind === 'terminal') this.cb.onTerminal?.(hit.id);
      else if (hit.kind === 'cable') this.cb.onCable?.(hit.id);
      else if (hit.kind === 'switch') this.cb.onSwitch?.(hit.id);
      else if (hit.kind === 'eye') this.cb.onEye?.(hit.id);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /* Ponto sob o ponteiro num plano voltado para a câmera, à profundidade do cabo em mãos. */
  planePoint() {
    if (!this.preview) return null;
    const start = this.terminalPos(this.preview.from);
    const n = this.camera.getWorldDirection(new T.Vector3()).negate();
    const plane = new T.Plane().setFromNormalAndCoplanarPoint(n, start.clone().add(new T.Vector3(0, 0, 0.08)));
    const out = new T.Vector3();
    return this.ray.ray.intersectPlane(plane, out) ? out : null;
  }

  /* ---------------------------------------------------------------- loop */

  /* Posição em tela (px, relativa ao contêiner) de um ponto 3D, ou null se estiver atrás da câmera. */
  toScreen(v) {
    const p = v.clone().project(this.camera);
    if (p.z > 1) return null;
    return { x: ((p.x + 1) / 2) * this.el.clientWidth, y: ((1 - p.y) / 2) * this.el.clientHeight };
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (this.fly) {
      this.fly.t += dt / this.fly.dur;
      const k = ease(Math.min(1, this.fly.t));
      this.camera.position.lerpVectors(this.fly.p0, this.fly.p1, k);
      this.controls.target.lerpVectors(this.fly.t0, this.fly.t1, k);
      if (this.fly.t >= 1) this.fly = null;
    }
    this.controls.update();
    /* Anéis de destaque pulsam. */
    const s = 1 + 0.12 * Math.sin(performance.now() / 160);
    this.halos.forEach((h, i) => {
      if (h.visible) {
        const base = (this.haloData[i]?.size || 0.05) / 0.05;
        h.scale.setScalar(base * s);
        h.quaternion.copy(this.camera.quaternion);
      }
    });
    this.hoverRing.quaternion.copy(this.camera.quaternion);
    this._frames++;
    const now = performance.now();
    if (now - this._t0 >= 500) {
      this.fps = Math.round((this._frames * 1000) / (now - this._t0));
      this._frames = 0;
      this._t0 = now;
    }
    this.cb.onFrame?.(dt, this);
    this.renderer.render(this.scene, this.camera);
  }
}
