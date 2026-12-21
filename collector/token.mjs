// Instagram tokens live 60 days and are renewed here once a week. The renewed token is kept in the repository
// only in encrypted form (AES-256-GCM); the key comes from the token stored as a GitHub secret.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('./instagram-token.enc.json', import.meta.url);
const WEEK = 7 * 864e5;
const keyOf = (secret) => createHash('sha256').update('downhill-stats:' + secret).digest();

export function seal(secret, text) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), body: body.toString('base64') };
}
export function open(secret, box) {
  const d = createDecipheriv('aes-256-gcm', keyOf(secret), Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(box.body, 'base64')), d.final()]).toString('utf8');
}

export async function instagramToken(api) {
  const secret = process.env.INSTAGRAM_TOKEN?.trim();
  if (!secret) return null;
  let token = secret, renewed = null;
  try { const box = JSON.parse(await readFile(FILE, 'utf8')); token = open(secret, box); renewed = box.renewed; } catch { /* first run, or a new secret was set */ }
  if (!renewed || Date.now() - Date.parse(renewed) > WEEK) {
    try {
      const r = await api(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${token}`);
      token = r.access_token;
      if (process.env.GITHUB_ACTIONS) console.log('::add-mask::' + token);
      await writeFile(FILE, JSON.stringify({ renewed: new Date().toISOString(), ...seal(secret, token) }));
    } catch (e) { console.log('instagram token renewal:', e.reason || e.message); } // tokens younger than 24 h cannot be renewed yet
  }
  return token;
}
