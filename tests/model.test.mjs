import assert from 'node:assert/strict';
import { Lab, WIRING_OPS, opPhrase, STEPS } from '../dist/model.js';
import { TERMINALS, MODULES } from '../dist/layout.js';

/* Bornes únicos e dentro dos módulos. */
const ids = new Set();
for (const m of MODULES) for (const t of m.terminals) { assert(!ids.has(t.id), 'duplicado ' + t.id); ids.add(t.id); }
for (const [a, b] of WIRING_OPS) assert(TERMINALS[a] && TERMINALS[b], 'borne inexistente ' + a + b);

const lab = new Lab();
assert.equal(lab.step, 0);

/* Etapa 1: ligações; dica segue a ordem do checklist. */
assert.equal(lab.hint().text, 'Ligar cabo entre borne 1R da alimentação e borne 1 do disjuntor');
assert.equal(lab.verify().ok, false);
assert.equal(lab.addCable('SUP.1R', 'DJ.1').ok, true);
assert.equal(lab.addCable('DJ.1', 'SUP.1R').ok, false, 'duplicado');
assert.equal(lab.addCable('K1.A1', 'K2.A1').ok, true); // cabo fora do esquema
let r = lab.verify();
assert.equal(r.ok, false);
lab.removeCable(2);
for (const [a, b] of WIRING_OPS) lab.addCable(a, b, 'vermelho');
assert.equal(opPhrase(['MOT.T', 'INV.PEo']), 'Ligar cabo entre borne T do motor e borne Terra do inversor');
assert.equal(opPhrase(['MOT.U2', 'MOT.V2']), 'Ligar cabo entre borne U2 e V2 do motor');
assert.equal(lab.inv.powered, false, 'sem energia até ligar a chave e o disjuntor');
r = lab.verify();
assert.deepEqual([r.ok, r.advanced], [true, true]);
assert.equal(STEPS[lab.step].id, 'factory');

/* Etapa 1.1: alimentação → disjuntor → menu → PARAM → P0204 = 5. */
assert.equal(lab.toggle('breaker').ok, false, 'disjuntor depende da alimentação');
lab.toggle('supply');
lab.toggle('breaker');
assert.equal(lab.inv.powered, true);
const inv = lab.inv;
const press = (k, n = 1) => { for (let i = 0; i < n; i++) inv.press(k, i); };
press('enter'); // menu
assert.equal(inv.mode, 'menu');
press('enter'); // PARAM
assert.equal(inv.mode, 'nav');
press('up', 3);
assert.equal(inv.sel, 3);
press('enter');
assert.equal(inv.mode, 'nav', 'outros parâmetros não funcionam');
while (inv.sel < 204) press('up');
assert.equal(inv.sel, 204);
press('enter');
assert.equal(inv.mode, 'edit');
assert.equal(lab.verify().ok, false);
press('up', 5);
assert.equal(inv.edit, 5);
press('enter');
assert.equal(inv.mode, 'busy');
inv.tick(2);
assert.equal(inv.mode, 'mon');
r = lab.verify();
assert.equal(r.advanced, true);

/* Etapa 1.2: placa, checagens e parâmetros. */
assert.equal(lab.eyes().includes('plate'), true);
assert.equal(lab.verify().ok, false);
lab.observe('plate');
const goTo = n => { press('enter', 0); };
inv.mode = 'mon';
press('enter'); press('enter');
const nav = n => { while (inv.sel < n) press('up'); while (inv.sel > n) press('down'); };
nav(400);
assert.deepEqual(lab.eyes(), ['display']);
assert.equal(lab.observe('display'), true);
const setP = (n, v) => {
  nav(n);
  press('enter');
  assert.equal(inv.mode, 'edit', 'editar ' + n);
  for (let i = 0; i < 4000 && Math.abs(inv.edit - v) > 1e-9; i++) inv.press(inv.edit < v ? "up" : "down", Math.abs(inv.edit - v) > 20 ? i : 0);
  assert.equal(inv.edit, v);
  press('enter');
  assert.equal(inv.mode, 'nav');
};
setP(401, 1.8);
setP(402, 1690);
nav(403);
lab.observe('display');
setP(404, 4);
setP(407, 0.69);
assert.equal(lab.hint().text, 'Parâmetros conferidos. Clique em Verificar etapa.');
assert.equal(lab.verify().advanced, true);

/* Etapa 1.3: teste de acionamento. */
assert.equal(lab.hint().text, 'Pressionar botão ligar no inversor');
const run = s => { for (let t = 0; t < s; t += 0.05) inv.tick(0.05); };
press('start');
run(2);
assert(inv.out > 2.9 && inv.out <= 3.01, 'gira a 3 Hz: ' + inv.out);
assert(inv.angle > 0, 'sentido horário');
press('rev');
run(3);
assert.equal(inv.dir, -1);
assert(inv.angle < 0 || inv.out > 0);
press('esc', 1);
assert.equal(inv.mode, 'menu');
press('esc', 1);
assert.equal(inv.mode, 'mon');
for (let i = 0; i < 400 && inv.ref < 66; i++) inv.press("up", i);
assert.equal(inv.ref, 66);
run(8);
assert(inv.out >= 65.95);
assert.equal(lab.verify().ok, false);
press('rev');
run(20);
assert.equal(inv.dir, 1);
r = lab.verify();
assert.deepEqual([r.ok, r.finished], [true, true]);

/* Persistência. */
const copy = new Lab();
assert.equal(copy.load(JSON.parse(JSON.stringify(lab.save()))), true);
assert.equal(copy.step, 3);
assert.equal(copy.inv.params[401], 1.8);
console.log('model.test.mjs OK');
