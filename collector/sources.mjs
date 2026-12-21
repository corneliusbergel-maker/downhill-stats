// One reader per network. Each returns { values:{followers,views,likes,posts}, latest:[...], source, approx }
// or throws a Problem. A number the network does not state is null, never 0.
import { instagramToken } from './token.mjs';

const UA = 'downhill-stats/1.0 (automated reader of its own public profiles)';

export class Problem extends Error {
  constructor(status, reason) { super(reason); this.status = status; this.reason = reason; }
}
const failed = (reason) => new Problem('failed', reason);
const notFound = () => new Problem('not_found', 'profile_missing');

async function get(url) {
  let res;
  try {
    res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en' }, signal: AbortSignal.timeout(25000) });
  } catch (e) { throw failed('network_' + (e.cause?.code || e.name)); }
  return { status: res.status, text: await res.text() };
}
async function api(url) {
  const { status, text } = await get(url);
  let body; try { body = JSON.parse(text); } catch { throw failed('api_no_json_' + status); }
  if (body.error) throw failed('api_error_' + (body.error.code ?? status));
  return body;
}
const num = (x) => (x === undefined || x === null || x === '' || Number.isNaN(Number(x)) ? null : Number(x));
const sumOrNull = (list) => (list.some((x) => x !== null) ? list.reduce((a, x) => a + (x ?? 0), 0) : null);

/* ---------- TikTok: public profile page ---------- */
export async function tiktok({ handle }) {
  const { status, text } = await get(`https://www.tiktok.com/@${encodeURIComponent(handle)}`);
  if (status === 404) throw notFound();
  if (status !== 200) throw failed('http_' + status);
  const m = text.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw failed('page_without_numbers');
  const d = JSON.parse(m[1]).__DEFAULT_SCOPE__?.['webapp.user-detail'];
  if (!d) throw failed('page_without_numbers');
  if (d.statusCode) throw [10202, 10221, 10222, 10223].includes(d.statusCode) ? notFound() : failed('tiktok_' + d.statusCode);
  const s = { ...d.userInfo?.stats, ...d.userInfo?.statsV2 };
  if (num(s.followerCount) === null) throw failed('page_without_numbers');
  return {
    source: 'public_profile', approx: false, latest: [],
    values: { followers: num(s.followerCount), views: null, likes: num(s.heartCount ?? s.heart), posts: num(s.videoCount) },
  };
}

/* ---------- YouTube: Data API with key, otherwise the public channel page ---------- */
export const youtube = (cfg) => (process.env.YOUTUBE_API_KEY ? youtubeApi(cfg) : youtubePage(cfg));

async function youtubeApi({ handle }) {
  const key = process.env.YOUTUBE_API_KEY;
  const base = 'https://www.googleapis.com/youtube/v3/';
  const ch = (await api(`${base}channels?part=statistics,contentDetails&forHandle=${encodeURIComponent('@' + handle)}&key=${key}`)).items?.[0];
  if (!ch) throw notFound();
  const s = ch.statistics;
  const videos = [];
  if (num(s.videoCount) > 0) {
    let page = '';
    do {
      const list = await api(`${base}playlistItems?part=contentDetails&maxResults=50&playlistId=${ch.contentDetails.relatedPlaylists.uploads}&pageToken=${page}&key=${key}`);
      const ids = list.items.map((i) => i.contentDetails.videoId).join(',');
      if (ids) videos.push(...(await api(`${base}videos?part=statistics,snippet&id=${ids}&key=${key}`)).items);
      page = list.nextPageToken || '';
    } while (page && videos.length < 300);
  }
  return {
    source: 'youtube_api', approx: num(s.subscriberCount) >= 1000,
    values: {
      followers: s.hiddenSubscriberCount ? null : num(s.subscriberCount),
      views: num(s.viewCount), likes: sumOrNull(videos.map((v) => num(v.statistics.likeCount))), posts: num(s.videoCount),
    },
    latest: videos.slice(0, 6).map((v) => ({
      title: v.snippet.title, url: `https://www.youtube.com/watch?v=${v.id}`, image: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
      date: v.snippet.publishedAt, views: num(v.statistics.viewCount), likes: num(v.statistics.likeCount),
    })),
  };
}

