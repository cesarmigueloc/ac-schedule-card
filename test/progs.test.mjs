// Run: node test/progs.test.mjs - round-trip and overlap checks for the schedule <-> program mapping.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let Card, Timer;
globalThis.HTMLElement = class {};
globalThis.window = globalThis;
globalThis.customElements = { get: () => undefined, define: (n, c) => { if (n === 'ac-schedule-card') Card = c; if (n === 'ac-timer-card') Timer = c; } };
console.info = () => {};
new Function(readFileSync(new URL('../dist/ac-schedule-card.js', import.meta.url), 'utf8'))();
const { _progs: progs, _blocks: blocks } = Card;
const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const manual = { from: '12:00:00', to: '13:00:00' };
const base = { id: 'x', name: 'x', sunday: [manual] };
const g = { id: 'a', start: '23:00', duration: 120, enabled: true, mode: 'heat', temp: 21, fan: 'auto', days: [false, false, false, false, false, false, true] };
const sc = blocks(base, [g], 'Overlap', names);
assert.deepEqual(sc.sunday.map(b => b.from), ['12:00:00', '23:00:00']);
assert.deepEqual(sc.monday, [{ from: '00:00:00', to: '01:00:00', data: { id: 'a', start: '23:00', duration: 120, enabled: true, mode: 'heat', temp: 21, fan: 'auto' } }]);
assert.equal(sc.sunday[1].to, '24:00:00');
assert.deepEqual(progs(sc), [g]); // midnight continuation does not add Monday
assert.throws(() => blocks(sc, [g, { ...g, id: 'b', start: '23:30', duration: 15 }], 'Overlap', names), /Overlap \(Sun, 23:30\)/);

// data saved before v2.0.0 used other key names: it is read, and rewritten with the new names on save
const legacy = { id: 'y', name: 'y', tuesday: [{ from: '08:00:00', to: '09:00:00', data: { p: 'b', ini: '08:00', dur: 60, ativo: false, modo: 'cool', temp: 24, vent: 'low' } }] };
const [lg] = progs(legacy);
assert.deepEqual(lg, { id: 'b', start: '08:00', duration: 60, enabled: false, mode: 'cool', temp: 24, fan: 'low', days: [false, true, false, false, false, false, false] });
assert.deepEqual(blocks(legacy, [lg], 'Overlap', names).tuesday[0].data, { id: 'b', start: '08:00', duration: 60, enabled: false, mode: 'cool', temp: 24, fan: 'low' });
assert.deepEqual(blocks(legacy, [], 'Overlap', names).tuesday, []); // legacy blocks count as managed: deleting the program removes them

// timer helpers: "H:MM:SS" attribute to seconds, seconds to countdown text
assert.equal(Timer._secs('0:15:00'), 900);
assert.equal(Timer._secs('1:00:05'), 3605);
assert.equal(Timer._clock(905), '15:05');
assert.equal(Timer._clock(3605), '1:00:05');
console.log('ok');
