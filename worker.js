// ============================================================
// Telegram Explorer - Worker (Real Avatars)
// ============================================================
// Optional: set TG_API_ID / TG_API_HASH as Worker secrets instead
// of hardcoding them:
//   npx wrangler secret put TG_API_ID
//   npx wrangler secret put TG_API_HASH
// (or Cloudflare dashboard → Worker → Settings → Variables).
// The worker works without them for public channels.
// ============================================================

const BUILD_TIME='2026-10-21';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=300',
};

// Simple cache
const CACHE = new Map();
const CACHE_TTL = 10 * 60 * 1000;
function cacheGet(k) { const e = CACHE.get(k); if (e && Date.now() - e.ts < CACHE_TTL) return e.data; CACHE.delete(k); return null; }
function cacheSet(k, d) { if (CACHE.size > 500) CACHE.delete(CACHE.keys().next().value); CACHE.set(k, { data: d, ts: Date.now() }); }

// ============================================================
// MTProto Helper (simplified for Worker)
// Uses Telegram's CDN to get avatars via public web endpoints
// ============================================================

function generateAvatar(username) {
  const colors = ['#0088cc', '#e91e63', '#9c27b0', '#ff9800', '#4caf50', '#00bcd4', '#795548', '#607d8b', '#f44336', '#3f51b5'];
  const u = username || '?';
  const initial = u[0].toUpperCase();
  const color = colors[u.charCodeAt(0) % colors.length];
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" rx="20" fill="' + color + '"/><text x="50" y="66" font-size="44" font-family="Arial, sans-serif" font-weight="bold" fill="#ffffff" text-anchor="middle">' + initial + '</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

async function getChannelAvatar(username) {
  // Try to get avatar from t.me profile page
  const cacheKey = `avatar:${username}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  try {
    const html = await fetchHtml(`https://t.me/${username}`);
    if (html) {
      // 1. The definitive avatar element on t.me channel pages
      let m = html.match(/<img[^>]*class="tgme_page_photo_image"[^>]*src="([^"]+)"/i);
      // 2. og:image (same avatar for channel pages)
      if (!m) m = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
      // 3. CSS background-image with a photo URL
      if (!m) m = html.match(/background-image:\s*url\(['"]?(https?:\/\/[^'")]+)['"]?\)/i);
      if (m) {
        const url = m[1].replace(/&amp;/g, '&');
        // Exclude generic Telegram logo / svg placeholders
        if (!/telegram\.org\/img|t_logo|\.svg/i.test(url)) {
          cacheSet(cacheKey, url);
          return url;
        }
      }
    }
  } catch {}
  return generateAvatar(username);
}
// ============================================================
// SIMPLE RATE LIMITER (per IP, sliding window)
// ============================================================
const RATE_LIMIT = 60;        // requests
const RATE_WINDOW = 60 * 1000; // per minute
const rateMap = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const e = rateMap.get(ip);
  if (!e || now - e.ts > RATE_WINDOW) { rateMap.set(ip, { ts: now, n: 1 }); if (rateMap.size > 5000) { for (const [k, v] of rateMap) if (now - v.ts > RATE_WINDOW) rateMap.delete(k); } return false; }
  e.n++;
  return e.n > RATE_LIMIT;
}

// ============================================================
// OPTIONAL PERSISTENT CACHE (Cloudflare KV — free tier)
// Bind a KV namespace as CACHE_KV to survive cold starts / share
// cache across isolates (in-memory CACHE is per-isolate only):
//   wrangler.toml ->  kv_namespaces = [{ binding="CACHE_KV", id="..." }]
// If not bound, everything falls back to the in-memory cache.
// ============================================================
async function kvGet(env, key) {
  if (!env || !env.CACHE_KV) return null;
  try { return await env.CACHE_KV.get(key, { type: 'json' }); } catch { return null; }
}
async function kvPut(env, key, value, ttlSeconds) {
  if (!env || !env.CACHE_KV) return;
  try { await env.CACHE_KV.put(key, JSON.stringify(value), ttlSeconds ? { expirationTtl: ttlSeconds } : undefined); } catch {}
}
async function cacheGet2(env, key) {
  const mem = cacheGet(key); if (mem) return mem;
  const kv = await kvGet(env, 'c:' + key);
  if (kv) cacheSet(key, kv);
  return kv;
}
async function cacheSet2(env, key, value, ttlSeconds) {
  cacheSet(key, value);
  await kvPut(env, 'c:' + key, value, ttlSeconds || 600);
}

