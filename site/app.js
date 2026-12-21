const NETS = {
  instagram: { name: 'Instagram', unit: 'Follower', url: (h) => `https://www.instagram.com/${h}/`, posts: 'Beiträge', stats: ['views', 'likes', 'posts'], gap: { views: 'ohne Freigabe', likes: 'keine Angabe', posts: 'keine Angabe' } },
  tiktok: { name: 'TikTok', unit: 'Follower', url: (h) => `https://www.tiktok.com/@${h}`, embed: (h) => `https://www.tiktok.com/embed/@${h}`, posts: 'Videos', stats: ['likes', 'posts', 'views'], gap: { views: 'im Profil nicht öffentlich', likes: 'keine Angabe', posts: 'keine Angabe' } },
  youtube: { name: 'YouTube', unit: 'Abos', url: (h) => `https://www.youtube.com/@${h}`, posts: 'Videos', stats: ['views', 'posts', 'likes'], gap: { views: 'keine Angabe', likes: 'nur mit API-Schlüssel', posts: 'keine Angabe' } },
};
const METRICS = [['followers', 'Follower'], ['views', 'Aufrufe'], ['likes', 'Likes']];
const OLD = 90 * 60e3;
const $ = (id) => document.getElementById(id);
let latest = null, history = {}, offline = false, range = 'day', metric = 0;

/* ---------- words and numbers ---------- */
const full = new Intl.NumberFormat('de-DE');
const short = (n) => (Math.abs(n) >= 1e9 ? full.format(+(n / 1e9).toFixed(2)) + ' Mrd.' : Math.abs(n) >= 1e6 ? full.format(+(n / 1e6).toFixed(n < 1e7 ? 2 : 1)) + ' Mio.' : full.format(n));
const big = (n) => short(n).replace(/\.$/, '');
const signed = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '\u00b1') + short(Math.abs(n));
const date = (t, o) => new Intl.DateTimeFormat('de-DE', o).format(t);
const dayMonth = (t) => date(t, { day: 'numeric', month: 'numeric' });
const clockTime = (t) => date(t, { hour: '2-digit', minute: '2-digit' });
const midnight = (t = Date.now()) => new Date(t).setHours(0, 0, 0, 0);
function ago(t) {
  const m = Math.floor((Date.now() - t) / 60e3);
  if (m < 1) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  if (m < 48 * 60) return `vor ${Math.floor(m / 60)} Std.`;
  return `vor ${Math.floor(m / 1440)} Tagen`;
}
const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a.at(-1);
// width of a string in the lettering font, in em
const NARROW = { '.': .21, ',': .21, ' ': .22, 1: .35, I: .21 };
const setBig = (el, text) => { el.textContent = text; el.style.setProperty('--w', [...text].reduce((a, c) => a + (NARROW[c] ?? (/[MWmw]/.test(c) ? .68 : .54)), .1).toFixed(2)); return el; };

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined) (k === 'class' ? (el.className = v) : k in el && k !== 'width' ? (el[k] = v) : el.setAttribute(k, v));
  el.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== ''));
  return el;
}
const SVG = 'http://www.w3.org/2000/svg';
function s(tag, props = {}, ...kids) { const el = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(props)) el.setAttribute(k, v); el.append(...kids); return el; }
const icon = (n) => { const u = s('svg', { 'aria-hidden': 'true' }, s('use', { href: '#i-' + n })); return u; };
function swap(el, ...kids) { const box = h('div', {}, ...kids); if (box.innerHTML !== el.innerHTML) el.replaceChildren(...box.childNodes); }

/* ---------- history: rows are [seconds, followers, views, likes, posts] ---------- */
const rowsOf = (n, m) => (history[n] || []).filter((r) => r[m + 1] !== null);
function at(rows, m, t) { let v = null; for (const r of rows) { if (r[0] * 1000 > t) break; v = r[m + 1]; } return v; }
// change inside [a, b); a network's first reading is its starting point, not growth
function change(n, m, a, b) {
  const rows = rowsOf(n, m).filter((r) => r[0] * 1000 < b);
  const inside = rows.filter((r) => r[0] * 1000 >= a);
  if (!inside.length) return null;
  return inside.at(-1)[m + 1] - (at(rows, m, a - 1) ?? inside[0][m + 1]);
}
const names = Object.keys(NETS);
const sum = (vals) => (vals.some((v) => v !== null) ? vals.reduce((x, v) => x + (v ?? 0), 0) : null);
const startOf = (ns, m) => Math.min(...ns.map((n) => (rowsOf(n, m)[0]?.[0] ?? Infinity) * 1000));

