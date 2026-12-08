/* Texturas desenhadas em canvas: placas dos módulos, face da IHM do CFW500, visor LCD (7 segmentos),
   etiqueta do motor e caixa de ligação. Nenhum arquivo de imagem é necessário. */
import * as T from 'three';

export const PPM = 2000; // pixels por metro nas placas dos módulos

export function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}
export function texOf(canvas, aniso = 8) {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

const INK = '#1b1b1b';

function screw(ctx, x, y, r = 9) {
  ctx.fillStyle = '#9ea3a6';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b6064';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y - r * 0.3);
  ctx.lineTo(x + r * 0.6, y + r * 0.3);
  ctx.stroke();
}

function ground(ctx, x, y, s) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, s * 0.12);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + s);
  ctx.moveTo(x - s * 0.55, y + s);
  ctx.lineTo(x + s * 0.55, y + s);
  ctx.moveTo(x - s * 0.36, y + s * 1.28);
  ctx.lineTo(x + s * 0.36, y + s * 1.28);
  ctx.moveTo(x - s * 0.16, y + s * 1.56);
  ctx.lineTo(x + s * 0.16, y + s * 1.56);
  ctx.stroke();
}

/* ------------------------------------------------------------------ módulos do painel */

export function moduleCanvas(m) {
  const W = Math.round(m.w * PPM),
    H = Math.round(m.h * PPM);
  const px = x => (x + m.w / 2) * PPM;
  const py = y => (m.h / 2 - y) * PPM;
  const M = v => v * PPM;
  return canvasOf(W, H, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#b3b0a6');
    g.addColorStop(1, '#a6a399');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#85837a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.035)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.textBaseline = 'middle';
    const text = (s, x, y, size = 33, align = 'center', bold = false) => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`;
      ctx.textAlign = align;
      ctx.fillText(s, x, y);
    };
    const line = (x1, y1, x2, y2) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    const dash = (x1, y1, x2, y2) => {
      ctx.setLineDash([9, 6]);
      line(x1, y1, x2, y2);
      ctx.setLineDash([]);
    };
    const dot = (x, y, r = 4) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const title = (s, lx, ly, align = 'left') => text(s, px(lx), py(ly), 47, align, false);

    /* Rótulos dos bornes (deslocamentos medidos nas capturas do original). */
    for (const t of m.terminals) {
      const x = px(t.x),
        y = py(t.y);
      if (t.ground) {
        if (m.id === 'SUP') ground(ctx, x - 52, y - 8, 20);
        else if (m.kind === 'inverter-io') ground(ctx, x, t.lab === 'below' ? y + 22 : y - 52, 18);
        else text(t.label, x + 26, y, 33, 'left');
        continue;
      }
      const size = m.kind === 'inverter-io' ? 26 : 33;
      const o = M(0.0235);
      if (t.lab === 'above') text(t.label, x, y - o, size);
      else if (t.lab === 'below') text(t.label, x, y + o, size);
      else if (t.lab === 'left') text(t.label, x - M(0.0245), y, size, 'right');
      else if (t.lab === 'rt') text(t.label, x + M(0.0245), y, size, 'left');
      else if (t.lab === 'rb') text(t.label, x + M(0.0138), y + M(0.0148), size, 'left');
      else text(t.label, x + M(0.0245), y, size, 'left');
    }

    switch (m.kind) {
      case 'contactor': {
        title(m.title, -0.1605, 0.1065);
        const xs = m.terminals.slice(0, 8).map(t => px(t.x));
        const yt = py(-0.0254) + 12,
          yb = py(-0.1785) - 12,
          dy = py(-0.0254 - (0.1785 - 0.0254) * 0.526);
        xs.forEach((x, i) => {
          if (i === 0) {
            line(x, yt, x, py(-0.062));
            ctx.strokeRect(x - 14, py(-0.062), 28, M(0.052));
            line(x, py(-0.11), x, yb);
          } else {
            const nc = i >= 6;
            line(x, yt, x, py(-0.062));
            line(x, py(-0.108), x, yb);
            line(x, py(-0.108), x + 13, py(-0.066));
            if (i <= 3) {
              ctx.beginPath();
              ctx.arc(x + 15, py(-0.062), 4, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (nc) dot(x + 6, py(-0.0786), 3.2);
          }
        });
        dash(xs[0] + 18, dy, xs[7] + 16, dy);
        break;
      }
      case 'timer': {
        title(m.title, 0.001, 0.19, 'center');
        const x0 = px(-0.1273);
        line(x0, py(-0.0567) + 12, x0, py(-0.095));
        ctx.strokeRect(x0 - 14, py(-0.095), 28, M(0.04));
        line(x0, py(-0.135), x0, py(-0.1965) - 12);
        for (const cx of [-0.0212, 0.078]) {
          const a = px(cx);
          line(a, py(-0.0567) + 12, a, py(-0.09));
          line(a, py(-0.09), a + 13, py(-0.13));
          line(a, py(-0.15), a, py(-0.1965) - 12);
        }
        for (const cx of [0.0213, 0.1208]) line(px(cx), py(-0.0567) + 12, px(cx), py(-0.1));
        break;
      }
      case 'breaker': {
        title(m.title, -0.14, 0.0924);
        const xs = [-0.1054, -0.0587, -0.0118];
        const bx = [-0.1109, -0.0641, -0.0174];
        xs.forEach((x0, i) => {
          const x = px(x0);
          line(x, py(-0.0054) + 12, x, py(-0.045));
          line(x, py(-0.045), px(bx[i]) + 13, py(-0.08));
          ctx.strokeRect(px(bx[i]) - 12, py(-0.15), 24, M(0.03));
          text('>', px(bx[i]), py(-0.135), 22);
          line(px(bx[i]), py(-0.15) + M(0.03), px(bx[i]), py(-0.1902) - 12);
        });
        dash(px(-0.12), py(-0.095), px(-0.0), py(-0.095));
        for (const [t, b] of [
          [0.0873, 0.0805],
          [0.1371, 0.1304],
        ]) {
          line(px(t), py(-0.0054) + 12, px(t), py(-0.07));
          line(px(b), py(-0.1902) - 12, px(b), py(-0.13));
          line(px(b), py(-0.13), px(b) + 13, py(-0.075));
        }
        break;
      }
      case 'fuse': {
        title('Fusível', -0.136, 0.149);
        for (const t of m.terminals) {
          if (t.y > 0) line(px(t.x), py(t.y) + 12, px(t.x), py(t.y) + M(0.04));
          else line(px(t.x), py(t.y) - 12, px(t.x), py(t.y) - M(0.04));
        }
        break;
      }
      case 'emergency': {
        title('Botão de', 0.0005, 0.1685, 'center');
        title('Emergência 1', 0.0005, 0.145, 'center');
        line(px(0.0005), py(-0.043) + 12, px(0.0005), py(-0.075));
        line(px(0.0005), py(-0.1797) - 12, px(0.0005), py(-0.145));
        line(px(0.0005), py(-0.075), px(0.0005) + 14, py(-0.145));
        break;
      }
      case 'supply': {
        const plate = (s, x, y, w2, h2, size) => {
          ctx.fillStyle = '#16181a';
          ctx.fillRect(px(x) - M(w2 / 2), py(y) - M(h2 / 2), M(w2), M(h2));
          ctx.fillStyle = '#f2f2f0';
          text(s, px(x), py(y), size, 'center', true);
          ctx.fillStyle = INK;
        };
        plate('BANCADA ENERGIZADA', -0.011, 0.1993, 0.15, 0.024, 26);
        plate('CHAVE GERAL', -0.0043, 0.0869, 0.095, 0.022, 26);
        plate('EMERGÊNCIA', -0.0408, -0.1315, 0.095, 0.022, 26);
        text('0', px(-0.0555), py(0.0369), 36, 'center', true);
        text('1', px(0.0457), py(0.0369), 36, 'center', true);
        break;
      }
      case 'buttons': {
        const pairs = [
          [m.title, 0.2175, [0.1425, 0.1065, 0.0705, 0.0346]],
          [m.title2, 0.0, [-0.0765, -0.1124, -0.1485, -0.1843]],
        ];
        pairs.forEach(([t, ty, rows]) => {
          title(t, 0, ty, 'center');
          rows.forEach((y, i) => {
            const nc = i % 2 === 0;
            const a = px(-0.0555) + 14,
              b = px(0.0535) - 14,
              yy = py(y),
              mx = (a + b) / 2;
            line(a, yy, mx - 14, yy);
            line(mx + 14, yy, b, yy);
            line(mx - 14, yy, mx + 12, yy - (nc ? 0 : 22));
            if (nc) line(mx, yy - 18, mx, yy + 3);
          });
          dash(px(-0.0011), py(rows[0]) - 20, px(-0.0011), py(rows[3]) + 20);
        });
        break;
      }
      case 'leds': {
        const ys = [0.1116, -0.0254, -0.1627];
        m.nums.forEach((n, i) => {
          const y = ys[i];
          title(`LED ${n}`, 0, y + 0.1, 'center');
          text('X1', px(-0.0535), py(y) - M(0.0235), 26);
          text('X2', px(0.0552), py(y) - M(0.0235), 26);
          const yy = py(y),
            c = px(0.0008);
          line(px(-0.0535) + 14, yy, c - M(0.0136), yy);
          line(c + M(0.0136), yy, px(0.0552) - 14, yy);
          ctx.beginPath();
          ctx.arc(c, yy, M(0.0136), 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(c - 8, yy - 11);
          ctx.lineTo(c - 8, yy + 11);
          ctx.lineTo(c + 10, yy);
          ctx.closePath();
          ctx.fill();
        });
        break;
      }
      case 'inverter-io': {
        const sec = (s, y) => text(s, px(0), py(y), 28, 'center');
        sec('Alimentação', 0.192 + 0.0226 + 0.025);
        sec('Entradas Digitais', 0.128 + 0.0226 + 0.02);
        sec('Entrada Analógica', 0.0696 + 0.0226 + 0.02);
        sec('Saída a Relé', 0.0076 + 0.0226 + 0.02);
        sec('Saída a Transistor e Saída Analógica', -0.0543 + 0.0226 + 0.02);
        sec('Fontes', -0.114 + 0.0226 + 0.02);
        sec('Saída Motor Trifásico', -0.184 - 0.0226 - 0.025);
        break;
      }
      case 'blank': {
        text('Laboratório Digital', px(0), py(0.0), 44, 'center', true);
        text('Inversores de Frequência', px(0), py(-0.04), 32, 'center');
        break;
      }
    }
  });
}

/* ------------------------------------------------------------------ caixa de ligação do motor */

export function motorBoxCanvas(m) {
  const W = Math.round(m.w * 2400),
    H = Math.round(m.h * 2400);
  const px = x => (x + m.w / 2) * 2400;
  const py = y => (m.h / 2 - y) * 2400;
  return canvasOf(W, H, (ctx, w, h) => {
    ctx.fillStyle = '#e8e9e6';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b5b8b6';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = INK;
    ctx.font = 'bold 40px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of m.terminals) {
      const x = px(t.x),
        y = py(t.y);
      if (t.lab === 'above') ctx.fillText(t.label, x, y - 46);
      else if (t.lab === 'below') ctx.fillText(t.label, x, y + 46);
      else ctx.fillText(t.label, x + 50, y);
    }
    ctx.fillStyle = '#f2c200';
    ctx.beginPath();
    const cx = px(0.125),
      cy = py(0.0);
    ctx.moveTo(cx, cy - 56);
    ctx.lineTo(cx + 54, cy + 40);
    ctx.lineTo(cx - 54, cy + 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy - 22);
    ctx.lineTo(cx - 10, cy + 8);
    ctx.lineTo(cx + 4, cy + 8);
    ctx.lineTo(cx - 8, cy + 30);
    ctx.stroke();
  });
}

/* ------------------------------------------------------------------ etiqueta do motor (A22) */

export function nameplateCanvas() {
  return canvasOf(1000, 640, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#6c7072');
    g.addColorStop(1, '#585c5e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#eef0ef';
    ctx.strokeStyle = '#eef0ef';
    ctx.lineWidth = 2;
    ctx.textBaseline = 'middle';
    const t = (s, x, y, size = 18, align = 'left', bold = false) => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px Arial`;
      ctx.textAlign = align;
      ctx.fillText(s, x, y);
    };
    t('A22', 60, 52, 54, 'left', true);
    t('12345678', 940, 40, 20, 'right', true);
    ctx.strokeRect(24, 100, 952, 330);
    for (const y of [138, 176, 214, 252, 290]) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(976, y);
      ctx.stroke();
    }
    t('kW(HP-cv)', 44, 120, 15);
    t('0,55(0,75)', 170, 120, 16, 'left', true);
    t('CARC.', 330, 112, 11);
    t('FRAME', 330, 126, 11);
    t('71', 400, 120, 16, 'left', true);
    t('MOTOR DE INDUÇÃO - GAIOLA', 780, 120, 17, 'center');
    t('220/380', 44, 157, 17, 'left', true);
    t('V', 330, 157, 15);
    t('3,05/1,77', 680, 157, 17, 'left', true);
    t('A', 940, 157, 15);
    t('RPM', 44, 195, 15);
    t('1690', 120, 195, 17, 'left', true);
    t('Hz', 330, 195, 15);
    t('60', 400, 195, 17, 'left', true);
    t('FS', 520, 195, 15);
    t('1,15', 570, 195, 17, 'left', true);
    t('FP', 700, 195, 15);
    t('0,69', 750, 195, 17, 'left', true);
    t('Ip/In', 860, 195, 15);
    t('5,3', 930, 195, 17, 'left', true);
    t('REND', 44, 233, 15);
    t('69,0', 130, 233, 17, 'left', true);
    t('AMB 40°C', 330, 233, 15);
    t('ISOL F', 470, 233, 15);
    t('ΔT 80 K', 620, 233, 15);
    t('IP55', 330, 271, 15, 'left', true);
    t('REG S1', 470, 271, 15);
    t('ALT 1000', 620, 271, 15);
    t('CAT N', 44, 271, 15);
    t('Kg', 920, 233, 15);
    t('6200-ZZ', 880, 270, 15);
    for (const [x0, v] of [
      [100, '220V'],
      [520, '380V'],
    ]) {
      ctx.save();
      ctx.translate(x0 - 40, 360);
      ctx.rotate(-Math.PI / 2);
      t(v, 0, 0, 17, 'center', true);
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const cx = x0 + i * 90 + 30,
          cy = 346;
        ctx.beginPath();
        ctx.arc(cx, cy - 20, 10, 0, 7);
        ctx.arc(cx, cy + 20, 10, 0, 7);
        ctx.stroke();
        t(['U1', 'V1', 'W1'][i], cx, cy + 56, 14, 'center');
        t(['W2', 'U2', 'V2'][i], cx, cy - 56, 14, 'center');
      }
    }
    t('MOBIL POLYREX EM', 860, 410, 11);
    ctx.font = 'bold 74px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('CE', 500, 500);
    t('NBR 17094-1', 500, 560, 14, 'center');
  });
}

