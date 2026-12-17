// ============================================================
// search.js — local channel search, normalization, fuzzy & semantic scoring
// ============================================================

export function normalizeText(x) {
  return String(x || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[\u200c\u200b]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function editDist(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp = Array.from({ length: m + 1 }, (_, i) => i);
  for (let j = 1; j <= n; j++) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= m; i++) {
      const tmp = dp[i];
      dp[i] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
      prev = tmp;
    }
  }
  return dp[m];
}

export function fuzzyScore(q, t) {
  const nq = normalizeText(q);
  const nt = normalizeText(t);
  if (!nq || !nt || nq.length < 3) return 0;
  if (nt === nq) return 100;
  const words = nt.split(/[^a-z0-9\u0600-\u06FF_]+/).filter(w => w.length >= 3);
  const qTokens = nq.split(/\s+/).filter(w => w.length >= 3);
  if (!qTokens.length) return 0;
  let best = 0;
  for (const qt of qTokens) {
    if (qt.length < 4) continue;
    const maxD = qt.length >= 6 ? 2 : 1;
    for (const w of words) {
      if (Math.abs(w.length - qt.length) > maxD) continue;
      const d = editDist(qt, w);
      if (d <= maxD && (d <= 1 || qt[0] === w[0])) {
        best = Math.max(best, d === 1 ? 70 : 45);
      }
    }
  }
  return best;
}

export const SEMANTIC_CLUSTERS = [
  ['programming', 'coding', 'developer', 'software', 'code', 'dev', 'python', 'javascript', 'golang', 'linux', 'github', 'api', 'frontend', 'backend', 'webdev', 'برنامه نویسی', 'برنامه‌نویسی', 'کدنویسی', 'توسعه نرم افزار', 'توسعه‌دهنده', 'پایتون', 'جاوااسکریپت', 'لینوکس', 'گیت هاب', 'سورس کد', 'فرانت', 'بک اند', 'مهندسی نرم افزار'],
  ['ai', 'artificial intelligence', 'chatgpt', 'gpt', 'llm', 'openai', 'claude', 'gemini', 'prompt', 'machine learning', 'deep learning', 'neural', 'huggingface', 'bot', 'هوش مصنوعی', 'چت جی پی تی', 'مدل زبانی', 'یادگیری ماشین', 'پرامپت', 'ربات هوشمند', 'دیپ لرنینگ'],
  ['crypto', 'cryptocurrency', 'bitcoin', 'btc', 'ethereum', 'eth', 'blockchain', 'defi', 'web3', 'trading', 'altcoin', 'toncoin', 'airdrop', 'binance', 'forex', 'ارز دیجیتال', 'رمزارز', 'بیت کوین', 'اتریوم', 'بلاکچین', 'ترید', 'تحلیل تکنیکال', 'ایردراپ', 'تتر', 'بازار مالی', 'بورس', 'فارکس'],
  ['news', 'breaking', 'politics', 'world', 'newspaper', 'journalism', 'report', 'media', 'economy', 'اخبار', 'خبر فوری', 'سیاسی', 'اقتصادی', 'روزنامه', 'تحلیل خبری', 'حوادث', 'بین الملل'],
  ['tech', 'technology', 'gadget', 'mobile', 'smartphone', 'apple', 'iphone', 'xiaomi', 'android', 'windows', 'microsoft', 'google', 'فناوری', 'تکنولوژی', 'گجت', 'موبایل', 'گوشی', 'آیفون', 'شیائومی', 'اندروید', 'سخت افزار', 'لپ تاپ'],
  ['movie', 'movies', 'film', 'cinema', 'series', 'netflix', 'trailer', 'hollywood', 'actor', 'entertainment', 'فیلم', 'سریال', 'سینما', 'انیمیشن', 'نتفلیکس', 'تریلر', 'هالیوود', 'دانلود فیلم'],
  ['sports', 'football', 'soccer', 'premier league', 'champions', 'ufc', 'formula1', 'motogp', 'athlete', 'fitness', 'ورزش', 'فوتبال', 'لیگ برتر', 'اروپا', 'المپیک', 'فرمول یک', 'کشتی', 'بدنسازی'],
  ['science', 'physics', 'biology', 'chemistry', 'astronomy', 'space', 'nasa', 'nature', 'research', 'math', 'علم', 'علمی', 'نجوم', 'فضا', 'فیزیک', 'زیست', 'شیمی', 'طبیعت', 'کیهان', 'پژوهش', 'ریاضی'],
  ['education', 'learn', 'learning', 'course', 'tutorial', 'english', 'vocabulary', 'grammar', 'ielts', 'toefl', 'duolingo', 'university', 'study', 'book', 'آموزش', 'یادگیری', 'زبان انگلیسی', 'لغت', 'گرامر', 'آیلتس', 'تافل', 'دانشگاه', 'کتاب', 'درس', 'فلش کارت', 'لایتنر'],
  ['design', 'art', 'graphic', 'ui', 'ux', 'figma', 'dribbble', 'photography', 'photo', 'wallpaper', 'illustration', 'طراحی', 'گرافیک', 'هنر', 'رابط کاربری', 'عکاسی', 'عکس', 'تصویرسازی', 'والپیپر'],
  ['music', 'song', 'audio', 'spotify', 'podcast', 'radio', 'playlist', 'singer', 'موسیقی', 'موزیک', 'آهنگ', 'پادکست', 'رادیو', 'پلی لیست', 'ترانه'],
  ['gaming', 'game', 'esports', 'steam', 'playstation', 'xbox', 'nintendo', 'dota', 'csgo', 'fortnite', 'overwatch', 'gta', 'بازی', 'گیم', 'گیمینگ', 'پلی استیشن', 'استیم', 'ای اسپورت']
];

