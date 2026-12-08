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
  }
  scene.setHalos(list);
  const boxes = [];
  if (h) {
    if (h.switches.length) boxes.push({ x: -0.805, y: 1.04, w: 0.19, h: 0.5 });
    if (h.keys.length) boxes.push({ x: 0.3775, y: 1.04 + 0.12, w: 0.2, h: 0.23, z: 0.058 });
    if (h.camera === 'motor' || h.camera === 'placa') boxes.push({ x: 1.3, y: 0.9, w: 0.5, h: 0.26, z: 0.45 });
  }
  scene.setHintBoxes(boxes);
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
$('#sw-full').onchange = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
document.addEventListener('fullscreenchange', () => ($('#sw-full').checked = !!document.fullscreenElement));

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

const TITLE = '<h2>Configuração e partida de motor elétrico utilizando inversor de frequência</h2>';
const illus = `<svg class="doc" viewBox="0 0 220 170" style="width:15rem;display:block;margin:1rem auto;background:#fff;border-radius:.8rem;stroke:none"><g font-family="Arial" font-size="8" fill="#222"><text x="14" y="12">R</text><text x="26" y="12">S</text><text x="38" y="12">T</text></g>${[16, 28, 40].map(x => `<circle cx="${x}" cy="18" r="2.4" fill="#111"/><line x1="${x}" y1="20" x2="${x}" y2="${130 - (x - 16) / 3}" stroke="#555" stroke-width="1"/>`).join('')}<rect x="10" y="40" width="40" height="28" rx="3" fill="#d8201f"/><rect x="78" y="14" width="40" height="88" rx="6" fill="#dfe6ee" stroke="#8aa" stroke-width="1"/><rect x="86" y="24" width="24" height="22" rx="2" fill="#d6ee4a"/><text x="98" y="39" font-size="9" text-anchor="middle" font-family="Arial">60.0</text><circle cx="98" cy="62" r="9" fill="#2b4aa8"/><text x="98" y="94" font-size="6" text-anchor="middle" font-family="Arial">CFW500</text><line x1="64" y1="130" x2="64" y2="110" stroke="#555"/><line x1="16" y1="130" x2="64" y2="130" stroke="#555"/><path d="M96 104 V150 H150" stroke="#e33" fill="none"/><path d="M106 104 V146 H146" stroke="#e33" fill="none"/><path d="M116 104 V142 H142" stroke="#e33" fill="none"/><ellipse cx="170" cy="128" rx="30" ry="22" fill="#4a7fd6"/><rect x="140" y="112" width="12" height="32" fill="#3a6bc2"/></svg>`;
const CONTEXT = `${TITLE}<h3 class="sub">Contextualização</h3><p>Em ambientes industriais, o uso de inversores de frequência é amplamente aplicado para o acionamento e controle de motores elétricos, proporcionando maior eficiência, proteção e flexibilidade operacional. Para que esses sistemas funcionem corretamente, é fundamental que o profissional seja capaz de interpretar os dados de placa do motor, configurar adequadamente os parâmetros do inversor e garantir a compatibilidade entre os equipamentos utilizados.</p><p>Neste contexto, o inversor de frequência disponível possui alimentação <b>trifásica</b> em <b>380 Vca</b> e saída trifásica em <b>380 Vca</b>, exigindo atenção quanto à correta seleção e ligação do motor. A configuração inicial do equipamento encontra-se com parâmetros de fábrica, sendo necessário realizar os ajustes conforme a aplicação.</p>${illus}`;
const CHALLENGE = `${TITLE}<h3 class="sub">Desafio</h3><p>A partir da situação apresentada, os alunos deverão realizar a parametrização básica de um inversor de frequência com base nos dados de placa do motor disponível, garantindo a compatibilidade elétrica do sistema.</p><p>Em seguida, deverão executar as conexões necessárias, configurar o equipamento e realizar a partida do motor por meio da interface do inversor, utilizando o modo de controle local.</p><p>Durante a atividade, espera-se que os alunos interpretem corretamente as informações técnicas, tomem decisões quanto à parametrização e instalação, identifiquem possíveis inconsistências e validem o funcionamento do sistema, assegurando uma operação segura e eficiente.</p>`;
const tut = (h, t) => ({ html: `<h2>Tutorial</h2><h3 style="margin:.2rem 0 .4rem;font-size:1.25rem;color:#222">${h}</h3><p>${t}</p>` });
const TUTORIAL = [
  tut('Menu esquerdo', 'Seu centro de recursos. Acesse materiais de apoio para consulta, valide o exercício ao finalizar as tarefas e configure opções adicionais do sistema.'),
  tut('Aba direita', 'Seu guia de acompanhamento. Consulte o objetivo principal da etapa atual e obtenha dicas direcionadas sempre que precisar de ajuda para avançar.'),
  tut('Alternar visão', 'Alterne rapidamente entre ângulos pré-definidos para focar em pontos de interesse ou componentes específicos do equipamento.'),
  tut('Ajuste manual da câmera', '<b>Computador (mouse):</b> mantenha pressionado o botão do meio ou o botão direito e mova o mouse para girar e ajustar a visão livremente.<br><b>Dispositivos touch:</b> faça o movimento de pinça com dois dedos para aproximar ou afastar o zoom e arraste a tela para movimentar o campo de visão.'),
  tut('Etapas de observação', 'Etapas que solicitam verificar dados ou observar elementos serão concluídas executando exatamente a interação demonstrada ao lado da tela de instrução.'),
  tut('Modos de exibição', 'No menu superior direito, alterne entre a visualização padrão e o modo tela cheia. Se estiver utilizando um óculos de realidade virtual Meta Quest, ative o modo imersivo (VR) através deste mesmo menu para integrar-se totalmente ao ambiente 3D.'),
];
$('#b-ementa').onclick = () => $('#left').classList.toggle('mini');
const openEmenta = () => openWin('pages', [{ html: CONTEXT }, { html: CHALLENGE }], 0, true);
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
        scene.setView('amplo', 0.8);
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
const tbl = (head, rows) => `<table class="tbl" style="margin-top:3rem"><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const DOC_PAGES = {
  circuit: { title: 'Projeto elétrico', html: () => `<div style="text-align:center">${circuitSvg()}</div>` },
  plate: { title: 'Etiqueta do motor', html: () => `<img alt="Etiqueta do motor" src="${PLATE()}" style="margin-top:2rem">` },
  factory: { title: 'Parametrização Inicial de Fábrica', html: () => tbl(['PARÂMETRO', 'Função', 'Valor', 'Ajuste de fábrica'], [['P204', 'Carrega/Salva parâmetros', '0 a 4= Sem Função<br>5= Carrega 60Hz<br>6= Carrega 50Hz', '0']]) },
  params: {
    title: 'Tabela parâmetros',
    html: () =>
      tbl(['PARÂMETRO', 'Função', 'Valor', 'Ajuste de fábrica'], [
        ['P400', 'Tensão nominal do motor', '200V a 600V', '380V'],
        ['P401', 'Corrente nominal do motor', '0,0A a 200,0A', '4,3A'],
        ['P402', 'Rotação nominal do motor', '0rpm a 30000rpm', '1710rpm'],
        ['P403', 'Frequência nominal do motor', '0 a 500 Hz', '60 Hz'],
        ['P404', 'Potência nominal do motor', '0= 0,16HP (0,12kW)<br>1= 0,25HP (0,18kW)<br>2= 0,33HP (0,25kW)<br>3= 0,50HP (0,37kW)<br>4= 0,75HP (0,55kW)<br>5= 1,00 HP (0,75kW)<br>6= 1,50HP (1,10kW)<br>7= 2,00HP (1,50kW)<br>8= 3,00HP (2,20kW)<br>9= 4,00HP (3,00kW)<br>10= 5,00HP (3,7kW)<br>11= 5,50HP (4,00kW)<br>12= 6,00HP (4,50kW)<br>13= 7,50HP (5,50kW)<br>14= 10,00HP (7,50kW)', '7 - Deve ser conforme motor e compatibilidade da potência do inversor.'],
        ['P407', 'Fator potência nominal motor', '0,50 a 0,99', '0,80'],
      ]),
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
  openEmenta();
}
window.__lab = { lab, scene, ui, VIEW_CYCLE };