// ============================================================
// MAIN HANDLER
// ============================================================

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (rateLimited(ip)) {
      return j({ error: 'Too many requests' }, 429);
    }

    try {
      if (path === '/api/ping') return j({ ok: true, ts: Date.now(), version: '3.4', hasApi: !!(env && env.TG_API_HASH) });
      if (path === '/api/version') return j({ version: '3.4', name: 'tgexplorer-worker', endpoints: ['/api/ping', '/api/search', '/api/searchPosts', '/api/trending', '/api/explore-feed', '/api/channel', '/api/posts', '/api/related', '/api/stats', '/api/rss', '/api/categories', '/api/notifications', '/api/version'], builtAt: BUILD_TIME });

      if (path === '/api/search') return await handleSearch(url, env);
      if (path === '/api/searchPosts') return await handleSearchPosts(url, env);
      if (path.startsWith('/api/channel/')) return await handleChannel(path.split('/api/channel/')[1]);
      if (path.startsWith('/api/posts/')) return await handlePosts(path.split('/api/posts/')[1], url);
      if (path.startsWith('/api/stats/')) return await handleStats(path.split('/api/stats/')[1]);
      if (path.startsWith('/api/related/')) return await handleRelated(path.split('/api/related/')[1]);
      if (path.startsWith('/api/rss/')) return await handleRss(path.split('/api/rss/')[1]);
      if (path === '/api/trending') return await handleTrending(url, env);
      if (path === '/api/categories') return handleCategories();
      if (path === '/api/notifications') return await handleNotifications(url);

      // Explore feed (Instagram-like)
      if (path === '/api/explore-feed') return await handleExploreFeed(url);

      // Avatar proxy endpoint
      if (path.startsWith('/api/avatar/')) {
        const username = path.split('/api/avatar/')[1].replace(/[^a-zA-Z0-9_]/g, '');
        const avatar = await getChannelAvatar(username);
        if (avatar) return j({ username, avatar, hasAvatar: true });
        return j({ username, avatar: null, hasAvatar: false });
      }

      return j({ error: 'Not found' }, 404);
    } catch (err) {
      return j({ error: err.message }, 500);
    }
  }
};

// ============================================================
// SEARCH
// ============================================================
// Search the *text* of the posts of the curated channels —
// "which channels talked about this topic?".
async function handleSearchPosts(url, env) {
  const query = (url.searchParams.get('q') || '').trim();
  if (!query) return j({ error: 'Missing ?q=' }, 400);
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '40', 10) || 40, 100);

  const cacheKey = `searchPosts:${query}`;
  const cached = await cacheGet2(env, cacheKey);
  if (cached) return j(cached);

  const needle = query.toLowerCase();
  // 7 batches x 6 channels = 42 subrequests, plus the KV get/set — comfortably
  // inside the free-plan budget of 50 (the old 48 left no headroom).
  const channels = getTrendingChannels('all').slice(0, 42);
  const matches = [];
  let checked = 0;

  // A handful of channels at a time, so the Worker stays within its
  // subrequest budget.
  const BATCH = 6;
  for (let i = 0; i < channels.length && matches.length < limit; i += BATCH) {
    const batch = channels.slice(i, i + BATCH);
    const pages = await Promise.all(batch.map(async ch => {
      try {
        const html = await fetchHtml(`https://t.me/s/${encodeURIComponent(ch.username)}`);
        return { ch, html };
      } catch (e) {
        return { ch, html: '' };
      }
    }));
    for (const { ch, html } of pages) {
      checked++;
      if (!html) continue;
      const posts = parsePosts(html, ch.username);
      for (const p of posts) {
        if (!p.text) continue;
        const at = p.text.toLowerCase().indexOf(needle);
        if (at === -1) continue;
        matches.push({
          username: ch.username,
          title: ch.title || ch.username,
          date: p.date || '',
          views: p.views || 0,
          excerpt: p.text.slice(Math.max(0, at - 90), at + needle.length + 90),
        });
        if (matches.length >= limit) break;
      }
      if (matches.length >= limit) break;
    }
  }

  const result = { query, matches, checked, total: matches.length };
  await cacheSet2(env, cacheKey, result);
  return j(result);
}