function deltas(ns, m) {
  const start = startOf(ns, m), count = Math.max(0, ...ns.map((n) => rowsOf(n, m).length));
  if (count < 2) return [];
  const now = Date.now() + 1, today = sum(ns.map((n) => change(n, m, midnight(), now)));
  if (start >= midnight()) return [`${signed(today ?? 0)} seit Messbeginn um ${clockTime(start)}`];
  const week = midnight() - 6 * 864e5, longer = sum(ns.map((n) => change(n, m, week, now)));
  return [today === null ? 'heute noch nicht gemessen' : `${signed(today)} heute`, `${signed(longer ?? 0)} ${start < week ? 'in 7 Tagen' : 'seit ' + dayMonth(start)}`];
}

/* ---------- head ---------- */
const val = (n, k) => latest.networks[n]?.values?.[k] ?? null;
function missing(n) {
  const d = latest.networks[n] || {}, N = NETS[n].name;
  if (d.status === 'ok') return `${N} zeigt noch keine Zahl`;
  if (d.status === 'not_found') return `${N}-Profil nicht gefunden`;
  if (d.status === 'failed') return `${N} hat nicht geantwortet`;
  return `${N} ist nicht verbunden`;
}
function renderHead() {
  const checked = Date.parse(latest.checkedAt), stands = Date.now() - checked > OLD;
  $('clock').textContent = offline ? `Keine Verbindung. Stand ${ago(checked)}` : stands ? `Die Messung steht. Letzte Zahlen ${ago(checked)}` : `Gemessen ${ago(checked)}`;
  $('clock').classList.toggle('old', offline || stands);
  const have = names.filter((n) => val(n, 'followers') !== null), lack = names.filter((n) => !have.includes(n));
  setBig($('total'), have.length ? big(sum(have.map((n) => val(n, 'followers')))) : '\u2013');
  swap($('total-deltas'), deltas(have, 0).map((t) => h('span', {}, t)));
  const old = have.filter((n) => Date.now() - Date.parse(latest.networks[n].readAt) > OLD);
  $('cover').textContent = [
    have.length ? `Gezählt: ${list(have.map((n) => NETS[n].name))}.` : 'Noch kein Netzwerk liefert Zahlen.',
    lack.length ? `Fehlt: ${list(lack.map(missing))}.` : '',
    old.length && !stands ? `Älterer Stand dabei: ${list(old.map((n) => `${NETS[n].name} ${ago(Date.parse(latest.networks[n].readAt))}`))}.` : '',
  ].filter(Boolean).join(' ').replace(/\.\./g, '.');
  swap($('sums'), [['views', 'Aufrufe'], ['likes', 'Likes'], ['posts', 'Beiträge']].map(([k, label]) => {
    const from = names.filter((n) => val(n, k) !== null);
    return h('div', {}, h('dt', {}, label), h('dd', {}, from.length ? big(sum(from.map((n) => val(n, k)))) : '\u2013', h('small', {}, from.length === 3 ? 'alle drei' : from.length ? 'nur ' + list(from.map((n) => NETS[n].name)) : 'noch keine Zahl')));
  }));
}

