/* Sala de aula/oficina do laboratório (procedural): teto com eletrocalhas, cartazes, armário, lixeiras,
   quadro branco, quadro elétrico, bancadas de computadores com monitores e cadeiras. */
import * as T from 'three';

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
const plane = (parent, tex, x, y, z, w, h, ry = 0, basic = false) => {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), basic ? new T.MeshBasicMaterial({ map: tex }) : new T.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
};

function posterTexVec() {
  return canvasTex(512, 720, (c, w, h) => {
    c.fillStyle = '#f1a91c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#17389a';
    c.beginPath();
    c.moveTo(w * 0.28, 0);
    c.lineTo(w, 0);
    c.lineTo(w, h);
    c.lineTo(w * 0.05, h);
    c.closePath();
    c.fill();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = 'bold 30px Arial';
    c.fillText('APRENDIZAGEM', w * 0.66, 170);
    c.fillText('INDUSTRIAL', w * 0.66, 205);
    c.font = 'italic bold 78px Arial';
    c.fillText('SENAI', w * 0.66, 285);
    c.font = 'bold 44px Arial';
    c.fillText('EXPERIÊNCIA', w * 0.66, 470);
    c.font = '24px Arial';
    c.fillText('QUE', w * 0.5, 505);
    c.font = 'bold 66px Arial';
    c.fillText('ABRE', w * 0.7, 520);
    c.font = '30px Arial';
    c.fillText('PORTAS', w * 0.7, 560);
    c.fillStyle = '#233f8a';
    c.beginPath();
    c.arc(w * 0.2, h * 0.55, 90, 0, 7);
    c.fill();
    c.fillRect(w * 0.02, h * 0.62, 190, 300);
  });
}
function monitorTex() {
  return canvasTex(256, 144, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0b1f6b');
    g.addColorStop(1, '#2a6ad8');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.font = 'italic bold 18px Arial';
    c.textAlign = 'center';
    c.fillText('SENAI', w / 2, h / 2 + 6);
    c.fillStyle = '#ffffff55';
    for (let i = 0; i < 5; i++) c.fillRect(8, 10 + i * 18, 12, 12);
  });
}
function boardTex() {
  return canvasTex(512, 320, (c, w, h) => {
    c.fillStyle = '#f4f6f7';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#3b6fb5';
    c.lineWidth = 2;
    c.font = '14px Arial';
    c.fillStyle = '#3b6fb5';
    c.fillText('INVERSOR', 40, 40);
    c.strokeRect(30, 60, 200, 120);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(60 + i * 24, 60);
      c.lineTo(60 + i * 24, 180);
      c.stroke();
    }
    c.beginPath();
    c.arc(300, 120, 28, 0, 7);
    c.stroke();
    c.fillText('M 3~', 288, 124);
    c.beginPath();
    for (let x = 30; x < 480; x += 6) c.lineTo(x, 240 + Math.sin(x / 16) * 18);
    c.stroke();
    c.fillText('Frequência (Hz)', 340, 60);
    c.fillText('Tensão (V)', 340, 80);
  });
}
function noticeTex() {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c1121f';
    c.fillRect(0, 0, w, 36);
    c.fillStyle = '#fff';
    c.font = 'bold 22px Arial';
    c.textAlign = 'center';
    c.fillText('AVISO', w / 2, 27);
    c.fillStyle = '#333';
    for (let i = 0; i < 5; i++) c.fillRect(14, 52 + i * 14, 100 - (i % 2) * 20, 4);
  });
}
function floorTex() {
  return canvasTex(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = '#b8b5ae';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) {
        c.fillStyle = `rgba(${i % 2 ? '255,255,255' : '60,60,60'},0.12)`;
        c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    },
    [10, 10],
  );
}