async function handleSearch(url, env) {
  const query = url.searchParams.get('q');
  const lang = url.searchParams.get('lang') || 'en';
  if (!query) return j({ error: 'Missing ?q=' }, 400);

  const cacheKey = `search:${query}:${lang}`;
  const cached = await cacheGet2(env, cacheKey);
  if (cached) return j(cached);

  const tmeHtml = await fetchHtml(`https://t.me/s/${encodeURIComponent(query)}`);
  const tmeResults = parseSearchResults(tmeHtml, query);
  // Direct channel match: if t.me/s/{query} has posts, the exact name is a real channel
  if (tmeResults.length === 0 && parsePosts(tmeHtml, query).length > 0) {
    const direct = parseChannelPage(tmeHtml, query);
    direct.username = query.replace(/[^a-zA-Z0-9_]/g, '');
    direct.source = 'direct';
    tmeResults.push(direct);
  }
  const googleResults = await searchGoogle(query, lang);
  const merged = mergeResults(tmeResults, googleResults);

  // Curated fallback: when live sources return nothing (bot walls on search
  // engines from datacenter IPs), match the curated channel DB by keyword or
  // category so search never comes back empty.
  if (merged.length === 0) {
    const q = query.toLowerCase();
    const curated = getTrendingChannels('all').filter(c =>
      (c.username || '').toLowerCase().includes(q) ||
      (c.title || '').toLowerCase().includes(q)
    );
    const cats = {
      tech: ['tech', 'technology', 'techno', 'تکنولوژی'],
      news: ['news', 'خبر', 'اخبار', 'newspaper'],
      crypto: ['crypto', 'bitcoin', 'کریپتو', 'ارز', 'coin'],
      sports: ['sport', 'ورزش', 'football', 'فوتبال', 'varzesh'],
      music: ['music', 'موزیک', 'موسیقی', 'radio'],
      travel: ['travel', 'سفر'],
      science: ['science', 'علم', 'space', 'فضا'],
      gaming: ['game', 'بازی', 'nintendo'],
      food: ['food', 'غذا', 'baking'],
      education: ['learn', 'english', 'آموزش', 'انگلیسی', 'grammar'],
      entertainment: ['movie', 'film', 'سینما', 'فیلم', 'series'],
      art: ['art', 'هنر', 'photo', 'عکس', 'design', 'طراحی'],
      meme: ['meme', 'طنز', 'joke']
    };
    for (const [cat, keys] of Object.entries(cats)) {
      if (keys.some(k => q.includes(k) || k.includes(q))) {
        curated.push(...getTrendingChannels(cat));
      }
    }
    const seen = new Set();
    for (const c of curated) {
      const k = (c.username || '').toLowerCase();
      if (k && !seen.has(k)) { seen.add(k); c.source = 'curated'; merged.push(c); }
    }
  }

  // Fetch avatars for top results
  const withAvatars = await Promise.all(merged.slice(0, 15).map(async (ch) => {
    const avatar = await getChannelAvatar(ch.username);
    return { ...ch, avatar: avatar || '', tags: ch.tags || inferTags(ch.title, ch.description, ch.username) };
  }));

  const result = { query, lang, results: withAvatars, total: merged.length };
  await cacheSet2(env, cacheKey, result);
  return j(result);
}

// ============================================================
// CHANNEL INFO
// ============================================================
async function handleChannel(username) {
  const u = username.replace(/[^a-zA-Z0-9_]/g, '');
  const cacheKey = `channel:${u}`;
  const cached = cacheGet(cacheKey);
  if (cached) return j(cached);

  const html = await fetchHtml(`https://t.me/${u}`);
  if (!html) return j({ error: 'Not found' }, 404);

  const info = parseChannelPage(html, u);
  
  // Try to get avatar
  const avatar = await getChannelAvatar(u);
  if (avatar) info.avatar = avatar;
  
  info.tags = inferTags(info.title, info.description, u);
  info.lastUpdated = new Date().toISOString();

  cacheSet(cacheKey, info);
  return j(info);
}

// ============================================================
// POSTS
// ============================================================
async function handlePosts(username, url) {
  const u = username.replace(/[^a-zA-Z0-9_]/g, '');
  const before = (url.searchParams.get('before') || '').replace(/[^0-9]/g, '');
  const page = parseInt(url.searchParams.get('page') || '1', 10) || 1;
  // `?before=` and `?page=` address different slices of the archive —
  // keep them in separate cache slots or they shadow each other.
  const cacheKey = before ? `posts:${u}:b${before}` : `posts:${u}:p${page}`;
  const cached = cacheGet(cacheKey);
  if (cached) return j(cached);

  // t.me paginates with ?before=<message id>; ?page=N is ignored by the site,
  // so every "page" used to return the same latest posts.
  const target = `https://t.me/s/${u}${before ? '?before=' + before : ''}`;
  const html = await fetchHtml(target);
  if (!html) return j({ error: 'Not found' }, 404);

  const posts = parsePosts(html, u);
  const result = { channel: u, page, before: before || null, posts, total: posts.length };
  cacheSet(cacheKey, result);
  return j(result);
}

