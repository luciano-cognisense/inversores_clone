/* Aplicação: liga o modelo (regras) à cena 3D e à interface. */
import * as T from 'three';
import { Lab, STEPS, MOTOR_TARGETS, WIRING_OPS, paramName, opPhrase } from './model.js';
import { TERMINALS, CABLE_COLORS, MODULES } from './layout.js';
import { LabScene, VIEW_CYCLE } from './scene.js';
import { nameplateCanvas } from './textures.js';

const $ = s => document.querySelector(s);
const SAVE_KEY = 'lab-inversores-v2';
const lab = new Lab();
try {
  lab.load(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'));
} catch {}

/* ---------------------------------------------------------------- estado de interface */
const ui = {
  mode: 'add',
  color: CABLE_COLORS[0].id,
  from: null,
  hint: null,
  held: null, // { key, t, n, next }
  angle: 0,
  dirty: true,
  lastSave: 0,
};

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 2600);
}

/* ---------------------------------------------------------------- cena */
const scene = new LabScene($('#stage'), {
  onFrame: (dt, s) => frame(dt, s),
  onTerminal: id => clickTerminal(id),
  onCable: id => {
    lab.removeCable(id);
    afterChange();
  },
  onSwitch: name => {
    const r = lab.toggle(name);
    if (!r.ok) toast(r.reason, 'err');
    clearHint();
    afterChange();
  },
  onEye: id => {
    if (lab.observe(id)) {
      toast(id === 'plate' ? 'Dados da placa conferidos.' : 'Parâmetro conferido.', 'ok');
      afterChange();
    }
  },
  onKey: (key, down) => keyEvent(key, down),
  onEmptyClick: () => cancelCable(),
  onHover: (hit, x, y) => showTip(hit, x, y),
});
scene.color = ui.color;

function showTip(hit, x, y) {
  const tip = $('#tip');
  let txt = '';
  if (hit?.kind === 'terminal') {
    const t = TERMINALS[hit.id];
    txt = `${MODULES.find(m => m.id === t.module)?.title || t.module} · ${t.ground ? 'Terra' : t.name || t.label}`;
  } else if (hit?.kind === 'switch') txt = hit.id === 'supply' ? 'Chave geral da bancada' : 'Disjuntor';
  else if (hit?.kind === 'cable') txt = 'Clique para remover';
  tip.hidden = !txt;
  if (txt) {
    tip.textContent = txt;
    tip.style.left = x + 14 + 'px';
    tip.style.top = y + 14 + 'px';
  }
}

/* ---------------------------------------------------------------- cabos */
function cancelCable() {
  if (ui.from) {
    ui.from = null;
    scene.stopPreview();
    refreshHalos();
  }
}

function clickTerminal(id) {
  if (lab.step !== 0 || lab.finished) return;
  if (ui.mode === 'remove') return;
  if (!ui.from) {
    ui.from = id;
    scene.startPreview(id);
  } else if (ui.from === id) {
    cancelCable();
    return;
  } else {
    const r = lab.addCable(ui.from, id, ui.color);
    if (!r.ok) toast(r.reason, 'err');
    cancelCable();
    afterChange();
    return;
  }
  refreshHalos();
}

/* ---------------------------------------------------------------- teclas da IHM */
const REPEAT = new Set(['up', 'down']);
function keyEvent(key, down) {
  const inv = lab.inv;
  if (key === 'jog') {
    inv.setJog(down);
    return;
  }
  if (down) {
    if (!lab.powered) toast('Inversor desligado. Ligue a alimentação e o disjuntor.', 'err');
    inv.press(key, 0);
    clearHint();
    if (REPEAT.has(key)) ui.held = { key, t: 0, n: 0, next: 0.45 };
    ui.dirty = true;
  } else if (ui.held?.key === key) ui.held = null;
}

const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'enter', Escape: 'esc' };
addEventListener('keydown', e => {
  if (e.repeat || e.target.closest?.('button')) return;
  if (e.key === 'Escape' && ui.from) return cancelCable();
  const k = KEYMAP[e.key];
  if (k) {
    scene.pressKey(k, true);
    keyEvent(k, true);
    e.preventDefault();
  }
});
addEventListener('keyup', e => {
  const k = KEYMAP[e.key];
  if (k) {
    scene.pressKey(k, false);
    keyEvent(k, false);
  }
});

