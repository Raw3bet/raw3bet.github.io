import { newTable, sit, startHand, act, legal, view, totalChips } from '../src/holdem.js';
import assert from 'node:assert/strict';
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
let hands = 0, showdowns = 0, sidepots = 0;
for (let g = 0; g < 400; g++) {
  const N = 2 + Math.floor(rnd() * 9); const T = newTable({ seats: N, sb: 5, bb: 10, ante: g % 5 === 0 ? 1 : 0 });
  for (let i = 0; i < N; i++) sit(T, { id: 'p' + i, name: 'P' + i, stack: 200 + Math.floor(rnd() * 1800) });
  const total0 = totalChips(T);
  for (let h = 0; h < 60; h++) {
    if (!startHand(T, rnd)) break; hands++;
    assert.equal(totalChips(T), total0, 'chips after start');
    let guard = 0;
    while (!T.hand.done) {
      const i = T.hand.toAct; const L = legal(T, i); assert.ok(L, 'legal for toAct');
      const r = rnd(); let res;
      if (r < 0.15) res = act(T, i, 'f');
      else if (r < 0.6) res = act(T, i, L.canCheck ? 'k' : 'c');
      else if (L.canRaise) res = act(T, i, 'r', r < 0.9 ? L.minTo + Math.floor(rnd() * 3) * T.bb : L.maxTo);
      else res = act(T, i, 'c');
      assert.ok(res.ok, 'action refused: ' + res.err);
      // une action hors tour doit être refusée
      const other = (i + 1) % N; if (!T.hand.done && T.hand.toAct !== other) assert.equal(act(T, other, 'k').ok, false);
      assert.equal(totalChips(T), total0, 'chips during hand');
      if (++guard > 500) throw new Error('loop');
    }
    if (T.hand.result.showdown) showdowns++; if (T.hand.result.pots.length > 1) sidepots++;
    // la vue d'un joueur ne montre pas les cartes des autres avant l'abattage
    for (const p of T.seat) if (p && p.stack < 0) throw new Error('negative stack');
    for (let i = 0; i < N; i++) if (T.seat[i] && T.seat[i].stack === 0) T.seat[i].sitOut = true;
  }
}
// cartes cachées : vue en cours de main
{ const T = newTable({ seats: 3 }); for (let i = 0; i < 3; i++) sit(T, { id: 'a' + i, name: 'A', stack: 100 }); startHand(T, rnd);
  const v = view(T, 0); assert.ok(Array.isArray(v.hand.hole[0])); assert.equal(v.hand.hole[1], 'xx'); assert.equal(v.hand.hole[2], 'xx'); }
// pot annexe déterministe : A tapis 50, B et C 200 chacun
{ const T = newTable({ seats: 3, sb: 1, bb: 2 }); sit(T, { id: 'A', name: 'A', stack: 50 }); sit(T, { id: 'B', name: 'B', stack: 200 }); sit(T, { id: 'C', name: 'C', stack: 200 });
  startHand(T, rnd); let g = 0;
  while (!T.hand.done && g++ < 50) { const i = T.hand.toAct, L = legal(T, i); if (L.canRaise) act(T, i, 'r', L.maxTo); else act(T, i, L.canCheck ? 'k' : 'c'); }
  assert.equal(T.hand.result.pots[0].amt, 150); assert.equal(T.hand.result.pots[1].amt, 300); assert.equal(totalChips(T), 450); }
console.log(`OK : ${hands} mains, ${showdowns} abattages, ${sidepots} avec pot annexe — aucun jeton créé ni perdu`);
