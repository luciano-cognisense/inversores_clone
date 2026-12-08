/* Geometria e bornes do laboratório (dados puros, em metros). Origem no plano frontal do painel:
   x para a direita, y para cima, z na direção do aluno. Usado pela cena 3D, pelas texturas e pelos testes. */

export const ZF = 0; // plano frontal das placas dos módulos
export const BENCH_Y = 0.72;

const row = (mod, labels, y, x0, pitch, lab = 'above') =>
  labels.map((l, i) => ({ id: `${mod}.${l}`, label: l, x: x0 + i * pitch, y, lab }));

const col = (mod, labels, x, y0, pitch, lab = 'left') =>
  labels.map((l, i) => ({ id: `${mod}.${l}`, label: l, x: x, y: y0 - i * pitch, lab }));

const CONTACTOR_TOP = ['A1', '1', '3', '5', '13', '21', '53', '61'];
const CONTACTOR_BOT = ['A2', '2', '4', '6', '14', '22', '54', '62'];

/* Medidas extraídas de capturas do laboratório original (m, relativas ao centro de cada placa). */
export const ROW_TOP = 2.13;
export const ROW_MID = 1.615;
export const ROW_BOT = 1.1;
export const PANEL_W = 0.38;
export const PANEL_H = 0.443;

const CK_X = [-0.1501, -0.1073, -0.0643, -0.0215, 0.0215, 0.0643, 0.1073, 0.1501];
const place = (mod, ids, xs, y, lab, labels = ids) => ids.map((l, i) => ({ id: `${mod}.${l}`, label: labels[i], x: xs[i], y, lab }));

function contactor(id, title, x, y = ROW_MID) {
  return {
    id,
    kind: 'contactor',
    title,
    x,
    y,
    w: PANEL_W,
    h: PANEL_H,
    terminals: [...place(id, CONTACTOR_TOP, CK_X, -0.0254, 'above'), ...place(id, CONTACTOR_BOT, CK_X, -0.1785, 'below', CONTACTOR_TOP)],
  };
}

const BTN_ROWS = [0.1425, 0.1065, 0.0705, 0.0346];
const BTN_ROWS2 = [-0.0765, -0.1124, -0.1485, -0.1843];
function buttons(id, x, a, b) {
  /* Dois botões empilhados, cada um com quatro contatos (11/12, 13/14, 21/22, 23/24). */
  const terms = [];
  const sec = (n, ys) => {
    [['11', '12'], ['13', '14'], ['21', '22'], ['23', '24']].forEach(([l, r], i) => {
      terms.push(
        { id: `B${n}.${l}`, label: l, x: -0.0555, y: ys[i], lab: 'left' },
        { id: `B${n}.${r}`, label: r, x: 0.0535, y: ys[i], lab: 'right' },
      );
    });
  };
  sec(a, BTN_ROWS);
  sec(b, BTN_ROWS2);
  return { id, kind: 'buttons', title: `Botão ${a}`, title2: `Botão ${b}`, nums: [a, b], x, y: ROW_BOT, w: 0.19, h: PANEL_H, terminals: terms };
}

const LED_Y = [0.1116, -0.0254, -0.1627];
function leds(id, x, nums) {
  const terms = [];
  nums.forEach((n, i) => {
    terms.push(
      { id: `L${n}.X1`, label: 'X1', x: -0.0535, y: LED_Y[i], lab: 'below' },
      { id: `L${n}.X2`, label: 'X2', x: 0.0552, y: LED_Y[i], lab: 'below' },
    );
  });
  return { id, kind: 'leds', title: 'LED', nums, x, y: ROW_BOT, w: 0.19, h: PANEL_H, terminals: terms };
}

const IO_X = [-0.0815, -0.0315, 0.0185, 0.0685];
const ioT = (label, id, ci, y, lab = 'below') => ({ id: `INV.${id}`, label, x: IO_X[ci], y, lab });