/* ---------- the three networks ---------- */
const SAY = {
  not_connected: (n) => ['Nicht verbunden', n === 'instagram' ? 'Instagram gibt Zahlen nur über einen eigenen Zugang heraus. Der ist noch nicht eingerichtet.' : 'Für dieses Netzwerk ist noch kein Profil eingetragen.'],
  not_found: (n, d) => ['Nicht gefunden', `Unter @${d.handle} antwortet noch kein Profil.`],
  failed: (n, d) => d.reason === 'api_error_190' ? ['Zugang abgelaufen', `Der Zugang zu ${NETS[n].name} muss einmal erneuert werden.`] : ['Keine Antwort', `${NETS[n].name} hat beim letzten Versuch keine Zahlen geliefert.`],
  ok: (n) => ['Noch keine Zahl', `${NETS[n].name} zeigt bei einem neuen Profil noch keinen Zähler. Sobald dort einer steht, erscheint er hier.`],
};
function renderNet(n) {
  const N = NETS[n], d = latest.networks[n] || { status: 'not_connected' }, v = d.values, some = v && Object.values(v).some((x) => x !== null);
  const read = Date.parse(d.readAt), tried = Date.parse(d.triedAt);
  const parts = [h('header', {}, icon(n), h('h3', {}, N.name), d.handle && h('a', { href: N.url(d.handle), target: '_blank', rel: 'noopener' }, '@' + d.handle))];
  let main;
  if (some && v.followers !== null) {
    main = [setBig(h('p', { class: 'num' }), big(v.followers)), h('p', { class: 'unit' }, (d.approx && v.followers >= 1000 ? 'ca. ' : '') + N.unit, h('span', {}, deltas([n], 0).slice(0, 1).map((t) => ', ' + t)))];
  } else {
    const [word, say] = SAY[some ? 'ok' : d.status](n, d);
    main = [h('p', { class: 'word' }, word), h('p', { class: 'say' }, say)];
  }
  parts.push(...(n === 'youtube' ? [h('div', { class: 'screen' }, main)] : main));
  if (some) parts.push(h('dl', { class: 'stats' }, N.stats.map((k) => h('div', {}, h('dt', {}, k === 'views' ? 'Aufrufe' : k === 'likes' ? 'Likes' : N.posts), v[k] === null ? h('dd', { class: 'none' }, N.gap[k]) : h('dd', {}, short(v[k]))))));
  if (some || d.status === 'ok') {
    const late = d.status !== 'ok' || Date.now() - read > OLD;
    parts.push(h('p', { class: 'read' + (late ? ' old' : '') }, late ? `Stand ${ago(read)}, nicht aktuell${d.status === 'ok' ? '' : `. Letzter Versuch ${ago(tried)} ohne Antwort`}` : `Gelesen ${ago(read)}`));
  } else if (d.triedAt && d.status !== 'not_connected') parts.push(h('p', { class: 'read' }, `Letzter Versuch ${ago(tried)}`));
  swap($('n-' + n), parts);
}

