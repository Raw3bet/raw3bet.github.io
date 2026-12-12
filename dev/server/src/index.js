// Point d'entrée du serveur RAW3BET (Cloudflare Worker).
//  - /api/health              : vérifie que le serveur répond
//  - POST /api/guest          : crée un compte invité {nick} -> {id, token, balance}
//  - GET  /api/me             : solde et profil (en-tête Authorization: Bearer <token>)
//  - POST /api/refill         : recharge gratuite quotidienne
//  - POST /api/table          : crée une table privée {seats, sb, bb, buyin} -> {id}
//  - GET  /api/table/:id/ws   : connexion temps réel à une table (WebSocket, ?token=...)
// Chaque table est un Durable Object « Table » : c'est LUI qui mélange, distribue et valide les actions.
import { DurableObject } from 'cloudflare:workers';
import { sign, verify, newId } from './auth.js';
import * as bank from './bank.js';
import { newTable, sit, leave, startHand, legal, act, view } from './holdem.js';

const ALLOWED_ORIGINS = ['https://raw3bet.github.io', 'http://localhost:8766'];
function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Vary': 'Origin',
  };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });
const cleanNick = s => String(s || '').replace(/[<>&"'`\u0000-\u001f]/g, '').trim().slice(0, 16);

async function user(req, env, url) {
  const h = req.headers.get('Authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : url.searchParams.get('token');
  return verify(env.AUTH_SECRET, tok);
}

// La base se prépare toute seule au premier appel (plus besoin de taper du SQL à la main).
let schemaReady = null;
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, nick TEXT NOT NULL, created INTEGER NOT NULL, xp INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, delta INTEGER NOT NULL, reason TEXT NOT NULL, ref TEXT, ts INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS ledger_acc ON ledger(account)',
  'CREATE TABLE IF NOT EXISTS hands (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, no INTEGER NOT NULL, data TEXT NOT NULL, ts INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS hands_tbl ON hands(tbl)',
];
function ensureSchema(env) {
  if (!schemaReady) schemaReady = env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))).catch(e => { schemaReady = null; throw e; });
  return schemaReady;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    await ensureSchema(env);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    const p = url.pathname;
    try {
      if (p === '/api/health') return json(req, { ok: true, v: 1 });

      if (p === '/api/guest' && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        const nick = cleanNick(body.nick); if (nick.length < 2) return json(req, { err: 'pseudo trop court' }, 400);
        const id = newId();
        await env.DB.prepare('INSERT INTO accounts(id,nick,created) VALUES(?,?,?)').bind(id, nick, Date.now()).run();
        await bank.credit(env.DB, id, bank.START, 'start');
        return json(req, { id, token: await sign(env.AUTH_SECRET, id), balance: bank.START });
      }

      const uid = await user(req, env, url);

      if (p === '/api/me') {
        if (!uid) return json(req, { err: 'non connecté' }, 401);
        const a = await env.DB.prepare('SELECT id,nick,created,xp FROM accounts WHERE id=?').bind(uid).first();
        return json(req, { ...a, balance: await bank.balance(env.DB, uid) });
      }
      if (p === '/api/refill' && req.method === 'POST') {
        if (!uid) return json(req, { err: 'non connecté' }, 401);
        const r = await bank.refill(env.DB, uid);
        return json(req, { ...r, balance: await bank.balance(env.DB, uid) });
      }
      if (p === '/api/table' && req.method === 'POST') {
        if (!uid) return json(req, { err: 'non connecté' }, 401);
        const b = await req.json().catch(() => ({}));
        const cfg = {
          seats: Math.min(10, Math.max(2, b.seats | 0 || 6)),
          sb: Math.max(1, b.sb | 0 || 1), bb: Math.max(2, b.bb | 0 || 2),
          buyin: Math.max(0, b.buyin | 0),          // centimes d'euros fictifs (0 = partie sans bankroll)
          chips: Math.max(20, b.chips | 0 || 200),  // jetons reçus pour une cave
          owner: uid,
        };
        if (cfg.bb < cfg.sb) cfg.bb = cfg.sb * 2;
        const id = 't' + newId().slice(1, 11);
        const stub = env.TABLE.get(env.TABLE.idFromName(id));
        await stub.configure(id, cfg);
        return json(req, { id });
      }
      const m = p.match(/^\/api\/table\/([a-z0-9-]{3,40})\/ws$/);
      if (m) {
        if (req.headers.get('Upgrade') !== 'websocket') return json(req, { err: 'websocket attendu' }, 426);
        if (!uid) return json(req, { err: 'non connecté' }, 401);
        const a = await env.DB.prepare('SELECT nick FROM accounts WHERE id=?').bind(uid).first();
        if (!a) return json(req, { err: 'compte inconnu' }, 401);
        const stub = env.TABLE.get(env.TABLE.idFromName(m[1]));
        const fwd = new Request(req.url, req); fwd.headers.set('X-Uid', uid); fwd.headers.set('X-Nick', a.nick);
        return stub.fetch(fwd);
      }
      return json(req, { err: 'introuvable' }, 404);
    } catch (e) {
      return json(req, { err: 'erreur serveur' }, 500);
    }
  },
};

const ACT_MS = 25000, NEXT_MS = 3500;