function* walk(o, key) {
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) { if (k === key) yield v; yield* walk(v, key); }
}
const first = (o, key) => walk(o, key).next().value;

// "1,234 views" -> 1234, "46.9M subscribers" -> 46900000, "No views" -> 0, missing -> null
export function readCount(text) {
  if (typeof text !== 'string') return null;
  if (/^no /i.test(text)) return 0;
  const m = text.replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
  return m ? Math.round(Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]?.toUpperCase()] || 1)) : null;
}
async function youtubeTab(handle, tab) {
  const { status, text } = await get(`https://www.youtube.com/@${encodeURIComponent(handle)}/${tab}?hl=en&gl=US`);
  if (status === 404) throw notFound();
  if (status !== 200) throw failed('http_' + status);
  const m = text.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) throw failed('page_without_numbers');
  return JSON.parse(m[1]);
}
async function youtubePage({ handle }) {
  const about = first(await youtubeTab(handle, 'about'), 'aboutChannelViewModel');
  if (!about) throw failed('page_without_numbers');
  const plain = (t) => (typeof t === 'string' ? t : t?.content ?? t?.simpleText);
  const subs = plain(about.subscriberCountText);
  const values = { followers: readCount(subs), views: readCount(plain(about.viewCountText)), likes: null, posts: readCount(plain(about.videoCountText)) };
  let latest = [];
  if (values.posts > 0) {
    const clips = [...walk(await youtubeTab(handle, 'shorts').catch(() => null), 'shortsLockupViewModel')].map((s) => {
      const id = s.entityId?.replace('shorts-shelf-item-', '');
      return { title: s.overlayMetadata?.primaryText?.content, url: `https://www.youtube.com/shorts/${id}`, image: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, views: readCount(s.accessibilityText?.match(/,\s*([^,]*(?:,\d{3})*) views/)?.[1]) };
    });
    const films = [...walk(await youtubeTab(handle, 'videos').catch(() => null), 'lockupViewModel')].map((v) => {
      const parts = [...walk(v, 'metadataParts')].flat();
      const label = parts.map((p) => p.accessibilityLabel || p.text?.content || '').find((t) => /view/i.test(t));
      const words = label?.replace(/ thousand/i, 'K').replace(/ million/i, 'M').replace(/ billion/i, 'B');
      return { title: first(v, 'title')?.content, url: `https://www.youtube.com/watch?v=${v.contentId}`, image: `https://i.ytimg.com/vi/${v.contentId}/mqdefault.jpg`, views: readCount(words) };
    });
    latest = [...films.slice(0, 6), ...clips.slice(0, 6)].slice(0, 6);
  }
  return { source: 'public_profile', approx: /[KMB]/.test(subs || ''), values, latest };
}

/* ---------- Instagram: official API only (robots.txt forbids reading the pages) ---------- */
export async function instagram() {
  const token = await instagramToken(api);
  if (!token) throw new Problem('not_connected', 'token_missing');
  const base = 'https://graph.instagram.com/v24.0/';
  const me = await api(`${base}me?fields=username,followers_count,media_count&access_token=${token}`);
  const media = [];
  let next = `${base}me/media?fields=caption,media_type,permalink,thumbnail_url,media_url,timestamp,like_count&limit=50&access_token=${token}`;
  while (next && media.length < 300) { const page = await api(next); media.push(...page.data); next = page.paging?.next; }
  // Views need one extra permission; without it they stay null.
  for (const m of media.slice(0, 50)) {
    const id = m.id; m.views = null;
    const r = await api(`${base}${id}/insights?metric=views&access_token=${token}`).catch(() => null);
    m.views = num(r?.data?.[0]?.values?.[0]?.value);
  }
  return {
    source: 'instagram_api', approx: false,
    values: { followers: num(me.followers_count), views: sumOrNull(media.map((m) => m.views ?? null)), likes: sumOrNull(media.map((m) => num(m.like_count))), posts: num(me.media_count) },
    latest: media.slice(0, 6).map((m) => ({ title: (m.caption || '').split('\n')[0], url: m.permalink, image: m.thumbnail_url || (m.media_type === 'IMAGE' ? m.media_url : null), date: m.timestamp, views: m.views, likes: num(m.like_count) })),
  };
}