const breaker = (id, title, x, y) => ({
  id,
  kind: 'breaker',
  title,
  x,
  y,
  w: PANEL_W,
  h: PANEL_H,
  terminals: [
    ...place(id, ['1', '3', '5'], [-0.1054, -0.0587, -0.0118], -0.0054, 'rb'),
    ...place(id, ['2', '4', '6'], [-0.1109, -0.0641, -0.0174], -0.1902, 'rt'),
    { id: `${id}.13`, label: '13', x: 0.0873, y: -0.0054, lab: 'rb' },
    { id: `${id}.21`, label: '21', x: 0.1371, y: -0.0054, lab: 'rb' },
    { id: `${id}.14`, label: '14', x: 0.0805, y: -0.1902, lab: 'rt' },
    { id: `${id}.22`, label: '22', x: 0.1304, y: -0.1902, lab: 'rt' },
  ],
});
const timer = (id, title, x, y) => ({
  id,
  kind: 'timer',
  title,
  x,
  y,
  w: PANEL_W,
  h: PANEL_H,
  terminals: [
    ...place(id, ['A1', 'B1', '16', '18', '26', '28'], [-0.1273, -0.078, -0.0212, 0.0213, 0.078, 0.1208], -0.0567, 'above'),
    ...place(id, ['A2', '15', '25'], [-0.1273, 0.0175, 0.1167], -0.1965, 'rt'),
  ],
});

export const MODULES = [
  breaker('DJ', 'Disjuntor', -0.7, ROW_MID),
  timer('RT', 'Relé Temporizador 1', -0.3, ROW_MID),
  contactor('K1', 'Contator 1', 0.1),
  contactor('K2', 'Contator 2', 0.5),
  {
    id: 'FU',
    kind: 'fuse',
    title: 'Fusível',
    x: -0.7,
    y: ROW_TOP,
    w: PANEL_W,
    h: PANEL_H,
    terminals: [
      { id: 'FU.A1', label: 'A1', x: -0.1346, y: 0.0574, lab: 'above' },
      { id: 'FU.1', label: '1', x: -0.0916, y: 0.0574, lab: 'above' },
      { id: 'FU.A2', label: 'A2', x: -0.1347, y: -0.0552, lab: 'below' },
      { id: 'FU.2', label: '2', x: -0.0917, y: -0.0553, lab: 'below' },
    ],
  },
  timer('RT2', 'Relé Temporizador 2', -0.3, ROW_TOP),
  contactor('K3', 'Contator 3', 0.1, ROW_TOP),
  contactor('K4', 'Contator 4', 0.5, ROW_TOP),
  {
    id: 'SUP',
    kind: 'supply',
    title: 'Chave geral',
    x: -0.805,
    y: ROW_BOT,
    w: 0.19,
    h: PANEL_H,
    terminals: [
      ...['24V', '0V', '1R', '1S', '1T', '1N'].map((l, i) => ({ id: `SUP.${l}`, label: l, x: 0.073, y: 0.1518 - i * 0.0488, lab: 'above' })),
      { id: 'SUP.PE', label: 'PE', x: 0.073, y: -0.14, lab: 'above', ground: true },
    ],
  },
  {
    id: 'EM',
    kind: 'emergency',
    title: 'Botão de Emergência 1',
    x: -0.615,
    y: ROW_BOT,
    w: 0.19,
    h: PANEL_H,
    terminals: [
      { id: 'EM.11', label: '11', x: 0.0005, y: -0.043, lab: 'right' },
      { id: 'EM.12', label: '12', x: 0.0005, y: -0.1797, lab: 'right' },
    ],
  },
  buttons('B12', -0.42, 1, 2),
  buttons('B34', -0.22, 3, 4),
  leds('L123', -0.025, [1, 2, 3]),
  leds('L456', 0.165, [4, 5, 6]),
  {
    id: 'INV',
    kind: 'inverter-io',
    title: 'Inversor',
    x: 0.5975,
    y: ROW_BOT,
    w: 0.205,
    h: PANEL_H,
    terminals: [
      ioT('R', 'R', 0, 0.192, 'below'),
      ioT('S', 'S', 1, 0.192, 'below'),
      ioT('T', 'T', 2, 0.192, 'below'),
      { ...ioT('PE', 'PE', 3, 0.192, 'below'), ground: true },
      ioT('DI1', 'DI1', 0, 0.128),
      ioT('DI2', 'DI2', 1, 0.128),
      ioT('DI3', 'DI3', 2, 0.128),
      ioT('DI4', 'DI4', 3, 0.128),
      ioT('+', '+', 0, 0.0696),
      ioT('AI1', 'AI1', 2, 0.0696),
      ioT('Ref.', 'REF', 0, 0.0076),
      ioT('NO', 'NO', 1, 0.0076),
      ioT('COM', 'COM', 2, 0.0076),
      ioT('NC', 'NC', 3, 0.0076),
      ioT('-', 'GND2', 0, -0.0543),
      ioT('DO2', 'DO2', 1, -0.0543),
      ioT('AO1', 'AO1', 2, -0.0543),
      ioT('24+', '24P', 1, -0.114),
      ioT('GND', 'GND', 2, -0.114),
      ioT('10+', '10P', 3, -0.114),
      ioT('U', 'U', 0, -0.184, 'below'),
      ioT('V', 'V', 1, -0.184, 'below'),
      ioT('W', 'W', 2, -0.184, 'below'),
      { ...ioT('PE', 'PEo', 3, -0.184, 'below'), ground: true },
    ],
  },
  {
    id: 'MOT',
    kind: 'motor-box',
    title: 'Motor',
    x: 1.3,
    y: 0.835,
    z: 0.7,
    w: 0.3,
    h: 0.22,
    terminals: [
      ...row('MOT', ['U1', 'V1', 'W1'], 0.07, -0.08, 0.08, 'above'),
      { id: 'MOT.T', label: 'T', x: 0, y: 0.0, lab: 'right', ground: true },
      ...row('MOT', ['U2', 'V2', 'W2'], -0.07, -0.08, 0.08, 'below'),
    ],
  },
];

