// Run: node test/progs.test.mjs  — round-trip and overlap checks for the schedule <-> program mapping.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let Card;
globalThis.HTMLElement = class {};
globalThis.window = globalThis;
globalThis.customElements = { get: () => undefined, define: (n, c) => { if (n === 'ac-schedule-card') Card = c; } };
console.info = () => {};
new Function(readFileSync(new URL('../dist/ac-schedule-card.js', import.meta.url), 'utf8'))();
const { _progs: progs, _blocks: blocks } = Card;
const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const manual = { from: '12:00:00', to: '13:00:00' };
const base = { id: 'x', name: 'x', sunday: [manual] };
const g = { p: 'a', ini: '23:00', dur: 120, ativo: true, modo: 'heat', temp: 21, vent: 'auto', dias: [false, false, false, false, false, false, true] };
const sc = blocks(base, [g], 'Overlap', names);
assert.deepEqual(sc.sunday.map(b => b.from), ['12:00:00', '23:00:00']);
assert.deepEqual(sc.monday, [{ from: '00:00:00', to: '01:00:00', data: { p: 'a', ini: '23:00', dur: 120, ativo: true, modo: 'heat', temp: 21, vent: 'auto' } }]);
assert.equal(sc.sunday[1].to, '24:00:00');
assert.deepEqual(progs(sc), [g]); // midnight continuation does not add Monday
assert.throws(() => blocks(sc, [g, { ...g, p: 'b', ini: '23:30', dur: 15 }], 'Overlap', names), /Overlap \(Sun, 23:30\)/);
console.log('ok');
