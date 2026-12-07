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

function contactor(id, title, x) {
  return {
    id,
    kind: 'contactor',
    title,
    x,
    y: 1.585,
    w: 0.4,
    h: 0.5,
    terminals: [
      ...row(id, CONTACTOR_TOP, 0.045, -0.1575, 0.045, 'above'),
      ...row(id, CONTACTOR_BOT, -0.195, -0.1575, 0.045, 'below'),
    ],
  };
}

function buttons(id, x, a, b) {
  /* Dois botões empilhados: a e b são os números dos botões (ex.: 1 e 2). */
  const terms = [];
  const sec = (n, top, base) => {
    const [t1, t2, t3, t4] = base;
    terms.push(
      { id: `B${n}.${t1}`, label: t1, x: -0.065, y: top - 0.125, lab: 'left' },
      { id: `B${n}.${t2}`, label: t2, x: 0.065, y: top - 0.125, lab: 'right' },
      { id: `B${n}.${t3}`, label: t3, x: -0.065, y: top - 0.185, lab: 'left' },
      { id: `B${n}.${t4}`, label: t4, x: 0.065, y: top - 0.185, lab: 'right' },
    );
  };
  sec(a, 0.245, ['11', '12', '13', '14']);
  sec(b, 0.0, ['21', '22', '23', '24']);
  return { id, kind: 'buttons', title: `Botão ${a}`, title2: `Botão ${b}`, nums: [a, b], x, y: 1.04, w: 0.2, h: 0.5, terminals: terms };
}

function leds(id, x, nums) {
  const terms = [];
  nums.forEach((n, i) => {
    const top = 0.25 - i * 0.1667;
    terms.push(
      { id: `L${n}.X1`, label: 'X1', x: -0.07, y: top - 0.128, lab: 'below' },
      { id: `L${n}.X2`, label: 'X2', x: 0.07, y: top - 0.128, lab: 'below' },
    );
  });
  return { id, kind: 'leds', title: 'LED', nums, x, y: 1.04, w: 0.2, h: 0.5, terminals: terms };
}

const IO_X = [-0.0825, -0.0275, 0.0275, 0.0825];
const ioT = (label, id, ci, y, lab = 'below') => ({ id: `INV.${id}`, label, x: IO_X[ci], y, lab });

export const MODULES = [
  {
    id: 'DJ',
    kind: 'breaker',
    title: 'Disjuntor',
    x: -0.8,
    y: 1.585,
    w: 0.3,
    h: 0.5,
    terminals: [
      ...row('DJ', ['1', '3', '5'], 0.0, -0.07, 0.05, 'below'),
      ...row('DJ', ['2', '4', '6'], -0.205, -0.07, 0.05, 'below'),
    ],
  },
  {
    id: 'RT',
    kind: 'timer',
    title: 'Relé Temporizador 1',
    x: -0.51,
    y: 1.585,
    w: 0.28,
    h: 0.5,
    terminals: [
      ...row('RT', ['A1', 'B1', '16', '18', '26', '28'], 0.045, -0.1, 0.04, 'above'),
      { id: 'RT.A2', label: 'A2', x: -0.1, y: -0.195, lab: 'below' },
      { id: 'RT.15', label: '15', x: -0.02, y: -0.195, lab: 'below' },
      { id: 'RT.25', label: '25', x: 0.06, y: -0.195, lab: 'below' },
    ],
  },
  contactor('K1', 'Contator 1', -0.17),
  contactor('K2', 'Contator 2', 0.23),
  { id: 'BLK', kind: 'blank', title: '', x: 0.56, y: 1.585, w: 0.26, h: 0.5, terminals: [] },
  {
    id: 'SUP',
    kind: 'supply',
    title: 'Chave geral',
    x: -0.8,
    y: 1.04,
    w: 0.3,
    h: 0.5,
    terminals: [
      ...col('SUP', ['24V', '0V', '1R', '1S', '1T', '1N'], 0.105, 0.19, 0.045, 'left'),
      { id: 'SUP.PE', label: 'PE', x: 0.105, y: 0.19 - 6 * 0.045, lab: 'left', ground: true },
    ],
  },
  buttons('B12', -0.55, 1, 2),
  buttons('B34', -0.35, 3, 4),
  leds('L123', -0.15, [1, 2, 3]),
  leds('L456', 0.05, [4, 5, 6]),
  {
    id: 'INV',
    kind: 'inverter-io',
    title: 'Inversor',
    x: 0.525,
    y: 1.04,
    w: 0.29,
    h: 0.5,
    terminals: [
      ioT('R', 'R', 0, 0.195, 'below'),
      ioT('S', 'S', 1, 0.195, 'below'),
      ioT('T', 'T', 2, 0.195, 'below'),
      { ...ioT('PE', 'PE', 3, 0.195, 'below'), ground: true },
      ioT('DI1', 'DI1', 0, 0.12),
      ioT('DI2', 'DI2', 1, 0.12),
      ioT('DI3', 'DI3', 2, 0.12),
      ioT('DI4', 'DI4', 3, 0.12),
      ioT('+', '+', 0, 0.048),
      ioT('AI1', 'AI1', 2, 0.048),
      ioT('Ref.', 'REF', 0, -0.027),
      ioT('NO', 'NO', 1, -0.027),
      ioT('COM', 'COM', 2, -0.027),
      ioT('NC', 'NC', 3, -0.027),
      ioT('-', 'GND2', 0, -0.102),
      ioT('DO2', 'DO2', 1, -0.102),
      ioT('AO1', 'AO1', 2, -0.102),
      ioT('24+', '24P', 1, -0.176),
      ioT('GND', 'GND', 2, -0.176),
      ioT('10+', '10P', 3, -0.176),
      ioT('U', 'U', 0, -0.225, 'above'),
      ioT('V', 'V', 1, -0.225, 'above'),
      ioT('W', 'W', 2, -0.225, 'above'),
      { ...ioT('PE', 'PEo', 3, -0.225, 'above'), ground: true },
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