/* ---------- growth ---------- */
function buckets() {
  const out = [], now = new Date();
  if (range === 'hour') { const top = now.setMinutes(0, 0, 0); for (let i = 23; i >= 0; i--) out.push([top - i * 36e5, top - (i - 1) * 36e5]); return out.map(([a, b]) => ({ a, b, tick: clockTime(a).slice(0, 2), name: `${clockTime(a)} bis ${clockTime(b)} Uhr` })); }
  const day = (i) => { const d = new Date(midnight()); d.setDate(d.getDate() - i); return +d; };
  if (range === 'day') { for (let i = 13; i >= 0; i--) out.push({ a: day(i), b: day(i - 1), tick: i ? date(day(i), { weekday: 'short' }) + ' ' + new Date(day(i)).getDate() + '.' : 'heute', name: i ? date(day(i), { weekday: 'long', day: 'numeric', month: 'long' }) : 'Heute' }); return out; }
  const mon = (new Date().getDay() + 6) % 7;
  for (let i = 11; i >= 0; i--) out.push({ a: day(mon + i * 7), b: day(mon + i * 7 - 7), tick: i ? dayMonth(day(mon + i * 7)) : 'jetzt', name: i ? `Woche ab ${dayMonth(day(mon + i * 7))}` : 'Diese Woche' });
  return out;
}
const nice = (x) => { const p = 10 ** Math.floor(Math.log10(x)); return [1, 2, 5, 10].find((k) => k * p >= x) * p; };
function renderChart() {
  const label = METRICS[metric][1], ns = names.filter((n) => rowsOf(n, metric).length), box = $('chart');
  const data = buckets().map((b) => { const by = Object.fromEntries(ns.map((n) => [n, change(n, metric, b.a, b.b)])); return { ...b, by, v: sum(Object.values(by)) }; });
  const word = { hour: 'in den letzten 24 Stunden', day: 'in den letzten 14 Tagen', week: 'in den letzten 12 Wochen' }[range];
  if (!ns.length) { $('chart-say').textContent = `Für ${label} liefert noch kein Netzwerk eine Zahl. Die Balken beginnen mit der ersten Messung.`; box.replaceChildren(); $('chart-table').replaceChildren(); return; }
  const total = sum(data.map((d) => d.v)) ?? 0, best = data.reduce((x, d) => (d.v > (x?.v ?? 0) ? d : x), null), start = startOf(ns, metric);
  $('chart-say').textContent = [
    start > data[0].a ? `${signed(total)} ${label} seit Messbeginn am ${dayMonth(start)} um ${clockTime(start)}.` : `${signed(total)} ${label} ${word}.`,
    best ? `Am meisten: ${best.name}, ${signed(best.v)}.` : 'Ein flacher Strich heißt: gemessen, keine Veränderung.',
    ns.length < 3 ? `Gezählt: ${list(ns.map((n) => NETS[n].name))}.` : '',
  ].join(' ');

  const W = Math.max(280, box.clientWidth), hi = Math.max(0, ...data.map((d) => d.v ?? 0)), lo = Math.min(0, ...data.map((d) => d.v ?? 0));
  const up = hi ? nice(hi) : 0, down = lo ? nice(-lo) : 0, flat = !up && !down;
  const H = flat ? 70 : W < 600 ? 230 : 330, top = 26, foot = 28, left = flat ? 0 : Math.max(short(up).length, short(down).length + 1) * 8 + 10;
  const y = (v) => (flat ? H - foot : top + (H - top - foot) * (up - v) / (up + down)), step = (W - left) / data.length, bw = Math.max(5, Math.min(56, step - Math.max(3, step * .22)));
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'group', 'aria-label': `${label} pro ${{ hour: 'Stunde', day: 'Tag', week: 'Woche' }[range]}` });
  for (const g of new Set([up, up / 2, 0, -down])) if (g || !flat) { if (!Number.isInteger(g)) continue; svg.append(s('line', { x1: left, x2: W, y1: y(g), y2: y(g), stroke: g ? '#3A2E38' : '#7C6A74', 'stroke-width': g ? 1 : 2 }), s('text', { x: left - 10, y: y(g) + 4, 'text-anchor': 'end' }, short(g))); }
  const every = Math.ceil((range === 'day' ? 56 : 48) / step), last = data.length - 1;
  data.forEach((d, i) => {
    const x = left + i * step + (step - bw) / 2, g = s('g', { class: 'b', tabindex: 0, role: 'img', 'aria-label': `${d.name}: ${d.v === null ? 'keine Messung' : signed(d.v) + ' ' + label}` });
    if (d.v !== null) g.append(s('rect', { class: 'mark', x, width: bw, y: d.v > 0 ? y(d.v) : y(0) - (d.v ? 0 : 2), height: d.v ? Math.max(2, Math.abs(y(d.v) - y(0))) : 4, fill: d.v < 0 ? '#C9B8AC' : '#FF6214' }));
    if (d.v && (d === best || i === last)) g.append(s('text', { class: 'v', x: x + bw / 2, y: d.v > 0 ? y(d.v) - 8 : y(d.v) + 16, 'text-anchor': 'middle' }, signed(d.v)));
    if ((last - i) % every === 0) g.append(s('text', { x: x + bw / 2, y: H - 6, 'text-anchor': i === last && bw < 44 ? 'end' : 'middle', ...(i === last && bw < 44 ? { x: W } : {}) }, d.tick));
    g.append(s('rect', { class: 'hit', x: left + i * step, y: 0, width: step, height: H }));
    const show = () => {
      box.querySelector('.tip')?.remove();
      const tip = h('div', { class: 'tip' }, h('b', {}, d.name), d.v === null ? h('span', {}, 'keine Messung') : [...ns.map((n) => h('span', {}, NETS[n].name, h('i', { style: 'font-style:normal' }, d.by[n] === null ? 'nicht gemessen' : signed(d.by[n])))), ns.length > 1 && h('span', { style: 'font-weight:800' }, 'Zusammen', h('i', { style: 'font-style:normal' }, signed(d.v)))].filter(Boolean));
      box.append(tip);
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x + bw / 2 - tip.offsetWidth / 2)) + 'px';
      tip.style.top = Math.max(-tip.offsetHeight + 10, (d.v > 0 ? y(d.v) : y(0)) - tip.offsetHeight - 26) + 'px';
    };
    g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('click', show);
    g.addEventListener('blur', () => box.querySelector('.tip')?.remove());
    svg.append(g);
  });
  svg.addEventListener('pointerleave', () => box.querySelector('.tip')?.remove());
  box.replaceChildren(svg);
  const cell = (v) => (v === null ? 'keine Messung' : signed(v));
  $('chart-table').replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, label), ns.map((n) => h('th', {}, NETS[n].name)), h('th', {}, 'Zusammen'))), h('tbody', {}, [...data].reverse().map((d) => h('tr', {}, h('td', {}, d.name), ns.map((n) => h('td', {}, cell(d.by[n]))), h('td', {}, cell(d.v)))))));
}

