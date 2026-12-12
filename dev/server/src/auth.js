// Comptes invités signés : le serveur donne un identifiant + un jeton HMAC.
// Le jeton prouve que l'identifiant a été créé par le serveur (impossible à inventer sans AUTH_SECRET).
const enc = new TextEncoder();
async function key(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function sign(secret, id) { return id + '.' + b64u(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(id))); }
export async function verify(secret, token) {
  if (typeof token !== 'string' || token.length > 200) return null;
  const dot = token.lastIndexOf('.'); if (dot < 1) return null;
  const id = token.slice(0, dot);
  return (await sign(secret, id)) === token ? id : null;
}
export function newId() { const a = new Uint8Array(12); crypto.getRandomValues(a); return 'u' + [...a].map(x => x.toString(16).padStart(2, '0')).join(''); }
