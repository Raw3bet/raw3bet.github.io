// Bankroll en euros fictifs, tenue par le serveur sous forme de registre (journal d'opérations).
// Le solde = somme des opérations : on peut toujours le recalculer et le vérifier.
// Montants en centimes (entiers) pour éviter les erreurs d'arrondi.
export const START = 20000;      // 200 € fictifs à l'inscription
export const REFILL = 5000;      // 50 € fictifs de recharge gratuite
export const REFILL_UNDER = 10000; // recharge possible sous 100 €
export const DAY = 86400000;

export async function balance(db, uid) {
  const r = await db.prepare('SELECT COALESCE(SUM(delta),0) AS b FROM ledger WHERE account=?').bind(uid).first();
  return r ? r.b : 0;
}
// Débit atomique : refuse si le solde ne suffit pas (la condition est vérifiée dans la même requête SQL).
export async function debit(db, uid, cents, reason, ref = null) {
  const r = await db.prepare(
    'INSERT INTO ledger(account,delta,reason,ref,ts) SELECT ?1,-?2,?3,?4,?5 WHERE (SELECT COALESCE(SUM(delta),0) FROM ledger WHERE account=?1) >= ?2'
  ).bind(uid, cents, reason, ref, Date.now()).run();
  return r.meta.changes === 1;
}
export async function credit(db, uid, cents, reason, ref = null) {
  if (cents <= 0) return true;
  await db.prepare('INSERT INTO ledger(account,delta,reason,ref,ts) VALUES(?,?,?,?,?)').bind(uid, cents, reason, ref, Date.now()).run();
  return true;
}
export async function refill(db, uid) {
  const last = await db.prepare("SELECT MAX(ts) AS t FROM ledger WHERE account=? AND reason='refill'").bind(uid).first();
  if (last && last.t && Date.now() - last.t < DAY) return { ok: false, err: 'trop tôt', next: last.t + DAY };
  if (await balance(db, uid) >= REFILL_UNDER) return { ok: false, err: 'solde trop élevé' };
  await credit(db, uid, REFILL, 'refill');
  return { ok: true };
}