/* ---------- posts ---------- */
function renderPosts() {
  const all = names.flatMap((n) => (latest.networks[n]?.latest || []).map((p, i) => ({ ...p, n, i }))).sort((a, b) => (a.date && b.date ? Date.parse(b.date) - Date.parse(a.date) : a.i - b.i)).slice(0, 8);
  swap($('reel'), all.map((p) => h('a', { class: 'post', href: /^https:\/\//.test(p.url) ? p.url : '#', target: '_blank', rel: 'noopener' },
    p.image ? h('img', { class: 'pic', src: p.image, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' }) : h('span', { class: 'pic' }),
    h('b', {}, p.title || 'Ohne Titel'),
    h('span', { class: 'meta' }, [NETS[p.n].name, p.views !== null && p.views !== undefined && short(p.views) + ' Aufrufe', p.likes !== null && p.likes !== undefined && short(p.likes) + ' Likes', p.date && dayMonth(Date.parse(p.date))].filter(Boolean).join(', ')))));
  if ($('players').querySelector('iframe')) return;
  const can = names.filter((n) => NETS[n].embed && latest.networks[n]?.handle && val(n, 'posts') > 0);
  const frames = h('div', { class: 'frames' });
  const kids = [
    !all.length && h('p', { class: 'empty' }, 'Noch keine Beiträge, die sich öffentlich auslesen lassen.'),
    can.length && h('div', {}, h('p', {}, 'Die Aufrufe einzelner TikTok-Videos stehen nur im Fenster von TikTok selbst. Es lädt direkt von dort, erst wenn du tippst.'),
      h('div', { class: 'open' }, can.map((n) => h('button', { type: 'button', onclick: (e) => { e.target.remove(); frames.append(h('iframe', { src: NETS[n].embed(latest.networks[n].handle), title: `${NETS[n].name}-Profil`, loading: 'lazy' })); } }, `${NETS[n].name}-Videos einblenden`)))),
    can.length && frames,
  ].filter(Boolean);
  $('players').replaceChildren(...kids);
}

function renderHow() {
  $('how').textContent = 'TikTok und YouTube werden von der öffentlichen Profilseite gelesen, Instagram nur über die offizielle Schnittstelle. Gemessen wird alle 15 Minuten, GitHub startet eine Messung aber oft später. Eine offene Seite holt neue Zahlen jede Minute von selbst.';
}

/* ---------- loading ---------- */
const json = async (f) => { const r = await fetch(`data/${f}.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
async function refresh() {
  try {
    const now = await json('latest'), fresh = now.checkedAt !== latest?.checkedAt;
    if (fresh) history = await json('history');
    latest = now; offline = false;
    if (fresh) { renderChart(); renderPosts(); }
  } catch (e) { offline = true; console.error(e); }
  if (!latest) { $('clock').textContent = 'Zahlen konnten nicht geladen werden. Nächster Versuch in einer Minute.'; $('clock').classList.add('old'); return; }
  renderHead(); names.forEach(renderNet);
}
for (const [id, set] of [['pick-range', (v) => (range = v)], ['pick-metric', (v) => (metric = +v)]]) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $(id).children) x.setAttribute('aria-pressed', x === b);
    set(b.dataset.v); if (latest) renderChart();
  });
}
let wide = 0;
new ResizeObserver(([e]) => { if (latest && Math.abs(e.contentRect.width - wide) > 1) { wide = e.contentRect.width; renderChart(); } }).observe($('chart'));
setInterval(() => { if (!document.hidden) refresh(); }, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
renderHow();
refresh();