function refreshHalos() {
  const list = [];
  if (ui.from && ui.guides !== false) for (const t of lab.partnersOf(ui.from)) list.push({ pos: scene.terminalPos(t), color: '#2bd35a', size: 0.05 });
  if (ui.from) list.push({ pos: scene.terminalPos(ui.from), color: '#ffd33d', size: 0.05 });
  const h = ui.hint;
  if (h) {
    for (const t of h.terminals) list.push({ pos: scene.terminalPos(t), color: '#18c8ff', size: 0.055 });
    for (const k of h.keys) list.push({ pos: scene.keyPos(k), color: '#18c8ff', size: 0.045 });
    for (const s of h.switches) list.push({ pos: scene.switchPos(s), color: '#18c8ff', size: 0.1 });
  }
  scene.setHalos(list);
}

/* ---------------------------------------------------------------- etapas / objetivo */
const ICON = {
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};
let shownStep = -1;
function renderObjective() {
  const s = STEPS[lab.step];
  $('#side-text').textContent = `${lab.finished ? '' : ''}${s.n === '1' ? '1.' : s.n} ${s.text}`.replace('1. ', '1. ');
  $('#b-add').hidden = $('#b-remove').hidden = false;
  if (shownStep !== lab.step) {
    shownStep = lab.step;
    cancelCable();
    clearHint();
    if (winMode === 'docs') renderDocs();
  }
}
function showHint() {
  const h = lab.hint();
  ui.hint = h;
  $('#side-hint').hidden = !h.text;
  $('#side-hint').textContent = h.text;
  if (h.camera) scene.setView(h.camera, 0.9);
  refreshHalos();
}
function clearHint() {
  if (!ui.hint) return;
  ui.hint = null;
  $('#side-hint').hidden = true;
  refreshHalos();
}
$('#b-hint').onclick = showHint;
$('#side-toggle').onclick = () => $('#side').classList.toggle('open');
$('#b-panel').onclick = () => $('#side').classList.toggle('open');
$('#tray-toggle').onclick = () => $('#tray').classList.toggle('open');
$('#sw-guides').onchange = e => {
  ui.guides = e.target.checked;
  refreshHalos();
};
ui.guides = true;

$('#b-verify').onclick = () => {
  const r = lab.verify();
  if (!r.ok) toast(r.msg, 'err');
  else if (r.finished) {
    toast('Etapa concluída!', 'ok');
    conclusion();
  } else {
    toast('Etapa concluída!', 'ok');
    clearHint();
    const next = STEPS[lab.step].id;
    scene.setView(next === 'factory' || next === 'test' ? 'inversor' : 'motor', 1);
  }
  afterChange();
};
let viewIdx = 0;
$('#b-view').onclick = () => {
  viewIdx = (viewIdx + 1) % VIEW_CYCLE.length;
  scene.setView(VIEW_CYCLE[viewIdx], 0.9);
};

function afterChange() {
  ui.dirty = true;
  renderObjective();
  refreshCables();
  refreshHalos();
  save();
}
function refreshCables() {
  scene.setCables(lab.cables);
}
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(lab.save()));
  } catch {}
}

/* ---------------------------------------------------------------- bandeja de cabos */
const coil = hex =>
  `<svg viewBox="0 0 48 48" style="stroke:${hex}"><ellipse cx="24" cy="26" rx="15" ry="10" /><ellipse cx="24" cy="26" rx="10" ry="6.5"/><path d="M9 26C4 22 5 12 8 8M39 26c5-4 4-14 1-18" /><path d="M6 6l4 4M42 6l-4 4" stroke="#999"/></svg>`;
const NAMES = { vermelho: 'Vermelho', preto: 'Preto', azul: 'Azul', verde: 'Verde' };
const cablesEl = $('#cables');
for (const c of CABLE_COLORS) {
  const b = document.createElement('button');
  b.className = 'cab' + (c.id === ui.color ? ' on' : '');
  b.innerHTML = `<div class="im">${coil(c.hex)}</div>${NAMES[c.id]}`;
  b.onclick = () => {
    ui.color = c.id;
    scene.color = c.id;
    scene.updatePreview();
    cablesEl.querySelectorAll('.cab').forEach(x => x.classList.toggle('on', x === b));
    setMode('add');
  };
  cablesEl.append(b);
}
function setMode(m) {
  ui.mode = m;
  scene.mode = m;
  $('#b-add').classList.toggle('on', m === 'add');
  $('#b-remove').classList.toggle('on', m === 'remove');
  cancelCable();
  scene.setCableHighlight(null);
}
$('#b-add').onclick = () => setMode('add');
$('#b-remove').onclick = () => setMode('remove');

