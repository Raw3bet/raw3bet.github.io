// Moteur de Texas Hold'em No-Limit qui fait autorité côté serveur.
// Pur JavaScript, sans dépendance : utilisable dans un Worker Cloudflare et dans Node (tests).
// Cartes : 0..51, rang = c>>2 (0=2 … 12=As), couleur = c&3 (même codage que l'appli).
import { evalHand } from './eval.js';

export function shuffledDeck(rand = secureRandom) {
  const d = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
export function secureRandom() {
  const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296;
}

// Crée une table. seats : nombre de places (2..10).
export function newTable({ seats = 6, sb = 1, bb = 2, ante = 0 } = {}) {
  return { N: seats, sb, bb, ante, seat: Array(seats).fill(null), btn: -1, handNo: 0, hand: null };
}

// Assoit un joueur. Renvoie l'index de la place ou -1.
export function sit(T, player, at = -1) {
  if (at >= 0) { if (at >= T.N || T.seat[at]) return -1; } else { at = T.seat.findIndex(x => !x); if (at < 0) return -1; }
  T.seat[at] = { id: player.id, name: player.name, stack: player.stack, out: false, sitOut: false };
  return at;
}
export function leave(T, i) { const p = T.seat[i]; if (!p) return 0; if (T.hand && T.hand.inHand[i] && !T.hand.done) { p.leaving = true; return null; } T.seat[i] = null; return p.stack; }

const active = (T, i) => T.seat[i] && !T.seat[i].sitOut && T.seat[i].stack > 0;
function nextSeat(T, from, pred) { for (let k = 1; k <= T.N; k++) { const i = (from + k + T.N) % T.N; if (pred(i)) return i; } return -1; }

// Démarre une main. Renvoie false s'il n'y a pas au moins 2 joueurs.
export function startHand(T, rand = secureRandom) {
  const players = [...Array(T.N).keys()].filter(i => active(T, i));
  if (players.length < 2) return false;
  T.btn = nextSeat(T, T.btn, i => active(T, i));
  const H = {
    no: ++T.handNo, deck: shuffledDeck(rand), board: [], hole: Array(T.N).fill(null),
    inHand: Array(T.N).fill(false), folded: Array(T.N).fill(false), allin: Array(T.N).fill(false),
    bet: Array(T.N).fill(0), contrib: Array(T.N).fill(0), street: 0, toAct: -1,
    lastRaiseSize: T.bb, curBet: 0, acted: Array(T.N).fill(false), log: [], done: false, result: null,
    startStack: Array(T.N).fill(0),
  };
  T.hand = H;
  for (const i of players) { H.inHand[i] = true; H.startStack[i] = T.seat[i].stack; }
  // antes
  if (T.ante) for (const i of players) post(T, i, Math.min(T.ante, T.seat[i].stack), true);
  // blindes (en tête-à-tête, le bouton est petite blinde)
  const hu = players.length === 2;
  const sbS = hu ? T.btn : nextSeat(T, T.btn, i => H.inHand[i]);
  const bbS = nextSeat(T, sbS, i => H.inHand[i]);
  H.sbS = sbS; H.bbS = bbS;
  post(T, sbS, Math.min(T.sb, T.seat[sbS].stack));
  post(T, bbS, Math.min(T.bb, T.seat[bbS].stack));
  H.curBet = Math.max(...H.bet);
  // distribution
  let c = 0; for (const i of players) H.hole[i] = [H.deck[c++], H.deck[c++]]; H.dc = c;
  H.toAct = nextSeat(T, bbS, i => canAct(H, i));
  if (H.toAct < 0 || everyoneDone(T)) runOut(T);
  return true;
}

function post(T, i, amt, isAnte = false) {
  const H = T.hand, p = T.seat[i]; amt = Math.min(amt, p.stack);
  p.stack -= amt; H.contrib[i] += amt; if (!isAnte) H.bet[i] += amt;
  if (p.stack === 0) H.allin[i] = true;
}
const canAct = (H, i) => H.inHand[i] && !H.folded[i] && !H.allin[i];

// Ce que la place i peut faire maintenant.
export function legal(T, i) {
  const H = T.hand; if (!H || H.done || H.toAct !== i) return null;
  const p = T.seat[i], toCall = Math.min(H.curBet - H.bet[i], p.stack);
  const maxTo = H.bet[i] + p.stack;
  const minTo = Math.min(maxTo, H.curBet === 0 ? T.bb : H.curBet + H.lastRaiseSize);
  // Une relance n'est rouverte que si une relance complète a eu lieu depuis notre dernière action.
  const canRaise = maxTo > H.curBet && !(H.acted[i] && H.reopenBlocked && H.reopenBlocked[i]);
  return { toCall, canCheck: toCall === 0, minTo, maxTo, canRaise };
}

// Applique une action. a : 'f' (se coucher), 'k' (parler), 'c' (suivre), 'r' (miser/relancer à « to »).
// Renvoie { ok:true } ou { ok:false, err }.
export function act(T, i, a, to) {
  const H = T.hand; const L = legal(T, i);
  if (!L) return { ok: false, err: 'not_your_turn' };
  if (a === 'k' && !L.canCheck) a = 'f';
  if (a === 'c' && L.toCall === 0) a = 'k';
  if (a === 'f') { H.folded[i] = true; }
  else if (a === 'k') { if (!L.canCheck) return { ok: false, err: 'cannot_check' }; }
  else if (a === 'c') { post(T, i, L.toCall); }
  else if (a === 'r') {
    if (!L.canRaise) return { ok: false, err: 'cannot_raise' };
    to = Math.floor(Number(to));
    if (!Number.isFinite(to)) return { ok: false, err: 'bad_amount' };
    if (to > L.maxTo) to = L.maxTo;
    if (to < L.minTo && to !== L.maxTo) return { ok: false, err: 'too_small' };
    const raiseSize = to - H.curBet;
    post(T, i, to - H.bet[i]);
    if (raiseSize >= H.lastRaiseSize) { H.lastRaiseSize = raiseSize; H.reopenBlocked = null; }
    else { // tapis incomplet : ne rouvre pas les relances pour ceux qui ont déjà agi
      H.reopenBlocked = H.acted.map((x, k) => x && k !== i);
    }
    if (to > H.curBet) { H.curBet = to; for (let k = 0; k < T.N; k++) if (k !== i && !H.reopenBlocked?.[k]) H.acted[k] = false; }
  } else return { ok: false, err: 'bad_action' };
  H.acted[i] = true;
  H.log.push({ s: H.street, i, a, to: H.bet[i] });
  advance(T);
  return { ok: true };
}

function liveCount(H) { return H.inHand.filter((x, i) => x && !H.folded[i]).length; }
function everyoneDone(T) {
  const H = T.hand; const can = [...Array(T.N).keys()].filter(i => canAct(H, i));
  if (can.length === 0) return true;
  if (can.length === 1) { const i = can[0]; return H.bet[i] >= H.curBet; }
  return false;
}
function roundClosed(T) {
  const H = T.hand;
  return [...Array(T.N).keys()].filter(i => canAct(H, i)).every(i => H.acted[i] && H.bet[i] === H.curBet);
}

function advance(T) {
  const H = T.hand;
  if (liveCount(H) === 1) return finish(T);
  if (!roundClosed(T)) { H.toAct = nextSeat(T, H.toAct, i => canAct(H, i)); return; }
  if (everyoneDone(T) || H.street === 3) { if (H.street === 3) return finish(T); return runOut(T); }
  nextStreet(T);
  if (everyoneDone(T)) return runOut(T);
}
function nextStreet(T) {
  const H = T.hand;
  H.street++; H.bet.fill(0); H.curBet = 0; H.lastRaiseSize = T.bb; H.acted.fill(false); H.reopenBlocked = null;
  const n = H.street === 1 ? 3 : 1; for (let k = 0; k < n; k++) H.board.push(H.deck[H.dc++]);
  H.toAct = nextSeat(T, T.btn, i => canAct(H, i));
}
function runOut(T) { const H = T.hand; while (H.board.length < 5) { H.board.push(H.deck[H.dc++]); } H.street = 3; finish(T); }

// Calcule les pots (principal + annexes) et les gagnants, puis paie.
function finish(T) {
  const H = T.hand; H.toAct = -1;
  const live = [...Array(T.N).keys()].filter(i => H.inHand[i] && !H.folded[i]);
  const showdown = live.length > 1;
  const score = Array(T.N).fill(-1);
  if (showdown) for (const i of live) score[i] = evalHand([...H.hole[i], ...H.board]);
  const levels = [...new Set(H.contrib.filter((c, i) => H.inHand[i] && c > 0))].sort((a, b) => a - b);
  const pots = []; let prev = 0;
  for (const lv of levels) {
    let amt = 0; for (let i = 0; i < T.N; i++) amt += Math.max(0, Math.min(H.contrib[i], lv) - prev);
    const elig = live.filter(i => H.contrib[i] >= lv);
    if (amt > 0) { const last = pots[pots.length - 1]; if (elig.length && last && last.elig.join() === elig.join()) last.amt += amt; else if (elig.length) pots.push({ amt, elig }); else if (pots.length) pots[pots.length - 1].amt += amt; }
    prev = lv;
  }
  // contributions des joueurs hors main (ne devrait pas arriver) : ignorées
  const won = Array(T.N).fill(0);
  for (const P of pots) {
    let best = -1, win = [];
    if (!showdown) win = P.elig.length ? P.elig : live;
    else for (const i of P.elig) { if (score[i] > best) { best = score[i]; win = [i]; } else if (score[i] === best) win.push(i); }
    if (!win.length) win = live;
    const share = Math.floor(P.amt / win.length); let rem = P.amt - share * win.length;
    // jeton restant : au premier gagnant après le bouton
    const order = [...win].sort((a, b) => ((a - T.btn - 1 + T.N) % T.N) - ((b - T.btn - 1 + T.N) % T.N));
    for (const w of order) { won[w] += share + (rem > 0 ? 1 : 0); if (rem > 0) rem--; }
    P.win = win;
  }
  for (let i = 0; i < T.N; i++) if (won[i]) T.seat[i].stack += won[i];
  H.done = true;
  H.result = { pots, won, showdown, shown: showdown ? live : [], score: showdown ? score : null };
  // joueurs éliminés / partis
  for (let i = 0; i < T.N; i++) { const p = T.seat[i]; if (!p) continue; if (p.leaving) { H.left = H.left || []; H.left.push({ i, id: p.id, stack: p.stack }); T.seat[i] = null; } }
}

// Vue de la table pour la place « me » : on ne voit que SES cartes (et celles montrées à l'abattage).
export function view(T, me) {
  const H = T.hand;
  return {
    N: T.N, sb: T.sb, bb: T.bb, btn: T.btn, handNo: T.handNo,
    seats: T.seat.map((p, i) => p && { name: p.name, stack: p.stack, sitOut: p.sitOut, id: p.id }),
    hand: H && {
      no: H.no, board: H.board, street: H.street, toAct: H.toAct, bet: H.bet, contrib: H.contrib, curBet: H.curBet,
      folded: H.folded, allin: H.allin, inHand: H.inHand, done: H.done, sbS: H.sbS, bbS: H.bbS,
      hole: H.hole.map((h, i) => !h ? null : (i === me || (H.done && H.result && H.result.shown.includes(i))) ? h : 'xx'),
      result: H.done ? { won: H.result.won, showdown: H.result.showdown, pots: H.result.pots.map(p => ({ amt: p.amt, win: p.win })) } : null,
      legal: me != null ? legal(T, me) : null,
    },
  };
}

// Total des jetons sur la table (pour vérifier qu'aucun jeton n'est créé ni perdu).
export function totalChips(T) {
  let s = 0; for (const p of T.seat) if (p) s += p.stack;
  const H = T.hand; if (H && !H.done) s += H.contrib.reduce((a, b) => a + b, 0);
  if (H && H.left) for (const l of H.left) s += l.stack;
  return s;
}