/* ------------------------------------------------------------------ IHM do CFW500 */

/* Coordenadas em metros, origem no centro do corpo do inversor. */
export const HMI = {
  w: 0.215,
  h: 0.44,
  lcd: { x: 0, y: 0.132, w: 0.152, h: 0.092 },
  keys: {
    esc: { x: -0.058, y: 0.0713, w: 0.04, h: 0.02, label: 'BACK\nESC' },
    enter: { x: 0.055, y: 0.0713, w: 0.04, h: 0.02, label: 'ENTER\nMENU' },
    up: { x: 0, y: 0.0655, w: 0.05, h: 0.026 },
    down: { x: 0, y: 0.0335, w: 0.05, h: 0.026 },
    rev: { x: -0.06, y: 0.0275, r: 0.0145 },
    locrem: { x: -0.0337, y: 0.0072, r: 0.0125 },
    jog: { x: 0.0, y: -0.004, r: 0.0125 },
    stop: { x: 0.0327, y: 0.0035, r: 0.0125 },
    start: { x: 0.0585, y: 0.0275, r: 0.0145 },
  },
};
const FACE_PPM = 2400;

export function hmiFaceCanvas() {
  const W = Math.round(HMI.w * FACE_PPM),
    H = Math.round(HMI.h * FACE_PPM);
  const px = x => (x + HMI.w / 2) * FACE_PPM;
  const py = y => (HMI.h / 2 - y) * FACE_PPM;
  return canvasOf(W, H, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#cdd1d6');
    g.addColorStop(0.5, '#e3e6ea');
    g.addColorStop(1, '#c6cad0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    /* Moldura azul-marinho da IHM. */
    const r = 34;
    const x0 = px(-0.1),
      x1 = px(0.1),
      y0 = py(0.205),
      y1 = py(-0.045);
    ctx.fillStyle = '#26307a';
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x1, y0, x1, y1, r);
    ctx.arcTo(x1, y1, x0, y1, r);
    ctx.arcTo(x0, y1, x0, y0, r);
    ctx.arcTo(x0, y0, x1, y0, r);
    ctx.fill();
    ctx.fillStyle = '#10163d';
    ctx.fillRect(px(-HMI.lcd.w / 2 - 0.006), py(HMI.lcd.y + HMI.lcd.h / 2 + 0.006), (HMI.lcd.w + 0.012) * FACE_PPM, (HMI.lcd.h + 0.012) * FACE_PPM);
    /* Teclas. */
    const k = HMI.keys;
    const rect = (key, fill, label, tc) => {
      const s = k[key];
      const x = px(s.x - s.w / 2),
        y = py(s.y + s.h / 2);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, s.w * FACE_PPM, s.h * FACE_PPM, 12);
      ctx.fill();
      if (label) {
        ctx.fillStyle = tc;
        ctx.font = 'bold 15px Arial';
        ctx.textAlign = 'center';
        label.split('\n').forEach((l, i, a) => ctx.fillText(l, px(s.x), py(s.y) + (i - (a.length - 1) / 2) * 17 + 5));
      }
    };
    rect('esc', '#8e93b8', k.esc.label, '#5a6090');
    rect('enter', '#8e93b8', k.enter.label, '#5a6090');
    for (const key of ['up', 'down']) {
      const s = k[key];
      ctx.fillStyle = '#9ea3c6';
      ctx.beginPath();
      ctx.roundRect(px(s.x - s.w / 2), py(s.y + s.h / 2), s.w * FACE_PPM, s.h * FACE_PPM, 18);
      ctx.fill();
      ctx.fillStyle = '#4b5185';
      ctx.beginPath();
      const cx = px(s.x),
        cy = py(s.y),
        d = key === 'up' ? -1 : 1;
      ctx.moveTo(cx - 20, cy - d * 8);
      ctx.lineTo(cx + 20, cy - d * 8);
      ctx.lineTo(cx, cy + d * 10);
      ctx.closePath();
      ctx.fill();
    }
    const circle = (key, fill, draw) => {
      const s = k[key];
      const cx = px(s.x),
        cy = py(s.y),
        rr = s.r * FACE_PPM;
      ctx.fillStyle = '#1a2160';
      ctx.beginPath();
      ctx.arc(cx, cy, rr + 7, 0, 7);
      ctx.fill();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, 7);
      ctx.fill();
      draw(cx, cy, rr);
    };
    circle('rev', '#2f4aa8', (cx, cy, r2) => {
      ctx.strokeStyle = '#cfd6ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r2 * 0.55, 0.4, 5.4);
      ctx.stroke();
      ctx.fillStyle = '#cfd6ff';
      ctx.beginPath();
      ctx.moveTo(cx + r2 * 0.1, cy - r2 * 0.9);
      ctx.lineTo(cx + r2 * 0.55, cy - r2 * 0.45);
      ctx.lineTo(cx - r2 * 0.2, cy - r2 * 0.4);
      ctx.fill();
    });
    circle('locrem', '#2f4aa8', (cx, cy) => {
      ctx.fillStyle = '#e8ebff';
      ctx.font = 'bold 12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('LOC', cx, cy - 2);
      ctx.fillText('REM', cx, cy + 12);
    });
    circle('jog', '#2f4aa8', (cx, cy) => {
      ctx.fillStyle = '#e8ebff';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('JOG', cx, cy + 5);
    });
    circle('stop', '#d9232d', (cx, cy, r2) => {
      ctx.strokeStyle = '#ffd9db';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r2 * 0.5, 0, 7);
      ctx.stroke();
    });
    circle('start', '#1fa245', (cx, cy, r2) => {
      ctx.fillStyle = '#e6ffe9';
      ctx.fillRect(cx - 3, cy - r2 * 0.5, 7, r2);
    });
    /* Parte inferior: identificação. */
    ctx.fillStyle = '#4a5b73';
    ctx.font = 'bold 56px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('WEG', px(-0.095), py(-0.1));
    ctx.fillStyle = '#7b8795';
    ctx.font = 'bold 50px Arial';
    ctx.fillText('CFW500', px(-0.03), py(-0.105));
    ctx.font = '13px Arial';
    ctx.fillText('VECTOR INVERTER', px(-0.03), py(-0.12));
    ctx.fillStyle = '#9aa2ab';
    for (let i = 0; i < 6; i++) ctx.fillRect(px(-0.095), py(-0.15 - i * 0.008), 0.19 * FACE_PPM, 3);
    ctx.fillStyle = '#d9a400';
    ctx.beginPath();
    ctx.moveTo(px(-0.09), py(-0.2));
    ctx.lineTo(px(-0.07), py(-0.2));
    ctx.lineTo(px(-0.08), py(-0.218));
    ctx.closePath();
    ctx.fill();
  });
}

