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

/* ---------------------------------------------------------------- dica */
function showHint() {
  const h = lab.hint();
  ui.hint = h;
  $('#hint').hidden = !h.text;
  $('#hint').textContent = h.text;
  if (h.camera) scene.setView(h.camera, 0.9);
  refreshHalos();
}
function clearHint() {
  if (!ui.hint) return;
  ui.hint = null;
  $('#hint').hidden = true;
  refreshHalos();
}

function refreshHalos() {
  const list = [];
  if (ui.from) for (const t of lab.partnersOf(ui.from)) list.push({ pos: scene.terminalPos(t), color: '#2bd35a', size: 0.05 });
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
let shownStep = -1;
function renderObjective() {
  const s = STEPS[lab.step];
  $('#step-n').textContent = `ETAPA ${s.n}`;
  $('#step-text').textContent = lab.finished ? 'Exercício concluído! ' + s.text : s.text;
  $('#tray').hidden = !(lab.step === 0 && !lab.finished);
  if (shownStep !== lab.step) {
    shownStep = lab.step;
    cancelCable();
    clearHint();
    renderDocs();
  }
}

$('#btn-hint').onclick = showHint;
$('#btn-verify').onclick = () => {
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
const colorsEl = $('#colors');
for (const c of CABLE_COLORS) {
  const b = document.createElement('button');
  b.style.background = c.hex;
  b.title = c.id[0].toUpperCase() + c.id.slice(1);
  b.dataset.id = c.id;
  b.onclick = () => {
    ui.color = c.id;
    scene.color = c.id;
    scene.updatePreview();
    colorsEl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  };
  if (c.id === ui.color) b.classList.add('on');
  colorsEl.append(b);
}
function setMode(m) {
  ui.mode = m;
  scene.mode = m;
  $('#mode-add').classList.toggle('on', m === 'add');
  $('#mode-remove').classList.toggle('on', m === 'remove');
  cancelCable();
  scene.setCableHighlight(null);
}
$('#mode-add').onclick = () => setMode('add');
$('#mode-remove').onclick = () => setMode('remove');
$('#clear-all').onclick = () => {
  lab.cables.slice().forEach(c => lab.removeCable(c.id));
  afterChange();
};

/* ---------------------------------------------------------------- câmera */
document.querySelectorAll('[data-view]').forEach(b => (b.onclick = () => scene.setView(b.dataset.view, 0.9)));
$('#zoom-in').onclick = () => scene.zoom(0.7);
$('#zoom-out').onclick = () => scene.zoom(1.4);

/* ---------------------------------------------------------------- menu e modais */
const menu = $('#menu');
$('#btn-menu').onclick = e => {
  menu.hidden = !menu.hidden;
  e.stopPropagation();
};
addEventListener('pointerdown', e => {
  if (!menu.hidden && !e.target.closest('#menu,#btn-menu')) menu.hidden = true;
});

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
  modal('<h2>Parabéns! 🎉</h2><p>Você concluiu a prática de partida do motor trifásico com inversor de frequência.</p><p>Continue explorando: altere a frequência e inverta a rotação à vontade.</p>', [
    { label: 'Continuar', primary: true },
  ]);
}

menu.addEventListener('click', e => {
  const act = e.target.dataset.act;
  if (!act) return;
  menu.hidden = true;
  if (act === 'tutorial')
    modal(
      `<h2>Tutorial</h2><ul>
      <li><b>Câmera:</b> arraste para girar, role para aproximar, use os botões Geral, Painel, Inversor e Motor.</li>
      <li><b>Cabos:</b> clique em um borne e depois em outro. Os círculos verdes mostram os destinos possíveis. Use <i>Remover cabo</i> para retirar.</li>
      <li><b>Chaves:</b> clique na chave geral e no disjuntor para energizar.</li>
      <li><b>Inversor:</b> clique nas teclas da IHM (segure ▲ ▼ para repetir). Teclado: setas, Enter e Esc.</li>
      <li><b>Olhos:</b> clique no ícone do olho para conferir dados na placa do motor e no display.</li>
      <li><b>Verificar etapa</b> confirma o que foi feito; <b>Dica</b> mostra o próximo passo.</li></ul>`,
      [{ label: 'Fechar', primary: true }],
    );
  else if (act === 'ementa')
    modal(
      `<h2>Ementa</h2><ol style="list-style:none;padding:0">${STEPS.map((s, i) => `<li>${i < lab.step || lab.finished ? '✅' : i === lab.step ? '▶️' : '⬜'} <b>${s.n}</b> ${s.text}</li>`).join('')}</ol>`,
      [{ label: 'Fechar', primary: true }],
    );
  else if (act === 'docs') openDocs();
  else if (act === 'fullscreen') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  else if (act === 'reset')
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
});

/* ---------------------------------------------------------------- material técnico */
let docPage = null;
let docScale = 1;
function circuitSvg() {
  const cab = (x1, y1, x2, y2, c = '#222') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2"/>`;
  const txt = (s, x, y, a = 'middle', sz = 12, w = 400) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${sz}" font-weight="${w}" font-family="Arial">${s}</text>`;
  let g = '';
  const xs = [70, 110, 150];
  ['R', 'S', 'T'].forEach((p, i) => {
    g += txt(p, xs[i], 22) + cab(xs[i], 28, xs[i], 70);
    g += `<rect x="${xs[i] - 9}" y="70" width="18" height="30" fill="#fff" stroke="#222" stroke-width="2"/>` + cab(xs[i], 100, xs[i], 150);
    g += txt(`${i * 2 + 1}`, xs[i] + 14, 68, 'start', 10) + txt(`${i * 2 + 2}`, xs[i] + 14, 118, 'start', 10);
    g += cab(xs[i], 150, xs[i], 190);
  });
  g += txt('SUP', 20, 40, 'start', 11, 700) + txt('Q1 – Disjuntor', 190, 88, 'start', 12, 700);
  g += `<rect x="40" y="190" width="150" height="70" rx="8" fill="#e6ecf2" stroke="#26307a" stroke-width="3"/>` + txt('CFW500', 115, 218, 'middle', 15, 700) + txt('R   S   T', 115, 240, 'middle', 12) + txt('Inversor de frequência', 115, 255, 'middle', 10);
  const ux = [260, 300, 340];
  ['U', 'V', 'W'].forEach((p, i) => {
    g += cab(80 + i * 40, 260, 80 + i * 40, 290) + cab(80 + i * 40, 290, ux[i], 290) + cab(ux[i], 290, ux[i], 330);
    g += txt(p, 80 + i * 40, 280, 'middle', 10) + txt(['U1', 'V1', 'W1'][i], ux[i], 345, 'middle', 11);
  });
  g += `<circle cx="300" cy="390" r="44" fill="#fff" stroke="#222" stroke-width="3"/>` + txt('M', 300, 396, 'middle', 22, 700) + txt('3~', 300, 412, 'middle', 12);
  g += cab(ux[0], 346, ux[0], 352) + cab(300, 346, 300, 346);
  g += txt('Fechamento estrela: U2–V2–W2 interligados', 300, 458, 'middle', 12, 700);
  g += cab(190, 130, 190, 130);
  g += `<path d="M 36 232 L 20 232 L 20 470 L 262 470" fill="none" stroke="#1f9a3a" stroke-width="2" stroke-dasharray="6 4"/>` + txt('PE', 14, 225, 'end', 11, 700);
  return `<svg viewBox="0 0 400 480" role="img" aria-label="Projeto elétrico">${g}</svg>`;
}

function docHtml(id) {
  switch (id) {
    case 'circuit':
      return `<h3>Projeto elétrico</h3>${circuitSvg()}<p><b>Ligações do projeto:</b></p><ol>${import_wiring()}</ol>`;
    case 'plate':
      return `<h3>Placa de identificação do motor</h3><img alt="Placa do motor" src="${PLATE_URL()}">`;
    case 'factory':
      return `<h3>Parâmetros de fábrica</h3><p>Use o parâmetro <b>P0204</b> (Carrega parâmetros) para restaurar o padrão:</p><table><tr><th>Valor</th><th>Ação</th></tr><tr><td>5</td><td>Carrega padrão de fábrica para 60 Hz</td></tr><tr><td>6</td><td>Carrega padrão de fábrica para 50 Hz</td></tr></table><p>Rede e motor deste laboratório operam em 60 Hz.</p>`;
    case 'params':
      return `<h3>Dados de placa e parâmetros</h3><table><tr><th>Parâmetro</th><th>Descrição</th></tr>${MOTOR_TARGETS.map(t => `<tr><td>${paramName(t.n)}</td><td>${t.text}${t.check ? ' (verificar)' : ''}</td></tr>`).join('')}</table>`;
  }
  return '';
}
function import_wiring() {
  return WIRING_OPS.map(p => `<li>${opPhrase(p)}</li>`).join('');
}
let plateUrl = null;
function PLATE_URL() {
  return (plateUrl ||= nameplateCanvas().toDataURL());
}
const DOC_TITLES = { circuit: 'Projeto elétrico', plate: 'Placa do motor', factory: 'Parâmetros de fábrica', params: 'Dados do motor' };

function renderDocs() {
  const pages = lab.docs();
  if (!pages.includes(docPage)) docPage = pages[0];
  const tabs = $('#dtabs');
  tabs.innerHTML = '';
  for (const p of pages) {
    const b = document.createElement('button');
    b.textContent = DOC_TITLES[p];
    b.className = p === docPage ? 'on' : '';
    b.onclick = () => {
      docPage = p;
      renderDocs();
    };
    tabs.append(b);
  }
  $('#dbody').innerHTML = docHtml(docPage);
  $('#dbody').style.fontSize = 14 * docScale + 'px';
}
function openDocs() {
  $('#docs').hidden = false;
  renderDocs();
}
$('#d-close').onclick = () => ($('#docs').hidden = true);
$('#d-plus').onclick = () => {
  docScale = Math.min(1.8, docScale + 0.15);
  renderDocs();
};
$('#d-minus').onclick = () => {
  docScale = Math.max(0.7, docScale - 0.15);
  renderDocs();
};
{
  const w = $('#docs');
  let d = null;
  $('.dhead').addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = w.getBoundingClientRect();
    d = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.target.setPointerCapture(e.pointerId);
  });
  $('.dhead').addEventListener('pointermove', e => {
    if (!d) return;
    w.style.left = Math.max(0, e.clientX - d.dx) + 'px';
    w.style.top = Math.max(0, e.clientY - d.dy) + 'px';
    w.style.right = 'auto';
  });
  $('.dhead').addEventListener('pointerup', () => (d = null));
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
        el.textContent = '👁';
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
  $('#fps').textContent = s.fps + ' FPS';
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
  $('#menu [data-act=tutorial]').click();
}
window.__lab = { lab, scene, ui, VIEW_CYCLE };