export function semanticScore(nq, hay) {
  if (!nq || nq.length < 2) return 0;
  const qWords = nq.split(/\s+/).filter(w => w.length >= 2);
  let total = 0;
  for (const cluster of SEMANTIC_CLUSTERS) {
    const qMatched = cluster.some(term => (term.length >= 4 ? nq.includes(term) : qWords.includes(term)) || (qWords.length && qWords.some(w => w.length >= 3 && term.includes(w))));
    if (!qMatched) continue;
    let hits = 0;
    for (const term of cluster) {
      if (hay.includes(term)) hits++;
    }
    if (hits > 0) total += Math.min(75, 35 + hits * 10);
  }
  return total;
}

const BILINGUAL_SYNONYMS = {
  'پایتون': ['python'],
  'برنامه نویسی': ['programming', 'coding', 'developer', 'dev', 'software'],
  'کدنویسی': ['coding', 'programming', 'developer'],
  'هوش مصنوعی': ['ai', 'artificial intelligence', 'llm', 'gpt'],
  'ارز دیجیتال': ['crypto', 'cryptocurrency', 'bitcoin', 'blockchain'],
  'فوتبال': ['football', 'soccer'],
  'اخبار': ['news', 'breaking'],
  'فیلم': ['movie', 'movies', 'film', 'cinema'],
  'علمی': ['science', 'physics', 'astronomy'],
  'بازی': ['gaming', 'game'],
  'زبان انگلیسی': ['english', 'learningenglish', 'grammar', 'vocabulary', 'duolingo'],
};

const SPECIFIC_TOPIC_EVIDENCE = {
  'پایتون': ['پایتون', 'python'],
  'python': ['پایتون', 'python'],
  'جاوااسکریپت': ['جاوااسکریپت', 'javascript'],
  'javascript': ['جاوااسکریپت', 'javascript'],
  'لینوکس': ['لینوکس', 'linux'],
  'linux': ['لینوکس', 'linux'],
  'گولنگ': ['گولنگ', 'golang'],
  'golang': ['گولنگ', 'golang'],
  'فیگما': ['فیگما', 'figma'],
  'figma': ['فیگما', 'figma'],
  'داکر': ['داکر', 'docker'],
  'docker': ['داکر', 'docker'],
};

