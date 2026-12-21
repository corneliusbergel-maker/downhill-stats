// Reads all networks once, keeps the last good value of each, appends good reads to the history.
//   node collector/collect.mjs           normal run
//   node collector/collect.mjs --probe   checks the readers against two large public profiles, writes nothing
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as sources from './sources.mjs';

const file = (name) => new URL(`../site/${name}`, import.meta.url);
const load = async (name, fallback) => { try { return JSON.parse(await readFile(file(name), 'utf8')); } catch { return fallback; } };

if (process.argv.includes('--probe')) {
  for (const n of ['tiktok', 'youtube']) {
    try { const r = await sources[n]({ handle: n }); console.log(n, 'OK', r.source, JSON.stringify(r.values), 'posts read:', r.latest.length, JSON.stringify(r.latest.slice(0, 1))); }
    catch (e) { console.log(n, 'PROBLEM', e.status, e.reason || e.stack); }
  }
  const r = await fetch('https://graph.instagram.com/v24.0/me?fields=id', { signal: AbortSignal.timeout(20000) }).catch((e) => ({ status: e.message, text: () => '' }));
  console.log('instagram api without token', r.status, (await r.text()).slice(0, 160));
  process.exit(0);
}

const config = await load('config.json', {});
const latest = await load('data/latest.json', { networks: {} });
const history = await load('data/history.json', {});
const now = new Date();

for (const name of ['instagram', 'tiktok', 'youtube']) {
  const handle = config[name]?.handle || null;
  const before = latest.networks[name] || {};
  const same = before.handle === handle;
  const next = { handle, status: 'not_connected', reason: 'handle_missing', triedAt: now.toISOString(), readAt: null, source: null, approx: false, values: null, latest: [] };
  if (same) Object.assign(next, { readAt: before.readAt, source: before.source, approx: before.approx, values: before.values, latest: before.latest });
  if (handle) {
    try {
      const r = await sources[name]({ handle });
      const v = r.values, stated = Object.values(v).some((x) => x !== null);
      Object.assign(next, r, { status: 'ok', reason: stated ? null : 'numbers_hidden', readAt: now.toISOString() });
      if (stated) (history[name] ||= []).push([Math.floor(now / 1000), v.followers, v.views, v.likes, v.posts]);
    } catch (e) {
      next.status = e.status || 'failed';
      next.reason = e.reason || 'reader_broken';
      if (!e.reason) console.log(e.stack?.replace(/access_token=[^&\s]+|key=[^&\s]+/g, '***'));
    }
  }
  latest.networks[name] = next;
  console.log(name, next.status, next.reason || '', JSON.stringify(next.values));
}

// Thin out: everything for 14 days, then one point an hour, after 90 days one a day.
for (const name of Object.keys(history)) {
  const t0 = now / 1000, keep = new Map();
  for (const row of history[name]) {
    const age = (t0 - row[0]) / 86400;
    keep.set(age < 14 ? row[0] : age < 90 ? 'h' + Math.floor(row[0] / 3600) : 'd' + Math.floor(row[0] / 86400), row);
  }
  history[name] = [...keep.values()];
}

latest.checkedAt = now.toISOString();
await mkdir(file('data/'), { recursive: true });
await writeFile(file('data/latest.json'), JSON.stringify(latest, null, 1));
await writeFile(file('data/history.json'), JSON.stringify(history).replace(/\],\[/g, '],\n[') + '\n');