/* ------------------------------------------------------------------ visor LCD de 7 segmentos */

const SEG = {
  0: 'abcdef',
  1: 'bc',
  2: 'abdeg',
  3: 'abcdg',
  4: 'bcfg',
  5: 'acdfg',
  6: 'acdefg',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
  P: 'abefg',
  '-': 'g',
  r: 'eg',
  E: 'adefg',
  A: 'abcefg',
  H: 'bcefg',
};

function digit(ctx, ch, x, y, w, h, th, on, off) {
  const segs = SEG[ch] || '';
  const mid = y + h / 2;
  const sk = h * 0.1;
  const poly = (pts, lit) => {
    ctx.fillStyle = lit ? on : off;
    ctx.beginPath();
    pts.forEach(([px_, py_], i) => {
      const sx = px_ + sk * (1 - (py_ - y) / h);
      i ? ctx.lineTo(sx, py_) : ctx.moveTo(sx, py_);
    });
    ctx.closePath();
    ctx.fill();
  };
  const hseg = (yy, lit) =>
    poly(
      [
        [x + th * 0.6, yy],
        [x + th * 1.1, yy - th / 2],
        [x + w - th * 1.1, yy - th / 2],
        [x + w - th * 0.6, yy],
        [x + w - th * 1.1, yy + th / 2],
        [x + th * 1.1, yy + th / 2],
      ],
      lit,
    );
  const vseg = (xx, y0, y1, lit) =>
    poly(
      [
        [xx, y0 + th * 0.6],
        [xx + th / 2, y0 + th * 1.1],
        [xx + th / 2, y1 - th * 1.1],
        [xx, y1 - th * 0.6],
        [xx - th / 2, y1 - th * 1.1],
        [xx - th / 2, y0 + th * 1.1],
      ],
      lit,
    );
  hseg(y + th / 2, segs.includes('a'));
  hseg(mid, segs.includes('g'));
  hseg(y + h - th / 2, segs.includes('d'));
  vseg(x + w - th / 2, y, mid, segs.includes('b'));
  vseg(x + w - th / 2, mid, y + h, segs.includes('c'));
  vseg(x + th / 2, mid, y + h, segs.includes('e'));
  vseg(x + th / 2, y, mid, segs.includes('f'));
}