export function searchLocal(q) {
  q = (q || '').trim();
  if (!q) return [];
  const f = typeof window.filterState === 'function' ? window.filterState() : { langs: [] };
  let base = typeof window.getAllChannels === 'function' ? window.getAllChannels() : [];
  if (f.langs && f.langs.length) base = base.filter(ch => f.langs.includes(ch.lang || 'en'));
  const nq = normalizeText(q).replace(/^@/, '');
  if (!nq) return [];
  const requiredEvidence = [];
  for (const [k, ev] of Object.entries(SPECIFIC_TOPIC_EVIDENCE)) {
    if (nq.includes(k)) requiredEvidence.push(ev);
  }
  if (requiredEvidence.length) {
    base = base.filter(ch => {
      const hay = normalizeText([ch.username, ch.title, (ch.tags || []).join(' '), ch.description].join(' '));
      return requiredEvidence.every(evList => evList.some(tok => hay.includes(tok)));
    });
    if (!base.length) return [];
  }
  const skipGenericBarnameh = nq.includes('برنامه نویس');
  const qTokens = nq.split(/\s+/).filter(w => w.length >= 2 && !(skipGenericBarnameh && w === 'برنامه'));
  const expandedSyns = [];
  for (const [k, vals] of Object.entries(BILINGUAL_SYNONYMS)) {
    if (nq.includes(k)) expandedSyns.push(...vals);
  }
  const scored = base.map(ch => {
    const uNorm = normalizeText(ch.username);
    const tNorm = normalizeText(ch.title);
    const dNorm = normalizeText(ch.description);
    const tagList = (ch.tags || []).map(normalizeText).filter(Boolean);
    const tagStr = tagList.join(' ');
    let score = 0;
    if (uNorm === nq) score += 5000;
    else if (tNorm === nq) score += 3000;
    else if (uNorm.startsWith(nq) && nq.length >= 2) score += 850;
    else if (tNorm.startsWith(nq) && nq.length >= 2) score += 800;

    if (tNorm.includes(nq) && nq.length >= 2) score += 300;
    if (tagList.some(tg => tg === nq)) score += 260;
    if (dNorm.includes(nq) && nq.length >= 3) score += 160;

    let tokenHits = 0;
    const tWords = new Set(tNorm.split(/[^a-z0-9\u0600-\u06FF_]+/).filter(Boolean));
    const dWords = new Set(dNorm.split(/[^a-z0-9\u0600-\u06FF_]+/).filter(Boolean));
    for (const tok of qTokens) {
      let matched = false;
      if (tWords.has(tok)) { score += 120; matched = true; }
      else if (tok.length >= 3 && tNorm.includes(tok)) { score += 60; matched = true; }
      if (tagList.includes(tok)) { score += 90; matched = true; }
      if (uNorm === tok || (tok.length >= 3 && uNorm.includes(tok))) { score += 80; matched = true; }
      if (dWords.has(tok)) { score += 50; matched = true; }
      else if (tok.length >= 3 && dNorm.includes(tok)) { score += 25; matched = true; }
      if (matched) tokenHits++;
    }
    if (qTokens.length > 1 && tokenHits === qTokens.length) score += 140;

    for (const syn of expandedSyns) {
      if (uNorm.includes(syn) || tNorm.includes(syn)) score += 130;
      else if (tagList.includes(syn) || dNorm.includes(syn)) score += 70;
    }

    const hay = [tNorm, uNorm, tagStr, dNorm].filter(Boolean).join(' ');
    if (score === 0) {
      const fz = fuzzyScore(nq, tNorm + ' ' + uNorm + ' ' + tagStr);
      if (fz > 0) score += fz;
    }
    const sem = semanticScore(nq, hay);
    if (sem > 0) score += Math.min(80, sem);

    return { ch, score };
  }).filter(x => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.map(x => x.ch);
}