// ============================================================
// STATS
// ============================================================
async function handleStats(username) {
  const u = username.replace(/[^a-zA-Z0-9_]/g, '');
  const cacheKey = `stats:${u}`;
  const cached = cacheGet(cacheKey);
  if (cached) return j(cached);

  const ch = await fetchHtml(`https://t.me/${u}`);
  if (!ch) return j({ error: 'Not found' }, 404);
  const info = parseChannelPage(ch, u);

  const ph = await fetchHtml(`https://t.me/s/${u}`);
  const posts = ph ? parsePosts(ph, u) : [];

  // The fetched page is the latest ~20 posts, not a fixed 7-day window.
  // Measure the real span between the oldest and newest dated post.
  let postsPerDay = 0;
  const ts = posts.map(p => (p.date ? Date.parse(p.date) : NaN)).filter(t => !isNaN(t));
  if (ts.length >= 2) {
    const spanDays = Math.max(1, (Math.max(...ts) - Math.min(...ts)) / 864e5);
    postsPerDay = Math.round(ts.length / spanDays * 10) / 10;
  } else {
    postsPerDay = Math.round(posts.length / 7 * 10) / 10;
  }
  const withImages = posts.filter(p => p.image).length;
  const mediaRatio = posts.length > 0 ? Math.round(withImages / posts.length * 100) : 0;

  // Build the 7-day chart from real post timestamps (parsePosts now
  // extracts each post's <time datetime>; unknown dates are skipped)
  const perDay = {};
  for (const p of posts) {
    if (!p.date) continue;
    const d = new Date(p.date);
    if (isNaN(d)) continue;
    const key = d.toISOString().split('T')[0];
    perDay[key] = (perDay[key] || 0) + 1;
  }
  const now = Date.now();
  const days = [];
  for (let k = 6; k >= 0; k--) {
    const key = new Date(now - k * 864e5).toISOString().split('T')[0];
    // t.me exposes no per-post view counts, so do not invent one: null tells
    // the client (and any other consumer) that the number is unavailable.
    days.push({ date: key, posts: perDay[key] || 0, views: null });
  }

  const avatar = await getChannelAvatar(u);
  const result = {
    username: u, title: info.title, members: info.members,
    postsPerDay, mediaRatio, totalPostsAnalyzed: posts.length,
    description: info.description, image: info.image || avatar || '',
    avatar: avatar || '', tags: inferTags(info.title, info.description, u),
    chartData: days, fetchedAt: new Date().toISOString()
  };
  cacheSet(cacheKey, result);
  return j(result);
}

// ============================================================
// RSS FEED
// ============================================================
function escXml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