/* ---------------------------------------------------------------- câmera */
$('#b-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());

/* ---------------------------------------------------------------- janelas */
let winMode = null; // 'docs' | 'pages'
let winPages = [];
let winIdx = 0;
let winScale = 1;
function openWin(mode, pages, idx = 0, arrows = false) {
  winMode = mode;
  winPages = pages;
  winIdx = idx;
  $('#win').hidden = false;
  $('#win-card').classList.toggle('arrows', arrows);
  $('#w-minus').hidden = $('#w-plus').hidden = mode !== 'docs';
  renderWin();
  $('#b-docs').classList.toggle('on', mode === 'docs');
}
function closeWin() {
  $('#win').hidden = true;
  winMode = null;
  $('#b-docs').classList.remove('on');
}
function renderWin() {
  const p = winPages[winIdx];
  $('#win-body').innerHTML = typeof p.html === 'function' ? p.html() : p.html;
  $('#win-body').style.fontSize = 1.05 * winScale + 'rem';
  $('#w-title').textContent = p.title || '';
  $('#w-prev').disabled = winIdx === 0;
  $('#w-next').disabled = winIdx === winPages.length - 1;
}
$('#w-close').onclick = closeWin;
$('#w-prev').onclick = () => winIdx > 0 && (winIdx--, renderWin());
$('#w-next').onclick = () => winIdx < winPages.length - 1 && (winIdx++, renderWin());
$('#w-plus').onclick = () => ((winScale = Math.min(1.8, winScale + 0.15)), renderWin());
$('#w-minus').onclick = () => ((winScale = Math.max(0.7, winScale - 0.15)), renderWin());

function modal(html, actions) {
  $('#modal-body').innerHTML = html;
  const box = $('#modal-actions');
  box.innerHTML = '';
  for (const a of actions) {
    const b = document.createElement('button');
    b.textContent = a.label;
    if (a.primary) b.className = 'primary';
    b.onclick = () => {
      $('#modal').hidden = true;
      a.fn?.();
    };
    box.append(b);
  }
  $('#modal').hidden = false;
}
function conclusion() {
  modal('<h2>Parabéns!</h2><p>Você concluiu a prática de partida do motor trifásico com inversor de frequência.</p><p>Continue explorando: altere a frequência e inverta a rotação à vontade.</p>', [{ label: 'Continuar', primary: true }]);
}

const CHALLENGE = `<h2>Configuração e partida de motor elétrico utilizando inversor de frequência</h2>
<h3>Desafio</h3>
<p>A partir da situação apresentada, os alunos deverão realizar a parametrização básica de um inversor de frequência com base nos dados de placa do motor disponível, garantindo a compatibilidade elétrica do sistema.</p>
<p>Em seguida, deverão executar as conexões necessárias, configurar o equipamento e realizar a partida do motor por meio da interface do inversor, utilizando o modo de controle local.</p>
<p>Durante a atividade, espera-se que os alunos interpretem corretamente as informações técnicas, tomem decisões quanto à parametrização e instalação, identifiquem possíveis inconsistências e validem o funcionamento do sistema, assegurando uma operação segura e eficiente.</p>`;
const ementaPage = () =>
  `<h2>Ementa da prática</h2><ol style="list-style:none;padding:0;font-size:1.15em">${STEPS.map((s, i) => `<li style="margin:.6em 0">${i < lab.step || lab.finished ? '✅' : i === lab.step ? '▶️' : '⬜'} <b>${s.n}</b> ${s.text}</li>`).join('')}</ol>`;
const TUTORIAL = [
  { html: '<h2>Tutorial</h2><h3>Câmera</h3><p>Arraste com o mouse para girar a visão e use a roda para aproximar. O botão <b>Alternar visão</b> percorre os pontos de vista da bancada.</p>' },
  { html: '<h2>Tutorial</h2><h3>Cabos</h3><p>Escolha a cor na bandeja <b>Cabos</b>, clique em um borne e depois em outro. Os círculos verdes mostram os destinos possíveis. Use <b>Remover Cabo</b> e clique no cabo para retirá-lo.</p>' },
  { html: '<h2>Tutorial</h2><h3>Painel e inversor</h3><p>Clique na chave geral e no disjuntor para energizar. No inversor, clique nas teclas da IHM (segure ▲ ▼ para repetir). O teclado também funciona: setas, Enter e Esc.</p>' },
  { html: '<h2>Tutorial</h2><h3>Etapas</h3><p>Clique no ícone do olho para conferir dados na placa do motor e no display. <b>Verificar etapa</b> confirma o que foi feito e <b>Dica</b> mostra o próximo passo.</p>' },
];
$('#b-ementa').onclick = () => openWin('pages', [{ html: CHALLENGE }, { html: ementaPage }], 0, true);
$('#b-tut').onclick = () => openWin('pages', TUTORIAL, 0, true);
$('#b-docs').onclick = () => (winMode === 'docs' ? closeWin() : openDocs());
$('#b-reset').onclick = () =>
  modal('<h2>Reiniciar</h2><p>Todo o progresso será apagado. Deseja reiniciar o laboratório?</p>', [
    { label: 'Cancelar' },
    {
      label: 'Reiniciar',
      primary: true,
      fn: () => {
        lab.reset();
        cancelCable();
        shownStep = -1;
        scene.setView('geral', 0.8);
        afterChange();
      },
    },
  ]);

/* ---------------------------------------------------------------- material técnico */
function circuitSvg() {
  const t = (s, x, y, a = 'middle', sz = 9) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${sz}" font-family="Arial" fill="#222">${s}</text>`;
  const l = (x1, y1, x2, y2, c = '#d33', w = 1, d = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${d ? `stroke-dasharray="${d}"` : ''}/>`;
  let g = '';
  const X = [80, 111, 142],
    PE = 173;
  ['L1', 'L2', 'L3', 'PE'].forEach((n, i) => {
    const x = i < 3 ? X[i] : PE;
    g += t(n, x, 12) + `<circle cx="${x}" cy="22" r="3.5" fill="#fff" stroke="#222"/>` + l(x, 26, x, i < 3 ? 80 : 540, i < 3 ? '#222' : '#2a8a3a', 1, i < 3 ? '' : '3 3');
  });
  g += t('-X', 66, 24, 'end', 8);
  X.forEach((x, i) => {
    g += t(String(i + 1), x + 8, 88, 'start', 8) + l(x, 100, x - 10, 124, '#222') + `<rect x="${x - 8}" y="140" width="16" height="12" fill="#fff" stroke="#222"/>` + t('>', x, 150, 'middle', 9);
    g += l(x, 124, x, 140, '#222') + l(x, 152, x, 205, '#c33') + t(String(i * 2 + 2), x + 8, 168, 'start', 8);
  });
  g += t('1', 36, 122, 'start', 8) + `<rect x="46" y="112" width="18" height="18" fill="#fff" stroke="#222"/>`;
  g += `<rect x="62" y="205" width="100" height="96" fill="#fff" stroke="#222"/>`;
  g += t('INV', 40, 250, 'start', 9) + `<rect x="82" y="220" width="56" height="20" fill="#fff" stroke="#222"/><rect x="82" y="240" width="56" height="20" fill="#fff" stroke="#222"/><rect x="82" y="260" width="56" height="20" fill="#fff" stroke="#222"/>`;
  X.forEach((x, i) => (g += l(x, 301, x, 380, '#c33') + t(['U', 'V', 'W'][i], x, 316, 'middle', 8) + t(['U1', 'V1', 'W1'][i], x, 372, 'middle', 8)));
  g += `<circle cx="127" cy="410" r="27" fill="#fff" stroke="#222"/>` + t('M', 127, 408, 'middle', 9) + t('3 ~', 127, 424, 'middle', 9) + t('M', 82, 414, 'end', 9);
  g += l(PE, 380, PE, 410, '#2a8a3a', 1, '3 3') + l(PE, 410, 154, 410, '#222');
  return `<svg class="doc" viewBox="0 0 220 450" role="img" aria-label="Projeto elétrico" style="max-height:30rem">${g}</svg>`;
}
let plateUrl = null;
const PLATE = () => (plateUrl ||= nameplateCanvas().toDataURL());
const DOC_PAGES = {
  circuit: { title: 'Projeto elétrico', html: () => `<div style="text-align:center">${circuitSvg()}</div><ol style="font-size:.85em">${WIRING_OPS.map(p => `<li>${opPhrase(p)}</li>`).join('')}</ol>` },
  plate: { title: 'Etiqueta do motor', html: () => `<img alt="Etiqueta do motor" src="${PLATE()}" style="margin-top:1rem">` },
  factory: {
    title: 'Parâmetros de fábrica',
    html: () => `<h2>Parâmetros de fábrica</h2><p>Use o parâmetro <b>P0204</b> (Carrega parâmetros):</p><table><tr><th>Valor</th><th>Ação</th></tr><tr><td>5</td><td>Carrega padrão de fábrica para 60 Hz</td></tr><tr><td>6</td><td>Carrega padrão de fábrica para 50 Hz</td></tr></table><p>Rede e motor deste laboratório operam em 60 Hz.</p>`,
  },
  params: {
    title: 'Dados do motor',
    html: () => `<h2>Dados de placa</h2><table><tr><th>Parâmetro</th><th>Descrição</th></tr>${MOTOR_TARGETS.map(t => `<tr><td>${paramName(t.n)}</td><td>${t.text}${t.check ? ' (verificar)' : ''}</td></tr>`).join('')}</table>`,
  },
};
function openDocs() {
  openWin('docs', lab.docs().map(id => DOC_PAGES[id]), 0, false);
}
function renderDocs() {
  if (winMode !== 'docs') return;
  const cur = winPages[winIdx]?.title;
  winPages = lab.docs().map(id => DOC_PAGES[id]);
  winIdx = Math.max(0, winPages.findIndex(p => p.title === cur));
  renderWin();
}

/* ---------------------------------------------------------------- olhos (hotspots) */
const eyeEls = {};
function updateEyes(s) {
  const want = new Set(lab.eyes());
  for (const id of ['plate', 'display']) {
    let el = eyeEls[id];
    if (want.has(id)) {
      if (!el) {
        el = eyeEls[id] = document.createElement('div');
        el.className = 'eye';
        el.innerHTML = ICON.eye;
        el.onclick = () => {
          if (lab.observe(id)) {
            toast(id === 'plate' ? 'Dados da placa conferidos.' : 'Parâmetro conferido.', 'ok');
            afterChange();
          }
        };
        $('#eyes').append(el);
      }
      const p = s.toScreen(s.anchors[id]);
      el.style.display = p ? 'grid' : 'none';
      if (p) {
        el.style.left = p.x + 'px';
        el.style.top = p.y + 'px';
      }
    } else if (el) {
      el.remove();
      delete eyeEls[id];
    }
  }
}

/* ---------------------------------------------------------------- loop */
let blinkT = 0;
function frame(dt, s) {
  const inv = lab.inv;
  /* Repetição das setas com aceleração. */
  if (ui.held) {
    ui.held.t += dt;
    while (ui.held && ui.held.t >= ui.held.next) {
      ui.held.n++;
      inv.press(ui.held.key, ui.held.n);
      ui.held.next += 0.09;
    }
  }
  inv.tick(dt);
  blinkT += dt;
  const blink = Math.floor(blinkT * 2) % 2 === 0;
  s.setLcd(inv.display(), blink);
  const turning = Math.abs(inv.out) > 0.01;
  /* Rotação em câmera lenta: 1 volta/s a 60 Hz. */
  ui.angle += (inv.dir || 1) * (inv.out / 60) * Math.PI * 2 * dt;
  if (turning) s.setRotor(ui.angle);
  s.setSwitchState('supply', lab.switches.supply);
  s.setSwitchState('breaker', lab.switches.breaker);
  updateEyes(s);
  $('#fps').textContent = 'FPS: ' + s.fps;
  const now = performance.now();
  if (now - ui.lastSave > 1500) {
    ui.lastSave = now;
    save();
  }
  /* Etapa pode concluir-se por contagem de estatísticas: nada a fazer, a verificação é manual. */
}

addEventListener('beforeunload', save);
refreshCables();
renderObjective();
for (const k of Object.keys(lab.switches)) scene.setSwitchState(k, lab.switches[k]);
refreshHalos();
if (!localStorage.getItem(SAVE_KEY + '-seen')) {
  try {
    localStorage.setItem(SAVE_KEY + '-seen', '1');
  } catch {}
  $('#b-ementa').click();
}
window.__lab = { lab, scene, ui, VIEW_CYCLE };