/* Nomes legíveis para dicas e avisos. */
const GROUP_NAMES = {
  SUP: 'Chave geral',
  DJ: 'Disjuntor',
  RT: 'Relé temporizador 1',
  K1: 'Contator 1',
  K2: 'Contator 2',
  FU: 'Fusível',
  RT2: 'Relé temporizador 2',
  K3: 'Contator 3',
  K4: 'Contator 4',
  EM: 'Botão de emergência 1',
  INV: 'Inversor',
  MOT: 'Motor',
};

export const TERMINALS = {};
for (const m of MODULES)
  for (const t of m.terminals) {
    const z = m.z === undefined ? ZF : m.z;
    const group = GROUP_NAMES[m.id] || (m.kind === 'buttons' ? t.id.split('.')[0].replace('B', 'Botão ') : '');
    TERMINALS[t.id] = {
      id: t.id,
      module: m.id,
      label: t.label,
      x: m.x + t.x,
      y: m.y + t.y,
      z,
      ground: !!t.ground,
      name: nameOf(m, t, group),
    };
  }

function nameOf(m, t, group) {
  if (m.kind === 'leds') return `LED ${t.id.split('.')[0].slice(1)} · ${t.label}`;
  if (m.id === 'INV') {
    const side = ['R', 'S', 'T', 'PE'].includes(t.id.split('.')[1]) ? 'alimentação' : '';
    if (t.id === 'INV.PEo') return 'Inversor · PE (saída para o motor)';
    if (t.id === 'INV.PE') return 'Inversor · PE (alimentação)';
    return `Inversor · ${t.label}${side ? ' (' + side + ')' : ''}`;
  }
  return `${group || m.title} · ${t.label}`;
}

/* Ligações do esquema elétrico (Projeto elétrico). Cada par é um cabo; a ordem dentro do par é livre. */
export const REQUIRED = [
  ['SUP.1R', 'DJ.1'],
  ['SUP.1S', 'DJ.3'],
  ['SUP.1T', 'DJ.5'],
  ['DJ.2', 'INV.R'],
  ['DJ.4', 'INV.S'],
  ['DJ.6', 'INV.T'],
  ['SUP.PE', 'INV.PE'],
  ['INV.U', 'MOT.U1'],
  ['INV.V', 'MOT.V1'],
  ['INV.W', 'MOT.W1'],
  ['INV.PEo', 'MOT.T'],
];

/* Fechamento em estrela do motor (380 V): U2, V2 e W2 no mesmo ponto. */
export const STAR = ['MOT.U2', 'MOT.V2', 'MOT.W2'];

export const CABLE_COLORS = [
  { id: 'vermelho', name: 'Vermelho', hex: '#d3202a' },
  { id: 'preto', name: 'Preto', hex: '#1c1c1f' },
  { id: 'azul', name: 'Azul', hex: '#1f4fc8' },
  { id: 'verde', name: 'Verde', hex: '#1f9a3a' },
];