async function handleRss(username) {
  const u = String(username || '').replace(/\.xml$/i, '').replace(/[^a-zA-Z0-9_]/g, '');
  if (!u) return j({ error: 'Invalid username' }, 400);
  const html = await fetchHtml(`https://t.me/s/${u}`);
  if (!html) return j({ error: 'Not found' }, 404);
  const info = parseChannelPage(html, u);
  const posts = parsePosts(html, u).slice(-20).reverse();
  const items = posts.map(p => {
    const link = `https://t.me/${u}/${p.id}`;
    const raw = String(p.text || '').replace(/\s+/g, ' ').trim();
    const title = raw ? (raw.length > 80 ? raw.slice(0, 80) + '…' : raw) : `${info.title || '@' + u} #${p.id}`;
    const pubDate = p.date && !isNaN(Date.parse(p.date)) ? new Date(p.date).toUTCString() : new Date().toUTCString();
    return `    <item><title>${escXml(title)}</title><link>${escXml(link)}</link><guid isPermaLink="true">${escXml(link)}</guid><pubDate>${escXml(pubDate)}</pubDate><description>${escXml(p.text || '')}</description></item>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${escXml(info.title || '@' + u)}</title><link>https://t.me/${escXml(u)}</link><description>${escXml(info.description || info.title || u)}</description>\n${items}\n</channel></rss>`;
  return new Response(xml, {
    status: 200,
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300', ...CORS }
  });
}

// ============================================================
// RELATED
// ============================================================
async function handleRelated(username) {
  const u = username.replace(/[^a-zA-Z0-9_]/g, '');
  const cacheKey = `related:${u}`;
  const cached = cacheGet(cacheKey);
  if (cached) return j(cached);

  const html = await fetchHtml(`https://t.me/${u}`);
  if (!html) return j({ error: 'Not found' }, 404);
  const info = parseChannelPage(html, u);
  const tags = inferTags(info.title, info.description, u);

  const related = [];
  const seen = new Set([u.toLowerCase()]);

  for (const tag of tags.slice(0, 3)) {
    let results = await searchGoogle(`site:t.me ${tag} channel`, 'en');
    if (!results.length) results = (getTrendingChannels(tag) || []).map(c => ({ ...c, source: 'curated' }));
    for (const r of results) {
      if (!seen.has(r.username.toLowerCase()) && seen.size < 12) {
        seen.add(r.username.toLowerCase());
        const avatar = await getChannelAvatar(r.username);
        related.push({ ...r, avatar: avatar || '', matchTag: tag });
      }
    }
  }

  const result = { channel: u, tags, related, total: related.length };
  cacheSet(cacheKey, result);
  return j(result);
}

// ============================================================
// TRENDING
// ============================================================
async function handleTrending(url, env) {
  const cat = url.searchParams.get('cat') || 'all';
  const lang = url.searchParams.get('lang') || 'en';
  const page = parseInt(url.searchParams.get('page') || '1');

  const cacheKey = `trending:${cat}:${page}:${lang}`;
  const cached = await cacheGet2(env, cacheKey);
  if (cached) return j(cached);

  let channels = [];
  const dirHtml = await fetchHtml(`https://t.me/s/${cat === 'all' ? 'telegram' : cat}`);
  if (dirHtml) channels.push(...parseSearchResults(dirHtml, cat));
  if (cat !== 'all') {
    const googleResults = await searchGoogle(`site:t.me ${cat} channel popular`, lang);
    channels.push(...googleResults);
  }

  const curated = getTrendingChannels(cat);
  const all = mergeResults(channels, curated);

  // Fetch avatars for first page
  const perPage = 20;
  const start = (page - 1) * perPage;
  const pageItems = all.slice(start, start + perPage);

  const withAvatars = await Promise.all(pageItems.map(async (ch) => {
    const avatar = await getChannelAvatar(ch.username);
    return { ...ch, avatar: avatar || '', tags: ch.tags || inferTags(ch.title, ch.description, ch.username) };
  }));

  const result = {
    category: cat, page, lang,
    channels: withAvatars,
    total: all.length,
    hasMore: all.length > start + perPage
  };
  await cacheSet2(env, cacheKey, result, 900);
  return j(result);
}

// ============================================================
// EXPLORE FEED (Instagram-like)
// ============================================================
async function handleExploreFeed(url) {
  const cat = url.searchParams.get('cat') || 'all';
  const page = parseInt(url.searchParams.get('page') || '1');
  const limit = parseInt(url.searchParams.get('limit') || '30');

  const cacheKey = `explore:${cat}:${page}:${limit}`;
  const cached = cacheGet(cacheKey);
  if (cached) return j(cached);

  // Get channels for this category
  const channels = getTrendingChannels(cat);
  const allPosts = [];

  // Fetch posts from multiple channels in parallel
  const channelBatch = channels.slice(0, 8); // max 8 channels per request
  const fetches = channelBatch.map(async (ch) => {
    try {
      const html = await fetchHtml(`https://t.me/s/${ch.username}`);
      if (!html) return [];
      const posts = parsePosts(html, ch.username);
      // Filter: only posts with images or videos
      return posts
        .filter(p => p.image || p.hasVideo)
        .map(p => ({
          ...p,
          channel: ch.username,
          channelTitle: ch.title || ch.username,
          channelMembers: ch.members || '0',
          type: p.hasVideo ? 'video' : 'image',
        }));
    } catch { return []; }
  });

  const results = await Promise.all(fetches);
  for (const r of results) allPosts.push(...r);

  // Shuffle for variety — but deterministically per category, so page 2
  // continues where page 1 stopped instead of reshuffling (a fresh random
  // order per request would duplicate and drop posts across pages).
  let seed = 2166136261;
  for (let i = 0; i < cat.length; i++) seed = Math.imul(seed ^ cat.charCodeAt(i), 16777619) >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = allPosts.length - 1; i > 0; i--) {
    const j2 = Math.floor(rand() * (i + 1));
    [allPosts[i], allPosts[j2]] = [allPosts[j2], allPosts[i]];
  }

  const start = (page - 1) * limit;
  const feed = allPosts.slice(start, start + limit);

  const result = {
    category: cat,
    page,
    posts: feed,
    total: allPosts.length,
    hasMore: allPosts.length > start + limit,
  };
  cacheSet(cacheKey, result);
  return j(result);
}

// ============================================================
// CATEGORIES / NOTIFICATIONS
// ============================================================
function handleCategories() {
  return j({ categories: [
    { id: 'tech', icon: '💻' }, { id: 'news', icon: '📰' },
    { id: 'crypto', icon: '🪙' }, { id: 'entertainment', icon: '🎬' },
    { id: 'science', icon: '🔬' }, { id: 'gaming', icon: '🎮' },
    { id: 'music', icon: '🎵' }, { id: 'art', icon: '🎨' },
    { id: 'sports', icon: '⚽' }, { id: 'education', icon: '📚' },
    { id: 'meme', icon: '😂' }, { id: 'food', icon: '🍕' },
    { id: 'travel', icon: '✈️' }, { id: 'photography', icon: '📷' },
  ]});
}

async function handleNotifications(url) {
  const cp = url.searchParams.get('channels');
  if (!cp) return j({ error: 'Missing ?channels=' }, 400);
  const chs = cp.split(',').slice(0, 10).map(c => c.trim().replace(/[^a-zA-Z0-9_]/g, ''));
  const since = parseInt(url.searchParams.get('since') || '0');
  const up = [];
  for (const u of chs) {
    try {
      const h = await fetchHtml(`https://t.me/s/${u}`);
      if (!h) continue;
      const p = parsePosts(h, u);
      // Real new-post detection: only posts whose <time datetime> is
      // newer than the client's last check timestamp
      const np = since > 0 ? p.filter(x => {
        const t = x.date ? Date.parse(x.date) : 0;
        return t > since;
      }) : [];
      // parsePosts returns oldest-first; the last entry is the newest.
      if (np.length) up.push({ username: u, newCount: np.length, latestPost: np[np.length - 1] });
    } catch {}
  }
  return j({ checked: chs.length, since, updates: up, checkedAt: Date.now() });
}

// ============================================================
// SMART TAGS
// ============================================================
function inferTags(t, d, u) {
  const txt = `${t || ''} ${d || ''} ${u || ''}`.toLowerCase();
  const tags = new Set();
  const m = {
    tech: ['tech', 'technology', 'startup', 'software', 'programming', 'code', 'developer', 'dev', 'api'],
    news: ['news', 'breaking', 'خبر', 'update', 'report', 'press', 'media'],
    crypto: ['crypto', 'bitcoin', 'btc', 'ethereum', 'eth', 'blockchain', 'defi', 'nft', 'token', 'coin', 'web3'],
    entertainment: ['entertainment', 'movie', 'film', 'series', 'netflix', 'tv', 'show'],
    science: ['science', 'research', 'physics', 'chemistry', 'biology', 'space', 'nasa', 'astronomy'],
    gaming: ['gaming', 'game', 'esports', 'steam', 'playstation', 'xbox', 'nintendo'],
    music: ['music', 'song', 'playlist', 'album', 'artist', 'band', 'concert', 'spotify'],
    art: ['art', 'design', 'creative', 'illustration', 'graphic', 'ui', 'ux', 'figma'],
    sports: ['sport', 'football', 'soccer', 'nba', 'basketball', 'tennis', 'cricket', 'f1'],
    education: ['education', 'learn', 'course', 'tutorial', 'study', 'university', 'school', 'english'],
    meme: ['meme', 'funny', 'lol', 'humor', 'joke', 'dank', 'comedy'],
    food: ['food', 'recipe', 'cooking', 'restaurant', 'chef', 'meal'],
    travel: ['travel', 'trip', 'tourism', 'hotel', 'flight', 'backpack', 'adventure'],
    photography: ['photography', 'photo', 'camera', 'portrait', 'landscape', 'photographer'],
  };
  for (const [tk, kws] of Object.entries(m)) {
    if (kws.some(kw => txt.includes(kw))) tags.add(tk);
  }
  if (/[\u0600-\u06FF]/.test(txt)) tags.add('persian');
  return [...tags];
}

// ============================================================
// HTML PARSERS
// ============================================================
function parseSearchResults(html, query) {
  const channels = [];
  const regex = /class="tgme_channel_card[\s\S]*?href="https?:\/\/t\.me\/([^"]+)"[\s\S]*?tgme_channel_card_title[^>]*>([\s\S]*?)<\/div>[\s\S]*?tgme_channel_card_counter[^>]*>([\s\S]*?)<\/div>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    channels.push({
      username: m[1].trim(), title: decodeEntities(m[2].trim()),
      members: extractNumber(m[3]), link: `https://t.me/${m[1].trim()}`
    });
  }
  if (!channels.length) {
    const lr = /href="https?:\/\/t\.me\/([a-zA-Z0-9_]{5,})"[^>]*>([\s\S]*?)<\/a>/gi;
    const seen = new Set();
    while ((m = lr.exec(html)) !== null) {
      const u = m[1].trim();
      if (!seen.has(u) && !['s', 'share', 'addstickers'].includes(u)) {
        seen.add(u);
        channels.push({ username: u, title: decodeEntities(m[2].trim()) || u, members: 0, link: `https://t.me/${u}` });
      }
    }
  }
  return channels;
}

function parseChannelPage(html, username) {
  const title = extractMeta(html, 'og:title') || extractMeta(html, 'title') || username;
  const desc = extractMeta(html, 'og:description') || '';
  const image = extractMeta(html, 'og:image') || '';
  // t.me formats large counts both as "1.6M" and as "2 517 026 subscribers".
  const mm = html.match(/([\d][\d\s.,]*[KkMm]?)\s*(?:members|subscribers?|member|عضو)/i);
  return {
    username, title: decodeEntities(title), description: decodeEntities(desc),
    image, members: mm ? mm[1].replace(/\s+/g, ' ').trim() : '0', link: `https://t.me/${username}`
  };
}

function parseViewsCount(raw) {
  if (!raw) return 0;
  const s = String(raw).trim().replace(/,/g, '');
  const m = s.match(/^([\d.]+)\s*([KkMm])?$/);
  if (!m) return parseInt(s.replace(/\D+/g, ''), 10) || 0;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return 0;
  const unit = (m[2] || '').toUpperCase();
  if (unit === 'M') return Math.round(n * 1e6);
  if (unit === 'K') return Math.round(n * 1e3);
  return Math.round(n);
}

function parsePosts(html, username) {
  const posts = [];
  const blockRe = /class="tgme_widget_message_wrap[^"]*"[\s\S]*?(?=class="tgme_widget_message_wrap|$)/gi;
  let mb;
  while ((mb = blockRe.exec(html)) !== null) {
    const block = mb[0];
    const idm = block.match(/class="tgme_widget_message[^"]*"[^>]*data-post="([^"]+)"/);
    if (!idm) continue;
    // data-post is "channel/123"; the rest of the app compares numeric ids
    // (Number(p.id)), so keep only the message number here.
    const id = idm[1].split('/').pop();
    const tm = block.match(/class="tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/);
    const text = tm ? tm[1].replace(/<[^>]+>/g, '').trim() : '';
    const dm = block.match(/<time[^>]+datetime="([^"]+)"/);
    const vwm = block.match(/class="tgme_widget_message_views"[^>]*>([^<]+)<\/span>/i);
    const views = vwm ? parseViewsCount(vwm[1]) : 0;
    const im = block.match(/background-image:\s*url\(['"]?(https?:\/\/[^'") \s]+)['"]?\)/);
    const vm = block.match(/<video[^>]*src="([^"]+)"/);
    const post = { id, link: `https://t.me/${username}/${id}`, date: dm ? dm[1] : '', views };
    if (text) post.text = decodeEntities(text.substring(0, 300));
    if (vm) { post.video = vm[1]; post.hasVideo = true; }
    if (im) post.image = im[1];
    if (text || im || vm) posts.push(post);
  }
  return posts;
}