export function buildRoom({ scene, box, cyl, mat }) {
  const g = new T.Group();
  scene.add(g);
  const X0 = -3.4,
    X1 = 5.0,
    Z0 = -0.3,
    Z1 = 9,
    H = 3.05;
  const wall = '#ebe8e0';
  /* Piso, paredes e teto. */
  const floor = new T.Mesh(new T.PlaneGeometry(X1 - X0, Z1 - Z0), new T.MeshStandardMaterial({ map: floorTex(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  floor.receiveShadow = true;
  g.add(floor);
  box(g, (X0 + X1) / 2, H / 2, Z0 - 0.02, X1 - X0, H, 0.04, wall, 0, 0.95);
  box(g, X0 - 0.02, H / 2, (Z0 + Z1) / 2, 0.04, H, Z1 - Z0, wall, 0, 0.95);
  box(g, X1 + 0.02, H / 2, (Z0 + Z1) / 2, 0.04, H, Z1 - Z0, wall, 0, 0.95);
  box(g, (X0 + X1) / 2, H + 0.02, (Z0 + Z1) / 2, X1 - X0, 0.04, Z1 - Z0, '#dcdbd6', 0, 0.95);
  box(g, (X0 + X1) / 2, 0.06, Z0 + 0.01, X1 - X0, 0.12, 0.02, '#a9a69f');
  /* Eletrocalhas e vigas do teto. */
  for (const x of [-1.6, 0.35, 2.3, 4.0]) {
    box(g, x, H - 0.06, (Z0 + Z1) / 2, 0.12, 0.1, Z1 - Z0, '#8e9498', 0.6, 0.5);
    box(g, x, H - 0.1, (Z0 + Z1) / 2, 0.08, 0.02, Z1 - Z0, '#6d7377', 0.6, 0.5);
  }
  box(g, 0.8, H - 0.14, 1.2, 5.6, 0.12, 0.14, '#9aa0a4', 0.6, 0.5);
  box(g, 0.8, H - 0.14, 3.6, 5.6, 0.12, 0.14, '#9aa0a4', 0.6, 0.5);
  /* Luminárias. */
  for (const z of [0.6, 2.6, 4.6]) {
    box(g, 0.2, H - 0.14, z, 1.5, 0.08, 0.35, '#c9cbcc', 0.2);
    const l = new T.Mesh(new T.BoxGeometry(1.3, 0.02, 0.12), new T.MeshBasicMaterial({ color: '#ffffff' }));
    l.position.set(0.2, H - 0.19, z);
    g.add(l);
  }
  /* Cabo/tubo vermelho de alimentação e cabo preto. */
  cyl(g, 0.7, H - 0.6, 0.0, 0.03, 1.0, '#c4251f', 'y', 0.1, 0.5);
  box(g, 0.7, 2.47, 0.0, 0.13, 0.06, 0.1, '#c4251f');
  const black = new T.CatmullRomCurve3([new T.Vector3(-0.5, 2.9, 0.4), new T.Vector3(-0.1, 2.5, 0.2), new T.Vector3(0.4, 2.45, 0.0)]);
  g.add(new T.Mesh(new T.TubeGeometry(black, 12, 0.008, 5), mat('#111')));
  /* Cartazes (recorte real). */
  const ptex = new T.TextureLoader().load('./img/cartaz.jpg');
  ptex.colorSpace = T.SRGBColorSpace;
  for (const x of [-2.0, 2.9]) plane(g, ptex, x, 1.75, Z0 + 0.005, 0.85, 0.76);
  /* Quadro branco, avisos e quadro elétrico (parede de fundo, à direita do rack). */
  box(g, 1.75, 1.55, Z0 + 0.02, 1.1, 0.75, 0.03, '#d7dadc', 0.3);
  plane(g, boardTex(), 1.75, 1.55, Z0 + 0.04, 1.04, 0.69);
  for (let i = 0; i < 4; i++) plane(g, noticeTex(), 2.42, 1.95 - i * 0.2, Z0 + 0.01, 0.17, 0.17);
  box(g, 2.8, 1.45, Z0 + 0.04, 0.42, 0.55, 0.08, '#aeb2b5', 0.4);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 5; i++) cyl(g, 2.65 + i * 0.07, 1.55 - r * 0.12, Z0 + 0.09, 0.012, 0.01, i % 2 ? '#ff4a3a' : '#e8362a', 'z', 0, 0.3);
  /* Ventiladores e caixas de som. */
  for (const x of [-1.1, 3.3]) {
    cyl(g, x, 2.0, Z0 + 0.12, 0.2, 0.03, '#6a7075', 'z', 0.4, 0.5);
    box(g, x, 2.0, Z0 + 0.05, 0.05, 0.4, 0.1, '#2b2f33');
    box(g, x + 0.28, 1.85, Z0 + 0.12, 0.22, 0.34, 0.18, '#1d1f21');
  }
  /* Armário azul-turquesa com portas escuras, caixas e lixeiras. */
  const teal = '#1f8d9c';
  box(g, X0 + 0.3, 0.95, 0.9, 0.5, 1.9, 1.4, teal, 0.3, 0.5);
  for (let i = 0; i < 2; i++) box(g, X0 + 0.56, 0.9, 0.55 + i * 0.7, 0.02, 1.5, 0.58, '#16191b', 0.2, 0.4);
  box(g, X0 + 0.3, 2.05, 0.7, 0.4, 0.22, 0.7, '#c9d3d6', 0, 0.3);
  box(g, X0 + 0.3, 2.28, 0.8, 0.4, 0.22, 0.6, '#d8e0e2', 0, 0.3);
  [
    ['#1f4fd0', 0.9],
    ['#f2c316', 1.28],
    ['#d33a2a', 1.66],
  ].forEach(([c, z]) => box(g, X0 + 1.05, 0.28, z + 0.5, 0.34, 0.56, 0.34, c, 0, 0.55));
  /* Bancadas de computador (à direita), monitores e cadeiras. */
  const desk = (x, z, len) => {
    box(g, x, 0.74, z, 0.75, 0.04, len, '#eeeae0', 0, 0.6);
    box(g, x, 0.37, z - len / 2 + 0.05, 0.7, 0.74, 0.04, '#e6e2d6');
    box(g, x, 0.37, z + len / 2 - 0.05, 0.7, 0.74, 0.04, '#e6e2d6');
    const n = Math.floor(len / 0.9);
    for (let i = 0; i < n; i++) {
      const zz = z - len / 2 + 0.45 + i * 0.9;
      const mon = new T.Mesh(new T.BoxGeometry(0.03, 0.34, 0.5), [mat('#111'), mat('#111'), mat('#111'), mat('#111'), mat('#111'), mat('#111')]);
      mon.position.set(x + 0.2, 1.0, zz);
      g.add(mon);
      plane(g, monitorTex(), x + 0.183, 1.0, zz, 0.46, 0.3, -Math.PI / 2, true);
      box(g, x + 0.2, 0.8, zz, 0.12, 0.04, 0.2, '#222');
      box(g, x - 0.05, 0.84, zz, 0.2, 0.1, 0.18, '#d0d0cc');
      /* Cadeira azul. */
      box(g, x - 0.55, 0.46, zz, 0.45, 0.07, 0.45, '#1c55b8', 0, 0.8);
      box(g, x - 0.76, 0.72, zz, 0.07, 0.42, 0.42, '#25272a', 0, 0.8);
      cyl(g, x - 0.55, 0.23, zz, 0.025, 0.42, '#303236', 'y');
      box(g, x - 0.55, 0.03, zz, 0.5, 0.05, 0.05, '#2a2c2f');
      box(g, x - 0.55, 0.03, zz, 0.05, 0.05, 0.5, '#2a2c2f');
    }
  };
  desk(3.9, 2.6, 4.2);
  desk(2.55, 4.0, 2.7);
  return g;
}
