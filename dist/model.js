/* Lógica do laboratório (sem DOM nem WebGL): ligações, inversor CFW500 (IHM, parâmetros e dinâmica),
   etapas, dicas e verificação, conforme o Anexo 1 (checklist) da Caracterização de Aplicação.
   Testável em Node (tests/*.mjs). */
import { REQUIRED, STAR, TERMINALS } from './layout.js';

/* ------------------------------------------------------------------ ligações */

const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const REQ_KEYS = new Set(REQUIRED.map(([a, b]) => key(a, b)));
const STAR_KEYS = new Set([key(STAR[0], STAR[1]), key(STAR[1], STAR[2]), key(STAR[0], STAR[2])]);
export const MAX_PER_TERMINAL = 3;

/* Operações 02 a 14 do checklist, na ordem. */
export const WIRING_OPS = [
  ['SUP.1R', 'DJ.1'],
  ['SUP.1S', 'DJ.3'],
  ['SUP.1T', 'DJ.5'],
  ['DJ.2', 'INV.R'],
  ['DJ.4', 'INV.S'],
  ['DJ.6', 'INV.T'],
  ['INV.PE', 'SUP.PE'],
  ['MOT.U2', 'MOT.V2'],
  ['MOT.V2', 'MOT.W2'],
  ['MOT.U1', 'INV.U'],
  ['MOT.V1', 'INV.V'],
  ['MOT.W1', 'INV.W'],
  ['MOT.T', 'INV.PEo'],
];

const OWNER = { SUP: 'da alimentação', DJ: 'do disjuntor', INV: 'do inversor', MOT: 'do motor' };
const termLabel = id => (TERMINALS[id].ground && id !== 'MOT.T' ? 'Terra' : TERMINALS[id].label);
export function opPhrase([a, b]) {
  if (STAR.includes(a) && STAR.includes(b)) return `Ligar cabo entre borne ${termLabel(a)} e ${termLabel(b)} do motor`;
  const o = id => OWNER[TERMINALS[id].module];
  return `Ligar cabo entre borne ${termLabel(a)} ${o(a)} e borne ${termLabel(b)} ${o(b)}`;
}