export class Table extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    ctx.blockConcurrencyWhile(async () => {
      this.cfg = await ctx.storage.get('cfg');
      this.T = await ctx.storage.get('T');
      this.id = await ctx.storage.get('id');
      this.deadline = (await ctx.storage.get('deadline')) || 0;
    });
  }
  async configure(id, cfg) {
    if (this.cfg) return;
    this.id = id; this.cfg = cfg;
    this.T = newTable({ seats: cfg.seats, sb: cfg.sb, bb: cfg.bb });
    await this.save();
  }
  async save() { await this.ctx.storage.put({ cfg: this.cfg, T: this.T, id: this.id, deadline: this.deadline }); }

  async fetch(req) {
    if (!this.cfg) return new Response('table inconnue', { status: 404 });
    const uid = req.headers.get('X-Uid'), nick = req.headers.get('X-Nick');
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [uid]);
    pair[1].serializeAttachment({ uid, nick });
    this.sendState(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  seatOf(uid) { return this.T.seat.findIndex(s => s && s.id === uid); }

  async webSocketMessage(ws, raw) {
    const { uid, nick } = ws.deserializeAttachment();
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.t !== 'string') return;
    const T = this.T, me = this.seatOf(uid);
    const err = e => ws.send(JSON.stringify({ t: 'err', e }));

    if (msg.t === 'sit') {
      if (me >= 0) return err('déjà assis');
      const at = Number.isInteger(msg.seat) ? msg.seat : -1;
      if (at >= 0 && (at >= T.N || T.seat[at])) return err('place prise');
      if (!T.seat.some(s => !s)) return err('table complète');
      if (this.cfg.buyin > 0 && !(await bank.debit(this.env.DB, uid, this.cfg.buyin, 'buyin', this.id))) return err('bankroll insuffisante');
      const i = sit(T, { id: uid, name: nick, stack: this.cfg.chips }, at);
      if (i < 0) { if (this.cfg.buyin > 0) await bank.credit(this.env.DB, uid, this.cfg.buyin, 'refund', this.id); return err('place prise'); }
      await this.afterChange();
    } else if (msg.t === 'act') {
      if (me < 0 || !T.hand || T.hand.done) return err('pas votre tour');
      const r = act(T, me, msg.a, msg.to | 0);
      if (!r.ok) return err(r.err || 'action refusée');
      await this.afterChange();
    } else if (msg.t === 'leave') {
      if (me < 0) return;
      await this.cashOut(me);
      await this.afterChange();
    } else if (msg.t === 'chat') {
      const text = String(msg.text || '').slice(0, 200);
      if (text) this.broadcast({ t: 'chat', from: nick, text });
    }
  }
  async webSocketClose(ws) { /* le joueur reste assis : son temps s'écoule et il est couché automatiquement */ }

  // Rend les jetons d'un joueur qui part en euros fictifs (au prorata de la cave).
  async cashOut(i) {
    const p = this.T.seat[i]; const stack = leave(this.T, i);
    if (stack === null) return; // en pleine main : il partira à la fin (moteur : p.leaving)
    await this.payBack(p.id, stack);
  }
  async payBack(uid, stack) {
    if (this.cfg.buyin > 0 && stack > 0) await bank.credit(this.env.DB, uid, Math.floor(stack * this.cfg.buyin / this.cfg.chips), 'cashout', this.id);
  }

  async afterChange() {
    const T = this.T;
    if (T.hand && T.hand.done) {
      for (const l of T.hand.left || []) await this.payBack(l.id, l.stack);
      T.hand.left = [];
      if (!this.handLogged) { this.handLogged = true; await this.logHand(); }
      this.deadline = Date.now() + NEXT_MS;
    } else if (T.hand && T.hand.toAct >= 0) {
      this.deadline = Date.now() + ACT_MS;
    } else {
      this.deadline = 0;
      if (T.seat.filter(s => s && s.stack > 0).length >= 2) this.deadline = Date.now() + NEXT_MS;
    }
    await this.save();
    if (this.deadline) await this.ctx.storage.setAlarm(this.deadline);
    this.broadcastState();
  }
  async alarm() {
    const T = this.T;
    if (this.deadline && Date.now() < this.deadline - 50) { await this.ctx.storage.setAlarm(this.deadline); return; }
    if (T.hand && !T.hand.done && T.hand.toAct >= 0) {
      const i = T.hand.toAct, L = legal(T, i);
      act(T, i, L && L.canCheck ? 'k' : 'f');           // temps écoulé : parole ou se coucher
    } else {
      // joueurs sans jetons : ils libèrent leur place
      for (let i = 0; i < T.N; i++) if (T.seat[i] && T.seat[i].stack <= 0) T.seat[i] = null;
      this.handLogged = false;
      if (!startHand(T)) { this.deadline = 0; await this.save(); this.broadcastState(); return; }
    }
    await this.afterChange();
  }
  async logHand() {
    const H = this.T.hand;
    try {
      await this.env.DB.prepare('INSERT INTO hands(tbl,no,data,ts) VALUES(?,?,?,?)').bind(this.id, H.no, JSON.stringify({
        players: this.T.seat.map(s => s && s.id), hole: H.hole, board: H.board, log: H.log, won: H.result.won,
      }), Date.now()).run();
    } catch { /* l'historique ne doit jamais bloquer la partie */ }
  }
  sendState(ws) {
    const { uid } = ws.deserializeAttachment(); const me = this.seatOf(uid);
    ws.send(JSON.stringify({ t: 'state', me, deadline: this.deadline, cfg: { seats: this.cfg.seats, sb: this.cfg.sb, bb: this.cfg.bb, buyin: this.cfg.buyin, chips: this.cfg.chips }, table: view(this.T, me), legal: me >= 0 && this.T.hand && this.T.hand.toAct === me ? legal(this.T, me) : null }));
  }
  broadcastState() { for (const ws of this.ctx.getWebSockets()) { try { this.sendState(ws); } catch { } } }
  broadcast(m) { const s = JSON.stringify(m); for (const ws of this.ctx.getWebSockets()) { try { ws.send(s); } catch { } } }
}