// GOOGLE SEARCH
// ============================================================
async function searchGoogle(query, lang) {
  const sources = [
    { name: 'ddg', url: `https://html.duckduckgo.com/html/?q=${encodeURIComponent('t.me ' + query)}` },
    { name: 'ddg2', url: `https://html.duckduckgo.com/html/?q=${encodeURIComponent('telegram channel ' + query)}` },
    { name: 'bing', url: `https://www.bing.com/search?q=${encodeURIComponent('t.me ' + query)}&setlang=${lang || 'en'}` },
  ];
  for (const s of sources) {
    try {
      const resp = await fetch(s.url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9,fa;q=0.8' },
        signal: AbortSignal.timeout(8000)
      });
      const html = await resp.text();
      const results = [], seen = new Set();
      // DDG redirect links: uddg=https%3A%2F%2Ft.me%2Fusername
      const ur = /uddg=(https?%3A%2F%2Ft\.me%2F[a-zA-Z0-9_]+)/g;
      let m;
      while ((m = ur.exec(html)) !== null) {
        try {
          const u = decodeURIComponent(m[1]).split('/')[3] || '';
          if (u && !seen.has(u) && !['s', 'share', 'addstickers', 'joinchat', 'boost'].includes(u)) {
            seen.add(u);
            results.push({ username: u, title: u, link: `https://t.me/${u}`, source: s.name });
          }
        } catch {}
      }
      if (!results.length) {
        const re = /https?:\/\/t\.me\/([a-zA-Z0-9_]+)/g;
        while ((m = re.exec(html)) !== null) {
          const u = m[1];
          if (!seen.has(u) && !['s', 'share', 'addstickers', 'joinchat', 'boost'].includes(u)) {
            seen.add(u);
            results.push({ username: u, title: u, link: `https://t.me/${u}`, source: s.name });
          }
        }
      }
      if (results.length) return results;
    } catch {}
  }
  return [];
}


