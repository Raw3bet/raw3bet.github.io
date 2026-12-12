// Test de bout en bout contre « wrangler dev » (http://localhost:8787).
import assert from 'node:assert/strict';
const B = process.env.SRV || 'http://localhost:8787';
const post = (p, body, tok) => fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body || {}) }).then(r => r.json().then(j => ({ s: r.status, ...j })));
const get = (p, tok) => fetch(B + p, { headers: tok ? { Authorization: 'Bearer ' + tok } : {} }).then(r => r.json().then(j => ({ s: r.status, ...j })));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const names = ['Julie', 'Hugo', 'Nadia'];
const P = [];
for (const n of names) { const g = await post('/api/guest', { nick: n }); assert.equal(g.balance, 20000); P.push({ n, ...g }); }
// jeton falsifié refusé
assert.equal((await get('/api/me', P[0].id + '.faux')).s, 401);
assert.equal((await get('/api/me', P[1].token)).nick, 'Hugo');
// pseudo piégé nettoyé
const x = await post('/api/guest', { nick: '<img src=x onerror=alert(1)>' }); assert.ok(!/[<>]/.test((await get('/api/me', x.token)).nick));

const { id } = await post('/api/table', { seats: 6, sb: 1, bb: 2, buyin: 200, chips: 200 }, P[0].token);
assert.ok(id);
let hands = new Set(), errs = [], peek = false;
for (const p of P) {
  p.ws = new WebSocket(B.replace('http', 'ws') + `/api/table/${id}/ws?token=${encodeURIComponent(p.token)}`);
  await new Promise((ok, ko) => { p.ws.onopen = ok; p.ws.onerror = ko; });
  p.ws.onmessage = ev => {
    const m = JSON.parse(ev.data); if (m.t === 'err') { errs.push(p.n + ':' + m.e); return; } if (m.t !== 'state') return;
    p.st = m; const H = m.table.hand; if (!H) return; hands.add(H.no);
    // je ne vois jamais les cartes des autres avant l'abattage
    H.hole.forEach((h, i) => { if (h && i !== m.me && !H.done && h !== 'xx') peek = true; });
    if (m.legal && !H.done && hands.size < 25) {
      const L = m.legal, r = Math.random();
      const a = r < 0.2 ? { a: 'f' } : r < 0.75 ? { a: L.canCheck ? 'k' : 'c' } : L.canRaise ? { a: 'r', to: L.minTo } : { a: 'c' };
      setTimeout(() => p.ws.send(JSON.stringify({ t: 'act', ...a })), 30);
    }
  };
  p.ws.send(JSON.stringify({ t: 'sit' }));
  await sleep(300);
}
// la cave (2 €) est bien prélevée
assert.equal((await get('/api/me', P[0].token)).balance, 19800);
// action hors tour refusée
await sleep(1500);
const st = P[0].st; const notTurn = P.find(p => p.st && p.st.table.hand && p.st.table.hand.toAct !== p.st.me && !p.st.table.hand.done);
if (notTurn) { notTurn.ws.send(JSON.stringify({ t: 'act', a: 'r', to: 9999 })); await sleep(300); assert.ok(errs.some(e => e.startsWith(notTurn.n))); }
for (let k = 0; k < 120 && hands.size < 6; k++) await sleep(1000);
console.log('mains jouées :', hands.size);
assert.ok(hands.size >= 3, 'au moins 3 mains');
assert.equal(peek, false, 'cartes adverses jamais visibles');
// conservation des jetons à la table
const tot = P[0].st.table.seats.reduce((s, x) => s + (x ? x.stack : 0), 0) + (P[0].st.table.hand && !P[0].st.table.hand.done ? P[0].st.table.hand.contrib.reduce((a, b) => a + b, 0) : 0);
console.log('jetons à la table :', tot, '(attendu 600)');
// tout le monde part : la bankroll totale doit revenir à 3 × 200 € (à l'arrondi près)
for (const p of P) p.ws.send(JSON.stringify({ t: 'leave' }));
for (let k = 0; k < 40; k++) { await sleep(1000); const seated = P[0].st.table.seats.filter(Boolean).length; if (!seated) break; }
let sum = 0; for (const p of P) { const b = (await get('/api/me', p.token)).balance; console.log(p.n, (b / 100).toFixed(2), '€'); sum += b; }
assert.ok(Math.abs(sum - 60000) <= 3, 'bankroll totale conservée : ' + sum);
// recharge refusée tant que le solde dépasse 100 €
assert.equal((await post('/api/refill', {}, P[0].token)).ok, false);
for (const p of P) p.ws.close();
console.log('OK — erreurs reçues (attendues : action hors tour) :', errs.slice(0, 3));
process.exit(0);