/* Texto alinhado à direita em 7 segmentos; o ponto decimal é desenhado entre os dígitos. */
function seg7(ctx, str, xr, y, h, on, off) {
  const w = h * 0.55,
    th = h * 0.13,
    gap = h * 0.22;
  const chars = [];
  for (const ch of str) {
    if (ch === '.') chars[chars.length - 1].dot = true;
    else chars.push({ ch });
  }
  let x = xr - chars.length * (w + gap);
  for (const c of chars) {
    digit(ctx, c.ch, x, y, w, h, th, on, off);
    if (c.dot) {
      ctx.fillStyle = on;
      ctx.fillRect(x + w + gap * 0.3, y + h - th * 1.2, th * 1.1, th * 1.1);
    }
    x += w + gap;
  }
}

export function paintLcd(ctx, W, H, d, blink = true) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  const lit = d && d.lit;
  bg.addColorStop(0, lit ? '#cfee2a' : '#9fb08a');
  bg.addColorStop(1, lit ? '#b9dc1c' : '#8d9f78');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (!lit) return;
  const on = '#16200a',
    off = 'rgba(22,32,10,0.06)';
  ctx.fillStyle = on;
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'left';
  if (d.param) ctx.fillText('PARAM', 22, 34);
  ctx.fillText(d.loc, d.param ? 150 : 22, 34);
  /* Seta de sentido de giro. */
  ctx.strokeStyle = on;
  ctx.lineWidth = 5;
  ctx.beginPath();
  const dir = d.dir;
  ctx.arc(52, 92, 16, dir > 0 ? 3.6 : 5.8, dir > 0 ? 6.0 : 8.2);
  ctx.stroke();
  ctx.beginPath();
  const ax = dir > 0 ? 70 : 34;
  ctx.moveTo(ax - 7, 78);
  ctx.lineTo(ax + 7, 78);
  ctx.lineTo(ax, 90);
  ctx.fill();
  if (d.locked && blink) {
    ctx.fillStyle = 'rgba(22,32,10,0.15)';
    ctx.fillRect(0, 0, W, H);
  }
  if (d.text) {
    ctx.fillStyle = on;
    ctx.font = 'bold 118px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(d.text, W / 2, H / 2 + 30);
  } else {
    const showBig = !(d.edit && !blink);
    seg7(ctx, d.small || '', W - 24, 36, 66, on, off);
    if (showBig) seg7(ctx, d.big || '', W - 26, 118, 160, on, off);
    if (d.unit) {
      ctx.fillStyle = on;
      ctx.font = 'bold 28px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(d.unit, 24, 214);
    }
  }
  if (d.progress !== undefined) {
    ctx.fillStyle = on;
    ctx.fillRect(40, H - 70, (W - 80) * d.progress, 18);
    ctx.strokeStyle = on;
    ctx.strokeRect(40, H - 70, W - 80, 18);
  }
  /* Barra de velocidade (0, 50, 100 %). */
  ctx.fillStyle = on;
  ctx.font = '20px Arial';
  ctx.textAlign = 'center';
  for (const [i, s] of ['0', '50', '100'].entries()) ctx.fillText(s, 50 + i * ((W - 100) / 2), H - 18);
  const n = 26;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i / n < d.bar ? on : 'rgba(22,32,10,0.12)';
    ctx.fillRect(50 + i * ((W - 100) / n), H - 44, (W - 100) / n - 3, 12);
  }
}

/* Disco do eixo com setores pretos e brancos para tornar a rotação visível. */
export function rotorCanvas() {
  return canvasOf(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e9ecef';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#14171a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.arc(128, 128, 128, (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + Math.PI / 3);
      ctx.fill();
    }
    ctx.fillStyle = '#8b9096';
    ctx.beginPath();
    ctx.arc(128, 128, 22, 0, 7);
    ctx.fill();
  });
}

export function groundMark() {
  return null;
}