// CURATED CHANNELS
// ============================================================
function getTrendingChannels(cat){const a={tech:[{username:'digiato',title:'دیجیاتو',members:'500K'},{username:'technolife',title:'تکنولایف',members:'350K'},{username:'github',title:'GitHub Community',members:'1M'},{username:'javascript',title:'JavaScript',members:'600K'},{username:'google',title:'Google',members:'1.2M'},{username:'microsoft',title:'Microsoft',members:'900K'},{username:'technews',title:'Tech News',members:'300K'},{username:'spacex',title:'SpaceX',members:'1.2M'}],news:[{username:'bbcpersian',title:'BBC Persian',members:'1.6M'},{username:'radiofarda',title:'رادیو فردا',members:'1.1M'},{username:'khamenei_ir',title:'دفتر حفظ و نشر آثار رهبری',members:'1.6M'},{username:'tabnak',title:'تابناک',members:'900K'},{username:'khabaronline',title:'خبر آنلاین',members:'800K'},{username:'manototv',title:'تلویزیون منوتو',members:'800K'},{username:'nytimes',title:'The New York Times',members:'1.4M'},{username:'guardian',title:'The Guardian',members:'1M'},{username:'skynews',title:'Sky News',members:'1M'},{username:'france24',title:'FRANCE 24',members:'900K'},{username:'aljazeera',title:'AL JAZEERA',members:'1.2M'},{username:'reddit',title:'Reddit',members:'1.5M'}],crypto:[{username:'arzdigital',title:'ارزدیجیتال',members:'400K'},{username:'crypto',title:'Crypto',members:'500K'},{username:'bitcoin',title:'Bitcoin',members:'700K'},{username:'cointelegraph',title:'Cointelegraph',members:'600K'},{username:'altcoin',title:'Altcoins Channel',members:'400K'},{username:'blockchain',title:'Blockchain.com',members:'450K'}],entertainment:[{username:'filimo',title:'کانال رسمی فیلیمو',members:'600K'},{username:'telewebion',title:'تلوبیون',members:'400K'},{username:'netflix',title:'Netflix',members:'2M'},{username:'series',title:'Movies & Series',members:'900K'},{username:'primevideo',title:'Prime Video',members:'800K'}],science:[{username:'science',title:'Science',members:'700K'},{username:'nature',title:'Nature',members:'400K'},{username:'astronomy',title:'Astronomy',members:'300K'},{username:'physics',title:'Physics',members:'250K'},{username:'biology',title:'Biology',members:'250K'},{username:'chemistry',title:'Chemistry',members:'200K'}],gaming:[{username:'nintendo',title:'Nintendo',members:'800K'},{username:'fortnite',title:'Fortnite',members:'500K'}],music:[{username:'radiojavan',title:'Radio Javan',members:'800K'},{username:'spotify',title:'Spotify',members:'1.5M'},{username:'billboard',title:'Billboard',members:'700K'}],art:[{username:'dribbble',title:'Dribbble',members:'400K'},{username:'design',title:'Design',members:'500K'},{username:'digitalart',title:'NFT DigitalArt',members:'350K'},{username:'unsplash',title:'Unsplash',members:'400K'},{username:'photography',title:'Photography',members:'700K'}],sports:[{username:'varzesh3',title:'ورزش سه',members:'1.2M'},{username:'football360',title:'فوتبال ۳۶۰',members:'600K'},{username:'chelseafc',title:'Chelsea FC',members:'600K'},{username:'skysports',title:'Sky Sports',members:'1.2M'},{username:'ufc',title:'UFC',members:'800K'}],education:[{username:'duolingo',title:'Duolingo',members:'700K'},{username:'bbclearningenglish',title:'BBC Learning English',members:'600K'},{username:'englishgrammar',title:'Advanced Grammar',members:'300K'},{username:'vocabulary',title:'Vocabulary',members:'400K'}],meme:[{username:'memes',title:'Memes',members:'1M'}],food:[{username:'baking',title:'Baking',members:'300K'},{username:'foodporn',title:'FoodPorn',members:'500K'}],travel:[{username:'natgeotravel',title:'Nat Geo Travel',members:'800K'},{username:'travel',title:'Travel',members:'500K'}],podcast:[{username:'ted',title:'TED',members:'3M'},{username:'npr',title:'NPR',members:'1M'},{username:'podcast',title:'Podcast',members:'200K'},{username:'audible',title:'Audible',members:'300K'}],cinema:[{username:'imdb',title:'IMDb',members:'1M'},{username:'netflix',title:'Netflix',members:'2M'},{username:'marvel',title:'Marvel',members:'2M'},{username:'warnerbros',title:'Warner Bros.',members:'1M'}],};return cat==='all'?Object.values(a).flat():(a[cat]||[])}