export function nets(cables) {
  const parent = new Map();
  const find = x => {
    if (!parent.has(x)) parent.set(x, x);
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  for (const c of cables) parent.set(find(c.a), find(c.b));
  return find;
}

export function inspectWiring(cables) {
  const find = nets(cables);
  const same = (a, b) => find(a) === find(b);
  const missing = WIRING_OPS.filter(([a, b]) => !same(a, b));
  const starOk = same(STAR[0], STAR[1]) && same(STAR[1], STAR[2]);
  const extra = cables.filter(c => !REQ_KEYS.has(key(c.a, c.b)) && !STAR_KEYS.has(key(c.a, c.b)));
  const power =
    [['SUP.1R', 'DJ.1'], ['SUP.1S', 'DJ.3'], ['SUP.1T', 'DJ.5'], ['DJ.2', 'INV.R'], ['DJ.4', 'INV.S'], ['DJ.6', 'INV.T']].every(
      ([a, b]) => same(a, b),
    );
  const motor = [['INV.U', 'MOT.U1'], ['INV.V', 'MOT.V1'], ['INV.W', 'MOT.W1']].every(([a, b]) => same(a, b)) && starOk;
  return { missing, starOk, extra, power, motor, ok: !missing.length && !extra.length };
}

/* ------------------------------------------------------------------ parâmetros */

const D = (n, name, o = {}) => ({ n, name, min: 0, max: 0, dec: 0, def: 0, rw: true, unit: '', ...o });
export const PARAMS = [
  D(0, 'Parâmetro de acesso', { max: 9999 }),
  D(1, 'Referência de velocidade', { rw: false, dec: 1, unit: 'Hz' }),
  D(2, 'Velocidade do motor', { rw: false, dec: 1, unit: 'Hz' }),
  D(3, 'Corrente do motor', { rw: false, dec: 1, unit: 'A' }),
  D(4, 'Tensão do barramento CC', { rw: false, unit: 'V' }),
  D(5, 'Frequência de saída', { rw: false, dec: 1, unit: 'Hz' }),
  D(7, 'Tensão de saída', { rw: false, unit: 'V' }),
  D(9, 'Torque no motor', { rw: false, dec: 1, unit: '%' }),
  D(100, 'Tempo de aceleração', { max: 999, dec: 1, def: 5, unit: 's' }),
  D(101, 'Tempo de desaceleração', { max: 999, dec: 1, def: 10, unit: 's' }),
  D(122, 'Referência JOG', { max: 500, dec: 1, def: 5, unit: 'Hz' }),
  D(133, 'Velocidade mínima', { max: 500, dec: 1, def: 3, unit: 'Hz' }),
  D(134, 'Velocidade máxima', { max: 500, dec: 1, def: 66, unit: 'Hz' }),
  D(135, 'Corrente máxima de saída', { max: 200, dec: 1, def: 6.5, unit: 'A' }),
  D(204, 'Carrega/salva parâmetros', { max: 12, def: 0 }),
  D(220, 'Seleção LOC/REM', { max: 11, def: 2 }),
  D(400, 'Tensão nominal do motor', { min: 200, max: 600, def: 380, unit: 'V' }),
  D(401, 'Corrente nominal do motor', { max: 200, dec: 1, def: 4.3, unit: 'A' }),
  D(402, 'Rotação nominal do motor', { max: 30000, def: 1710, unit: 'rpm' }),
  D(403, 'Frequência nominal do motor', { max: 500, def: 60, unit: 'Hz' }),
  D(404, 'Potência nominal do motor', { max: 14, def: 7 }),
  D(406, 'Ventilação do motor', { max: 3, def: 0 }),
  D(407, 'Fator de potência nominal do motor', { min: 0.5, max: 0.99, dec: 2, def: 0.8 }),
  D(408, 'Autoajuste', { max: 4, def: 0 }),
];
export const PARAM_BY_N = Object.fromEntries(PARAMS.map(p => [p.n, p]));
export const paramName = n => 'P' + String(n).padStart(4, '0');
export const MENU = ['PARAM', 'BASIC', 'HMI', 'STUP'];

export function fmt(v, dec = 0) {
  const f = 10 ** dec;
  return (Math.round(v * f) / f).toFixed(dec);
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v, dec) => Math.round(v * 10 ** dec) / 10 ** dec;

/* Passo da seta ▲▼ conforme o tempo em que a tecla fica pressionada (n = repetições). */
export function stepFor(def, n = 0) {
  const base = 10 ** -def.dec;
  const range = (def.max - def.min) / base;
  const tier = n >= 50 ? 100 : n >= 25 ? 20 : n >= 10 ? 5 : 1;
  return base * Math.max(1, Math.min(tier, Math.floor(range / 200)));
}

/* ------------------------------------------------------------------ inversor CFW500 */

const freshStats = () => ({
  factory: 0, // 5 ou 6 após carregar os parâmetros de fábrica
  started: false,
  ranRev: false,
  reversals: 0,
  monitored: false,
  peak66: false,
  backCW: false,
});

export class Inverter {
  constructor() {
    this.editable = new Set();
    this.reset();
  }

  reset() {
    this.params = Object.fromEntries(PARAMS.map(p => [p.n, p.def]));
    this.powered = false;
    this.mode = 'mon'; // mon | menu | nav | edit | busy
    this.menuSel = 0;
    this.sel = 0;
    this.edit = 0;
    this.busy = 0;
    this.locked = 0; // pisca o visor quando a função não está habilitada
    this.local = true;
    this.ref = this.params[133];
    this.dir = 1; // 1 = horário (FWD), -1 = anti-horário (REV)
    this.dirReq = 1;
    this.running = false;
    this.jog = false;
    this.out = 0;
    this.angle = 0;
    this.stats = freshStats();
  }

  resetTest() {
    const f = this.stats.factory;
    this.stats = freshStats();
    this.stats.factory = f;
    this.running = false;
    this.dirReq = this.dir;
  }

  /* Estado persistido (o motor sempre volta parado). */
  save() {
    return { params: { ...this.params }, ref: this.ref, dir: this.dir, stats: { ...this.stats } };
  }
  load(s) {
    if (!s) return;
    Object.assign(this.params, s.params || {});
    this.ref = s.ref ?? this.ref;
    this.dir = this.dirReq = s.dir ?? 1;
    Object.assign(this.stats, s.stats || {});
  }

  setPower(on) {
    if (on === this.powered) return;
    this.powered = on;
    this.running = false;
    this.jog = false;
    this.out = 0;
    this.mode = 'mon';
  }

  get def() {
    return PARAM_BY_N[this.sel];
  }

  value(n) {
    const out = this.out;
    switch (n) {
      case 1:
        return this.ref;
      case 2:
      case 5:
        return out;
      case 3:
        return out > 0.05 ? this.params[401] * (0.45 + 0.4 * (out / this.params[403])) : 0;
      case 4:
        return 537;
      case 7:
        return (this.params[400] * out) / this.params[403];
      case 9:
        return out > 0.05 ? 20 + 10 * (out / this.params[403]) : 0;
      default:
        return this.params[n];
    }
  }

  nextParam(dir) {
    const i = PARAMS.findIndex(p => p.n === this.sel);
    this.sel = PARAMS[clamp(i + dir, 0, PARAMS.length - 1)].n;
  }

  /* Teclas: up, down, enter, esc, rev, locrem, start, stop. n = repetição da tecla pressionada. */
  press(btn, n = 0) {
    if (!this.powered) return false;
    const P = this.params;
    switch (btn) {
      case 'start':
        if (this.local && this.mode !== 'busy') {
          this.running = true;
          this.stats.started = true;
        }
        return true;
      case 'stop':
        this.running = false;
        return true;
      case 'rev':
        if (this.local) {
          this.dirReq = -this.dirReq;
          this.stats.reversals++;
        }
        return true;
      case 'locrem':
        this.local = !this.local;
        if (!this.local) this.running = false;
        return true;
    }
    if (this.mode === 'busy') return false;
    if (this.mode === 'mon') {
      if (btn === 'enter') {
        this.mode = 'menu';
        this.menuSel = 0;
      } else if ((btn === 'up' || btn === 'down') && this.local) {
        const s = stepFor({ min: P[133], max: P[134], dec: 1 }, n);
        this.ref = round(clamp(this.ref + (btn === 'up' ? s : -s), P[133], P[134]), 1);
      }
      return true;
    }
    if (this.mode === 'menu') {
      if (btn === 'up' || btn === 'down') this.menuSel = (this.menuSel + (btn === 'up' ? 1 : -1) + MENU.length) % MENU.length;
      else if (btn === 'esc') {
        this.mode = 'mon';
        this.stats.monitored = true;
      } else if (btn === 'enter') {
        if (this.menuSel === 0) this.mode = 'nav';
        else this.locked = 0.5;
      }
      return true;
    }
    if (this.mode === 'nav') {
      if (btn === 'up') this.nextParam(1);
      else if (btn === 'down') this.nextParam(-1);
      else if (btn === 'esc') this.mode = 'menu';
      else if (btn === 'enter') {
        if (this.def.rw && this.editable.has(this.sel)) {
          this.mode = 'edit';
          this.edit = P[this.sel];
        } else this.locked = 0.5;
      }
      return true;
    }
    if (this.mode === 'edit') {
      const def = this.def;
      if (btn === 'up' || btn === 'down') {
        const s = stepFor(def, n);
        this.edit = round(clamp(this.edit + (btn === 'up' ? s : -s), def.min, def.max), def.dec);
      } else if (btn === 'esc') this.mode = 'nav';
      else if (btn === 'enter') this.commit();
      return true;
    }
    return false;
  }

  commit() {
    const def = this.def;
    const v = this.edit;
    if (def.n === 204 && (v === 5 || v === 6)) {
      for (const p of PARAMS) if (p.rw) this.params[p.n] = p.def;
      if (v === 6) {
        this.params[403] = 50;
        this.params[402] = 1425;
      }
      this.params[204] = 0;
      this.ref = this.params[133];
      this.stats.factory = v;
      this.mode = 'busy';
      this.busy = 1.4;
      this.sel = 204;
      return;
    }
    this.params[def.n] = v;
    if (def.n === 133 || def.n === 134) this.ref = clamp(this.ref, this.params[133], this.params[134]);
    this.mode = 'nav';
  }

  setJog(on) {
    this.jog = this.powered && this.local && on;
  }

  /* Dinâmica: rampa de frequência e inversão de sentido. dt em segundos. */
  tick(dt) {
    const P = this.params;
    if (this.locked > 0) this.locked = Math.max(0, this.locked - dt);
    if (this.busy > 0) {
      this.busy -= dt;
      if (this.busy <= 0) {
        this.busy = 0;
        this.mode = 'mon';
      }
    }
    if (!this.powered) {
      this.out = 0;
      return;
    }
    let target = 0;
    if (this.running) target = clamp(this.ref, P[133], P[134]);
    else if (this.jog) target = P[122];
    if (this.dirReq !== this.dir) {
      target = 0;
      if (this.out <= 0.05) {
        this.dir = this.dirReq;
        this.out = 0;
      }
    }
    const accel = P[403] / Math.max(0.1, P[100]);
    const decel = P[403] / Math.max(0.1, P[101]);
    const rate = target > this.out ? accel : decel;
    this.out += clamp(target - this.out, -rate * dt, rate * dt);
    if (this.out < 0.001) this.out = 0;
    const s = this.stats;
    if (this.out > 1 && this.dir < 0) s.ranRev = true;
    if (this.out >= 65.95) s.peak66 = true;
    if (s.peak66 && s.reversals >= 2 && this.dir > 0 && this.out > 1) s.backCW = true;
    /* Ângulo visual do eixo: 4 rotações por segundo a 60 Hz (3 Hz fica lento, 66 Hz bem rápido). */
    this.angle += this.dir * (this.out / 60) * 2 * Math.PI * 4 * dt;
  }

  /* Conteúdo do visor para a cena. */
  display() {
    const P = this.params;
    if (!this.powered) return { lit: false };
    const d = {
      lit: true,
      mode: this.mode,
      loc: this.local ? 'LOC' : 'REM',
      dir: this.dir,
      running: this.out > 0.05 || this.running,
      bar: clamp(this.out / Math.max(1, P[134]), 0, 1),
      param: false,
      unit: '',
      locked: this.locked > 0,
    };
    if (this.mode === 'mon') {
      d.big = fmt(this.out, 1);
      d.small = fmt(this.ref, 1);
    } else if (this.mode === 'busy') {
      d.param = true;
      d.big = paramName(204);
      d.small = '';
      d.progress = 1 - this.busy / 1.4;
    } else if (this.mode === 'menu') {
      d.param = true;
      d.text = MENU[this.menuSel];
      d.big = '';
      d.small = '';
    } else if (this.mode === 'nav') {
      d.param = true;
      d.big = paramName(this.sel);
      d.small = fmt(this.value(this.sel), this.def.dec);
      d.unit = this.def.unit;
    } else {
      d.param = true;
      d.edit = true;
      d.big = fmt(this.edit, this.def.dec);
      d.small = paramName(this.sel);
      d.unit = this.def.unit;
    }
    return d;
  }
}

/* ------------------------------------------------------------------ etapas */

export const STEPS = [
  { id: 'wiring', n: '1', text: 'Realizar a ligação elétrica do inversor com o motor conforme esquema de ligação' },
  { id: 'factory', n: '1.1', text: 'Parametrizar o inversor descarregando os parâmetros de fábrica' },
  { id: 'motordata', n: '1.2', text: 'Configurar inversor com os dados de placa do motor' },
  { id: 'test', n: '1.3', text: 'Testar de acionamento do motor, alterando velocidade e inversão de rotação' },
];

/* Parâmetros da etapa 1.2: "set" = definir e confirmar; "check" = checar clicando no display do inversor. */
export const MOTOR_TARGETS = [
  { n: 400, check: true, value: 380, text: 'tensão nominal do motor: 380 V' },
  { n: 401, value: 1.8, tol: 0.001, text: 'corrente nominal: 1,8 A' },
  { n: 402, value: 1690, tol: 0, text: 'rotação nominal: 1690 rpm' },
  { n: 403, check: true, value: 60, text: 'frequência nominal do motor: 60 Hz' },
  { n: 404, value: 4, tol: 0, text: 'potência nominal: opção 4 (0,75 HP)' },
  { n: 407, value: 0.69, tol: 0.001, text: 'fator de potência: 0,69' },
];
const EDITABLE = { factory: [204], motordata: [401, 402, 404, 407], test: [] };

const comma = v => String(v).replace('.', ',');

export class Lab {
  constructor() {
    this.inv = new Inverter();
    this.reset();
  }

  reset() {
    this.step = 0;
    this.finished = false;
    this.cables = [];
    this.seq = 1;
    this.switches = { supply: false, breaker: false };
    this.observed = { plate: false, c400: false, c403: false };
    this.inv.reset();
    this.sync();
  }

  get wiring() {
    return inspectWiring(this.cables);
  }

  get powered() {
    return this.switches.supply && this.switches.breaker && this.wiring.power;
  }

  sync() {
    this.inv.editable = new Set(EDITABLE[STEPS[this.step].id] || []);
    this.inv.setPower(this.powered);
  }

  /* Chave geral (alimentação da bancada) e disjuntor. O disjuntor depende da alimentação. */
  toggle(name) {
    if (name === 'breaker' && !this.switches.supply && !this.switches.breaker)
      return { ok: false, reason: 'Ligue primeiro a alimentação da bancada.' };
    this.switches[name] = !this.switches[name];
    this.sync();
    return { ok: true, on: this.switches[name] };
  }

  /* ---- cabos */
  addCable(a, b, color = 'vermelho') {
    if (!TERMINALS[a] || !TERMINALS[b]) return { ok: false, reason: 'Borne inválido.' };
    if (a === b) return { ok: false, reason: 'Escolha outro borne para completar a ligação.' };
    if (this.cables.some(c => key(c.a, c.b) === key(a, b)))
      return { ok: false, reason: 'Esses bornes já estão ligados por um cabo.' };
    for (const t of [a, b])
      if (this.cables.filter(c => c.a === t || c.b === t).length >= MAX_PER_TERMINAL)
        return { ok: false, reason: 'O borne já está com o número máximo de cabos.' };
    const cable = { id: this.seq++, a, b, color };
    this.cables.push(cable);
    this.sync();
    return { ok: true, cable };
  }

  removeCable(id) {
    const i = this.cables.findIndex(c => c.id === id);
    if (i < 0) return false;
    this.cables.splice(i, 1);
    this.sync();
    return true;
  }

  /* Observações (ícone do olho): 'plate' = placa do motor; 'display' = checar o parâmetro P0400/P0403. */
  observe(id) {
    if (STEPS[this.step].id !== 'motordata') return false;
    if (id === 'plate') this.observed.plate = true;
    else if (id === 'display' && this.inv.mode === 'nav' && (this.inv.sel === 400 || this.inv.sel === 403))
      this.observed['c' + this.inv.sel] = true;
    else return false;
    return true;
  }

  /* Pontos de observação visíveis agora: 'plate' e/ou 'display'. */
  eyes() {
    if (STEPS[this.step].id !== 'motordata') return [];
    const out = [];
    if (!this.observed.plate) out.push('plate');
    const i = this.inv;
    if (this.powered && i.mode === 'nav' && (i.sel === 400 || i.sel === 403) && !this.observed['c' + i.sel]) out.push('display');
    return out;
  }

  /* Destinos destacados em verde quando um cabo está em mãos. */
  partnersOf(t) {
    const out = [];
    for (const [a, b] of REQUIRED) {
      if (a === t) out.push(b);
      if (b === t) out.push(a);
    }
    if (STAR.includes(t)) out.push(...STAR.filter(x => x !== t));
    return out;
  }

  /* ---- verificação */
  motorErrors() {
    const P = this.inv.params;
    return MOTOR_TARGETS.filter(t => Math.abs(P[t.n] - t.value) > (t.tol || 0) + 1e-9);
  }

  checkStep() {
    const inv = this.inv;
    const fail = msg => ({ ok: false, msg: msg || 'Parece que está faltando alguma coisa!' });
    switch (STEPS[this.step].id) {
      case 'wiring': {
        const w = this.wiring;
        if (w.ok) return { ok: true };
        if (!w.missing.length && w.extra.length) return fail('Há ligações que não fazem parte do esquema. Remova os cabos que sobram.');
        return fail();
      }
      case 'factory':
        if (inv.stats.factory === 5) return { ok: true };
        if (inv.stats.factory === 6) return fail('O motor e a rede são de 60 Hz. Carregue o padrão de 60 Hz (valor 5).');
        return fail();
      case 'motordata':
        return this.observed.plate && this.observed.c400 && this.observed.c403 && !this.motorErrors().length ? { ok: true } : fail();
      case 'test': {
        const s = inv.stats;
        return s.started && s.ranRev && s.monitored && s.peak66 && s.backCW ? { ok: true } : fail();
      }
    }
    return fail();
  }

  /* Botão "Verificar etapa". Retorna { ok, msg, advanced, finished }. */
  verify() {
    if (this.finished) return { ok: true, finished: true };
    const r = this.checkStep();
    if (!r.ok) return r;
    if (this.step === STEPS.length - 1) {
      this.finished = true;
      return { ok: true, finished: true };
    }
    this.step++;
    if (STEPS[this.step].id === 'test') this.inv.resetTest();
    this.sync();
    return { ok: true, advanced: true };
  }

  /* Dica (somente exibida ao acionar o botão): texto, bornes, teclas e objetos a destacar. */
  hint() {
    const inv = this.inv;
    const id = STEPS[this.step].id;
    const h = (text, o = {}) => ({ text, terminals: [], keys: [], switches: [], camera: null, ...o });
    if (this.finished) return h('Exercício concluído. Continue alterando a frequência e invertendo a rotação.');
    if (id === 'wiring') {
      const w = this.wiring;
      if (w.extra.length)
        return h('Há um cabo fora do esquema. Use Remover Cabo para retirá-lo.', { terminals: [w.extra[0].a, w.extra[0].b] });
      if (w.missing.length) return h(opPhrase(w.missing[0]), { terminals: [...w.missing[0]] });
      return h('Ligações completas. Clique em Verificar etapa.');
    }
    const hmi = (text, keys = []) => h(text, { keys, camera: 'inversor' });

    /* Navegação comum: menu (PARAM) → parâmetro → edição. */
    const reach = (n, value) => {
      if (inv.mode === 'busy') return hmi('Aguarde o inversor carregar os parâmetros.');
      if (inv.mode === 'mon') return hmi('Entrar no menu do inversor: pressione ENTER/MENU.', ['enter']);
      if (inv.mode === 'menu')
        return inv.menuSel === 0
          ? hmi('Entrar na função PARAM: pressione ENTER/MENU.', ['enter'])
          : hmi('Navegar até a função PARAM com as setas ▲ ▼.', ['up', 'down']);
      if (inv.mode === 'nav') {
        if (inv.sel !== n) return hmi(`Navegar até o parâmetro ${paramName(n)} com as setas ▲ ▼.`, [inv.sel < n ? 'up' : 'down']);
        return value === undefined ? null : hmi(`Entrar no parâmetro ${paramName(n)}: pressione ENTER/MENU.`, ['enter']);
      }
      if (inv.sel !== n) return hmi(`Pressione BACK/ESC e navegue até o parâmetro ${paramName(n)}.`, ['esc']);
      if (Math.abs(inv.edit - value) > 1e-9)
        return hmi(`Definir o valor ${comma(value)} no ${paramName(n)} com as setas ▲ ▼.`, [inv.edit < value ? 'up' : 'down']);
      return hmi('Confirmar o valor: pressione ENTER/MENU.', ['enter']);
    };

    if (id === 'factory') {
      if (!this.switches.supply) return h('Ligar a alimentação da bancada (chave geral).', { switches: ['supply'], camera: 'painel' });
      if (!this.switches.breaker) return h('Ligar o disjuntor.', { switches: ['breaker'], camera: 'painel' });
      if (inv.stats.factory === 5) return h('Parâmetros de fábrica carregados. Clique em Verificar etapa.');
      return reach(204, 5) || h('');
    }

    if (id === 'motordata') {
      const P = inv.params;
      if (inv.mode === 'mon') return reach(400, undefined);
      if (!this.observed.plate) return h('Localizar a placa de dados do motor e clicar nela (ícone do olho).', { camera: 'motor' });
      for (const t of MOTOR_TARGETS) {
        if (t.check) {
          if (this.observed['c' + t.n]) continue;
          const r = reach(t.n);
          if (r) return r;
          return h(`Checar a ${t.text}: clique no display do inversor (ícone do olho).`, { camera: 'display' });
        }
        if (Math.abs(P[t.n] - t.value) > (t.tol || 0) + 1e-9 || (inv.mode === 'edit' && inv.sel === t.n)) {
          if (inv.mode === 'edit' && inv.sel !== t.n) return hmi(`Pressione BACK/ESC e navegue até o parâmetro ${paramName(t.n)}.`, ['esc']);
          return reach(t.n, t.value);
        }
      }
      return h('Parâmetros conferidos. Clique em Verificar etapa.');
    }

    const s = inv.stats;
    if (!s.started) return hmi('Pressionar botão ligar no inversor', ['start']);
    if (!s.ranRev) return hmi('Pressionar botão de inversão de rotação', ['rev']);
    if (!s.monitored) return hmi('Pressionar a tecla BACK/ESC duas vezes para configuração de frequência', ['esc']);
    if (!s.peak66) return hmi('Aumentar rotação até atingir a frequência de 66 Hz com a seta ▲', ['up']);
    if (!s.backCW) return hmi('Pressionar botão de inversão de rotação', ['rev']);
    return h('Teste concluído. Clique em Verificar etapa.');
  }

  /* Páginas do Material técnico liberadas na etapa atual. */
  docs() {
    const pages = ['circuit'];
    if (this.step >= 1) pages.push('plate', 'factory');
    if (this.step >= 2) pages.push('params');
    return pages;
  }

  save() {
    return {
      v: 2,
      step: this.step,
      finished: this.finished,
      cables: this.cables,
      seq: this.seq,
      switches: this.switches,
      observed: this.observed,
      inv: this.inv.save(),
    };
  }

  load(s) {
    if (!s || s.v !== 2) return false;
    this.step = Math.min(Math.max(s.step | 0, 0), STEPS.length - 1);
    this.finished = !!s.finished;
    this.cables = (s.cables || []).filter(c => TERMINALS[c.a] && TERMINALS[c.b]);
    this.seq = s.seq || this.cables.length + 1;
    Object.assign(this.switches, s.switches || {});
    Object.assign(this.observed, s.observed || {});
    this.inv.load(s.inv);
    this.sync();
    return true;
  }
}