// ============================================================
// UTILITY
// ============================================================
async function fetchHtml(url) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9,fa;q=0.8' },
      redirect: 'follow',
      // Without a deadline a hung upstream keeps the whole request open.
      signal: AbortSignal.timeout(10000)
    });
    return r.ok ? await r.text() : '';
  } catch { return ''; }
}

function extractMeta(html, name) {
  let r = new RegExp(`<meta[^>]+(?:property|name)="${name}"[^>]+content="([^"]*)"`, 'i');
  let m = html.match(r);
  if (m) return m[1];
  r = new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${name}"`, 'i');
  m = html.match(r);
  return m ? m[1] : '';
}

function extractNumber(t) { const m = t.match(/([\d,.]+[KkMm]?)/); return m ? m[1] : '0'; }
// Decode the named entities last: `&amp;` must be expanded after the others
// or "&amp;lt;" would be decoded twice and become "<".
function decodeEntities(s) {
  return String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&(rlm|lrm);/gi, '')
    .replace(/&zwnj;/gi, '\u200c')
    .replace(/&zwj;/gi, '\u200d')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&(ldquo|bdquo);/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&(lsquo|sbquo);/gi, '‘')
    .replace(/&(rsquo|apos);/gi, '’')
    .replace(/&(bull|middot);/gi, '·')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ''; } })
    .replace(/&#0?39;/g, "'")
    .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ''; } })
    .replace(/&amp;/gi, '&')
    .replace(/[\u200e\u200f]+/g, '')
    .replace(/\n/g, ' ')
    .trim();
}
function mergeResults(...arrays) { const seen = new Set(), merged = []; for (const arr of arrays) for (const i of arr) { const k = (i.username || '').toLowerCase(); if (k && !seen.has(k)) { seen.add(k); merged.push(i); } } return merged; }
function j(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }); }
