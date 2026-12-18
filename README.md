# 🔍 Telegram Explorer

Search and discover public Telegram channels and groups — like Instagram Explore, but for Telegram.

[![Tests](https://github.com/mohsen-niksirat/tgexplorer/actions/workflows/test.yml/badge.svg)](https://github.com/mohsen-niksirat/tgexplorer/actions/workflows/test.yml)
[![Crawl Channel Posts](https://github.com/mohsen-niksirat/tgexplorer/actions/workflows/crawl.yml/badge.svg)](https://github.com/mohsen-niksirat/tgexplorer/actions/workflows/crawl.yml)
[![Refresh Channel Avatars](https://github.com/mohsen-niksirat/tgexplorer/actions/workflows/avatars.yml/badge.svg)](https://github.com/mohsen-niksirat/tgexplorer/actions/workflows/avatars.yml)
[![PWA](https://img.shields.io/badge/PWA-installable-0088cc.svg)](manifest.json)
[![Telegram Bot](https://img.shields.io/badge/Bot-@telgexplorerbot-0088cc.svg)](https://t.me/telgexplorerbot)
[![Languages](https://img.shields.io/badge/languages-7-0088cc.svg)](#-supported-languages)
[![No cookies](https://img.shields.io/badge/cookies-none-48bb78.svg)](#-privacy)

## ☕ Support

[![Buy Me A Coffee](https://img.shields.io/badge/Buy_Me_A_Coffee-TON_Wallet-0088cc?style=for-the-badge&logo=buy-me-a-coffee&logoColor=white)](ton://transfer/UQDSQXPiZAMpSj46Or7NQtj6qwUZjFh-_Pfp01z_Q9JHB79r)

If you find Telegram Explorer useful and want to support its development, you can buy me a coffee via Telegram / TON Wallet:

- **TON / Telegram Wallet:** `UQDSQXPiZAMpSj46Or7NQtj6qwUZjFh-_Pfp01z_Q9JHB79r`

<p align="center">
  <img src="docs/grid.png" width="840" alt="Telegram Explorer — Desktop Explore Grid">
</p>

## 💡 Why Telegram Explorer?

Telegram's own search finds **messages**, not **channels** — you need to know
the name you are looking for. Telegram Explorer does the opposite: it keeps a
**verified database of public channels** (every one checked live against
`t.me`), lets you browse them like Instagram Explore, and shows you what each
one actually posts — so you can find a channel by *topic*, *language* or
*what it publishes*, not by name.

| | Telegram search | Telegram Explorer |
|---|---|---|
| Find a channel by name | ✅ | ✅ |
| Find a channel by **topic** (tech, news, crypto…) | ❌ | ✅ |
| Multi-select filters, shareable as a link | ❌ | ✅ |
| Search **inside** the posts | ❌ | ✅ |
| See the activity chart and content tags | ❌ | ✅ |
| Know the channel is still alive | ❌ | ✅ (re-verified daily) |
| Works without an account, without a proxy | partially | ✅ |

<table>
  <tr>
    <td align="center" width="38%">
      <img src="docs/mobile.png" width="240" alt="Mobile Explore View"><br>
      <sub><b>Mobile View</b></sub>
    </td>
    <td align="center" width="62%">
      <img src="docs/channel.png" width="380" alt="Channel Profile & Activity Chart"><br>
      <sub><b>Channel Profile &amp; Activity</b></sub>
    </td>
  </tr>
</table>

## ✨ Features

- 🔍 **Smart Search** — fuzzy matching (typo-tolerant) + Persian/English language filter
- 💬 **Search inside the posts** — find the channels that talked about a topic, not just the ones named after it
- 🎛️ **Advanced filters** — multi-select category, language and content type in Explore, plus a dedicated **Feed post-type filter** (`All` / `Photos` / `Videos` / `Text`), mirrored into the URL so a filtered view can be shared
- 🏠 **Explore (190 verified channels)** — browse public channels by category (every one checked live against `t.me`, with member counts refreshed automatically every 3 hours)
- 🤖 **Telegram Bot & Mini App ([@telgexplorerbot](https://t.me/telgexplorerbot))** — full companion bot with inline channel search (`@telgexplorerbot <query>` in any chat), per-channel **new-post notifications** (`/notify` or the **"Get new-post notifications in the bot"** button in any channel modal), channel submissions (`/suggest`) with auto-sync into `channels.js`, and seamless Mini App deep-link handoff
- 📊 **Channel profiles & side-by-side Compare** — posts per day, active days, a 7/30/90-day activity chart, content tags, and two-channel comparison
- 🇮🇷 **Persian & English** channels — BBC Persian, Radio Farda, Tabnak, Varzesh3, Digiato, Technolife + NYT, Guardian, Sky News, Quanta, Hugging Face, and 180+ more
- 📱 **Instagram-like grid & list views** with language badges on every card
- ❤️ **Favorites & Smart Folders** — save channels/posts locally, organize into custom or auto-rule folders, and export to JSON/Text/PDF
- 🌙 **Dark / Light** mode · 🌍 **7 Languages (248 UI strings)** · 📱 **Responsive + Desktop Mini App fullscreen toggle**
- 🛡️ **No tracking** — everything stays in your browser, see the privacy section in Settings
- 📄 **Works out of the box** — no worker required (local mode is the default, backed by split shell/data Service Worker caches with `stale-while-revalidate`)
- 🧪 **`verify_channels.js` & 24 Playwright E2E tests** — automated channel validation and end-to-end browser verification in CI

## 🤖 Telegram Bot & Mini App (`@telgexplorerbot`)

Telegram Explorer ships with a serverless companion bot in [`serverless/`](serverless/) (built on Telegram Serverless / `tgcloud`) paired with the Mini App:

- **Inline Mode (`@telgexplorerbot <query>`)** — search and share any channel card directly inside any Telegram chat. An empty query surfaces a daily-rotated featured list so smaller curated channels get equal visibility alongside huge ones.
- **New-Post Notifications (`/notify`)** — subscribe to any channel via the **"Get new-post notifications in the bot"** button inside the app's channel modal (`https://t.me/telgexplorerbot?start=notify_<username>`), or toggle notifications directly on a bot channel card. Every 3-hour crawl triggers the bot to deliver new-post alerts with per-subscription watermarks.
- **Suggest a Channel (`/suggest`)** — anyone can submit a public `@username` or `t.me/` link in the bot. The bot verifies it live against `t.me`, forwards it to the owner for one-tap approval, sends the submitter a ready-to-post promo kit on approval, and the next crawl workflow automatically syncs newly approved channels into `channels.js` and generates their `share/<username>.html` preview page.
- **Deep Links & Handoff** — `https://t.me/telgexplorerbot?start=channel_<username>` shows a rich channel card in the bot with an **Open in App** Mini App button (`?startapp=channel_<username>`) that opens the exact channel sheet inside the Mini App.

## 🚀 Deploy your own Worker (optional)

Live search, live trending and notifications use a Cloudflare Worker proxy. Everything else (Explore, Home feed, folders, favorites, folder sharing, the local channel search) works **without any worker**.

### One-click deploy
[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mohsen-niksirat/tgexplorer)

This repo ships a ready-made [`worker.js`](worker.js) + [`wrangler.toml`](wrangler.toml). After deploying, copy your `https://xxx.workers.dev` URL and paste it in the app: **⚙️ Settings → Worker Proxy URL → Save**.

### Manual deploy
1. Go to [Cloudflare](https://dash.cloudflare.com) → **Workers & Pages** → **Create Worker**.
2. Delete the default code and paste the whole [`worker.js`](worker.js).
3. *(Optional)* Add `TG_API_ID` / `TG_API_HASH` secrets from [my.telegram.org](https://my.telegram.org) — the worker works without them for public channels. **Never hardcode credentials in the code.**
4. Click **Save and Deploy**, copy your worker URL and paste it in the app settings.

### Worker endpoints
- `GET /api/ping` — health check
- `GET /api/version` — the Worker version, its build date and the endpoint list
- `GET /api/search?q=...&lang=...` — live Telegram search
- `GET /api/searchPosts?q=...&limit=40` — search the **text** of the curated channels' posts
- `GET /api/posts/<username>?page=N` — paginated channel posts
- `GET /api/trending?cat=...&page=1&lang=...` — trending channels
- `GET /api/notifications?channels=a,b&since=...` — new-post updates
- `GET /api/explore-feed?cat=...&page=1&limit=30` — merged image feed
- `GET /api/channel/<username>` · `/api/stats/<username>` · `/api/related/<username>` · `/api/avatar/<username>`

### Rate limits & cache

| What | Limit | Notes |
|---|---|---|
| Requests per IP | 60 / minute | `429` with `Too many requests` when exceeded |
| `/api/search` | cached 5 min | key: `search:<query>:<lang>` |
| `/api/trending` | cached 5 min | key: `trend:<category>:<page>` |
| `/api/posts/<user>` | cached 5 min | key: `posts:<user>:<page>` |
| `/api/searchPosts` | cached 5 min | key: `searchPosts:<query>` |
| `/api/ping`, `/api/version` | never cached | health and version checks |

The Worker runs on the free Cloudflare plan: **100 000 requests/day** and a
**10 ms CPU time per request**. Every response is sent with
`Cache-Control: public, max-age=300`, so the browser and the CDN cache it
too. If you hit a limit, the endpoints keep working from the cache.

**Worker version:** `3.3` — check what you are running with
`curl https://<your-worker>/api/version`.

## 📦 Changelog

See [CHANGELOG.md](CHANGELOG.md) for the full release history (v1.3.0 – v1.8.1).

## 🚀 Quick Start

### Option 1: Local mode (default — no setup)

Just open `index.html` (or deploy to GitHub Pages). The app starts with a **verified database of 190 real channels** and full fuzzy search + language filter — no worker, no API key.

### Option 2: With Cloudflare Worker (full power — live Telegram search)

#### Step 1: Deploy the Worker

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Click **Workers & Pages** → **Create Application** → **Create Worker**
3. Name it `telegram-explorer-api` (or anything)
4. Replace the default code with the contents of `worker.js`
5. Click **Save and Deploy**
6. Copy your worker URL (e.g., `https://telegram-explorer-api.your-subdomain.workers.dev`)

#### Step 2: Connect it in the app

Open the app → **⚙️ Settings** → paste your worker URL → **Save**. Or via console:

```javascript
localStorage.setItem('tgexp_worker', 'https://your-worker-url.workers.dev');
```

> Note: the storage key is `tgexp_worker` (older READMEs said `telgram_explorer_worker` — that was a typo).

## ☁️ Free services you can plug in (optional)

| Service | Free tier | What it adds |
|---|---|---|
| **Cloudflare Workers** | 100k req/day | The worker proxy (live search, posts, trending) — core optional backend |
| **Cloudflare KV** | 100k reads + 1k writes/day | Persistent cache for the worker (survives cold starts) — bind as `CACHE_KV`, see `wrangler.toml` |
| **GitHub Pages** | Unlimited static | Hosting for the app itself (already used) |
| **GitHub Actions** | 2000 min/month (public repos: free) | The 3-hour crawl + daily avatar refresh (already used) |
| **Cloudflare Web Analytics** | Free | Privacy-first page views (already wired in `index.html`) |
| **Web Push (service worker)** | Free | Browser notifications for new posts of favorites (client-side, no server needed) |
| **r.jina.ai** | Free | Client-side t.me fallback proxy for older posts without an archive |
| **PWA install** | Free | Installable app on Android/iOS — no store needed |

Other viable free options (not wired yet):
- **Supabase / Neon (Postgres free tier)** — a serverless DB if the JSON-file archive ever outgrows static hosting; the crawler could push there instead of committing.
- **R2 (Cloudflare, 10GB free)** — object storage for the `posts/` archive with the same on-demand pattern.
- **Telegram Bot API** — a bot (@BotFather) can send channel updates via `sendMessage`; pairs with GitHub Actions cron.

## 🌱 Roadmap — ideas for future versions

Ranked by value/effort (community PRs welcome!):

**Quick wins**
- 📥 **Download media** — save post images/videos with the original filename
- 🕒 **Viewed badges** — dim already-opened channels/posts (localStorage)
- 🔤 **Font-size setting** — small/medium/large for post texts
- 📌 **Pin favorites** — keep favorite channels at the top of lists
- 🔗 **Copy post as markdown** — text + image link formatted for sharing

**Medium**
- 💬 **Comments via discussion group** — link each channel post to its tg discussion thread
- 🌐 **Full live mode** — real-time t.me scraping in the worker with pagination on Explore/Home too
- 🤖 **Telegram bot companion** — ✅ shipped in `serverless/` via [@telgexplorerbot](https://t.me/telgexplorerbot) (inline search, `/suggest` moderation + auto-sync, and `/notify` new-post alerts)
- 🗂 **Shared folders → public pages** — publish a folder as a read-only page with OG image
- 📈 **Real stats** — ✅ shipped via `archive/<month>.json.gz` (monthly per-day post counts for 90-day charts)

**Bigger**
- 🔐 **Optional accounts** (Supabase free tier) — sync favorites/folders across devices
- 🔍 **Full-text search over archived posts** — build a client-side lunr/MiniSearch index from `posts/` at first visit
- 🧠 **Semantic "similar channels"** — embed channel descriptions and suggest lookalikes
- 📱 **Capacitor shell** — ✅ shipped in `mobile/` (see `mobile/README.md`) for store-ready Android/iOS builds
- 🌍 **More languages + RTL grid fixes** for ru/zh communities

## 🇮🇷 راهنمای فارسی

### 🚀 چطور از اپ استفاده کنم؟

**بدون نصب و بدون تنظیمات** — فقط سایت رو باز کن:

- 🌐 نسخهٔ آنلاین: `https://mohsen-niksirat.github.io/tgexplorer/`
- ✈️ داخل تلگرام: به بات `@telgexplorerbot` برو و دکمهٔ **Open App** رو بزن (هدر تلگرام حذف میشه و اپ تمام‌صفحه باز میشه)
- 📱 روی گوشی: از منوی مرورگر **«Add to Home Screen / افزودن به صفحه اصلی»** — اپ مثل یه اپ واقعی نصب میشه (PWA)

### 🧭 بخش‌های اپ

| تب | کاربرد |
|---|---|
| 🏠 **خانه** | فید ترکیبی پست‌های کانال‌های موردعلاقه‌ات (جدیدترین اول) + آمار + فیلتر کلیپ/عکس/متن |
| 🌐 **اکسپلور** | مرور ۱۹۰ کانال معتبر به‌سبک اینستاگرام — با فیلتر چندتایی دسته‌بندی، زبان و نوع محتوا |
| 🎞️ **فید** | آخرین پست‌های کانال‌ها در قالب گرید تصویری + فیلتر نوع پست (**همه / عکس / ویدیو / متن**) |
| 🔍 **جستجو** | جستجوی فارسی/انگلیسی در نام کانال‌ها یا **متن پست‌ها** — محلی (بدون نیاز به worker) یا زندهٔ کامل (با worker) |
| ❤️ **فاووریت‌ها** | کانال‌ها و پست‌های ذخیره‌شده + فولدرهای شخصی (با آیکون و قانون فیلتر خودکار) |

### ⚙️ قابلیت‌های کلیدی

- 🤖 **ربات تلگرام (`@telgexplorerbot`)** — جستجوی اینلاین کانال در هر چتی (`@telgexplorerbot <عبارت>`)، اشتراک در نوتیفیکیشن پست‌های جدید هر کانال (`/notify` یا دکمهٔ **«دریافت نوتیفیکیشن پستهای جدید در بات»** داخل مودال کانال)، و پیشنهاد کانال جدید (`/suggest`) با تأیید مدیر و افزودن خودکار به برنامه
- ❤️ ذخیرهٔ کانال و پست (دکمهٔ قلب روی کارت‌ها و داخل مودال پست)
- ⚖️ مقایسهٔ دو کانال کنار هم (نمودار فعالیت ۷/۳۰/۹۰ روزه، آمار پست روزانه و تگ‌های محتوا)
- 🗂 فولدرهای شخصی برای دسته‌بندی کانال‌ها/پست‌ها + اشتراک‌گذاری فولدر با لینک
- 🤖 «فولدر هوشمند» — با یک کلیک فولدرهای آماده (اخبار فارسی، تکنولوژی، ورزش) ساخته می‌شه
- 📥 خروجی/ورودی JSON، متن و PDF برای بکاپ از تنظیمات و فولدرها
- 🔔 اعلان پست‌های جدید هم از طریق ربات تلگرام (`@telgexplorerbot`) و هم پوش مرورگر
- 🌙 تم تاریک/روشن · 🌍 ۷ زبان (۲۴۸ رشتهٔ ترجمه‌شده) · 📱 کاملاً ریسپانسیو + حالت تمام‌صفحهٔ قابل تنظیم در دسکتاپ

### ☁️ (اختیاری) اتصال Worker برای جستجوی زنده

اپ بدون worker هم کامل کار می‌کنه. برای جستجوی زندهٔ کل تلگرام:
`⚙️ تنظیمات` → آدرس worker خودت رو وارد کن (راهنمای دیپلوی در بخش «Deploy your own Worker» بالا) → **ذخیره**.

## 🧪 Verifying the channel database

```bash
node verify_channels.js
```

Checks every channel in `channels.js` live against `t.me/s/<username>`:
- `OK` — real public channel (title matched)
- `USER` — username exists but is a user/bot, not a channel
- `FAIL` — no public channel with this username

To add channels:
1. **Via the Telegram Bot ([@telgexplorerbot](https://t.me/telgexplorerbot))** — send `/suggest` (or tap **Suggest a channel**), submit `@username` or `https://t.me/<username>`. Once approved by the owner in Telegram, the next crawl workflow automatically syncs it into `channels.js` via `scripts/sync-approved-channels.js` and generates its `share/<username>.html` preview page.
2. **By hand** — add an entry to `channels.js` (or run `node scripts/add-channel.js`), run `node scripts/generate-share-pages.js`, and verify with `node verify_channels.js`.

## 🤖 Automated crawl, sync & notifications (every 3 hours)

A GitHub Actions workflow (`.github/workflows/crawl.yml`) runs **every 3 hours**
(at `:17` — `00:17`, `03:17`, `06:17`, `09:17`, `12:17`, `15:17`, `18:17`, `21:17` UTC) in three decoupled stages:

1. **Sync bot-approved channels (`continue-on-error: true`)** — runs `node scripts/sync-approved-channels.js --tgcloud` to pull any new owner-approved suggestions from `@telgexplorerbot` into `channels.js`.
2. **Crawl posts & refresh member counts** — runs `node crawl_posts.js` to fetch the latest posts (`posts/<username>.json` + inline 6-post seed in `posts.js` + monthly counts in `archive/<month>.json.gz`), refreshes each channel's live `members` count in `channels.js` (preserving curated titles and descriptions), regenerates `share/<username>.html` if `channels.js` changed, and commits/pushes changes to `main`.
3. **Trigger bot notifications (`continue-on-error: true`)** — invokes `npx tgcloud run endpoints/checkNotifications` so `@telgexplorerbot` delivers new-post alerts to subscribed users.

The Service Worker (`sw.js`) keeps the app shell (`CACHE_NAME = 'tgexplorer-shell-v1'`) separate from crawled data (`DATA_CACHE = 'tgexplorer-data'`) and serves both with `stale-while-revalidate`, so repeat visits load instantly from cache without crawl runs invalidating the app shell.

Safety: if fewer than 10 channels are reachable (e.g. `t.me` blocking the runner), the crawler exits with an error and **keeps the existing `posts.js`** instead of wiping it. When no data changed, no commit is made. Run it locally anytime with `node crawl_posts.js`.

A second workflow (**Refresh Channel Avatars**, daily at `05:23` UTC) runs `node fetch_avatars.js` and updates `avatars.js` — the local channel-avatar map that gives the app real avatars even **without a worker**.

## 📁 Project Structure

```
tgexplorer/
├── index.html           # Main app (HTML + CSS + the app module)
├── js/                  # ES modules extracted from the inline script
│   ├── i18n.js          #   all 248 UI strings for the 7 languages (generated from i18n/*.json)
│   ├── state.js         #   the single mutable app state (localStorage)
│   ├── compare.js       #   lazy-loaded side-by-side channel comparison module
│   ├── export.js        #   lazy-loaded folder/saved-post export (JSON / Text / PDF)
│   └── worker-code.js   #   Worker source for the setup screen (generated from worker.js)
├── i18n/                # Source-of-truth translation JSON files (en, fa, ar, zh, ru, es, fr)
├── channels.js          # Verified channel database (190 channels)
├── posts.js             # Inline seed: latest 6 posts per channel (generated)
├── posts/               # Full 3-day archive, one JSON per channel (lazy-loaded)
├── archive/             # Monthly gzipped per-day post counts (<month>.json.gz + index.json)
├── share/               # Static Open Graph share pages (share/<username>.html, 190 pages)
├── avatars.js           # Channel avatar map (generated)
├── serverless/          # @telgexplorerbot Telegram Serverless (tgcloud) bot
│   └── tgcloud/         #   schema.js, handlers/, endpoints/, lib/
├── crawl_posts.js       # Post crawler & member-count refresher (Node)
├── fetch_avatars.js     # Avatar refresher (Node)
├── verify_channels.js   # Channel validation script (Node)
├── worker.js            # Cloudflare Worker proxy
├── sw.js                # Service Worker (split shell + data caches, stale-while-revalidate)
├── scripts/             # Build/sync tools + 7 CI static checks (archived one-offs in scripts/archive/)
├── manifest.json        # PWA manifest
├── icons/               # PWA icons
└── tests/e2e/           # 24 Playwright end-to-end browser tests
```

## 🛡️ Privacy

Telegram Explorer is a static page. There is no account, no database on a
server and no tracking:

| What | Where it lives | Who can see it |
|---|---|---|
| Favourites, folders, settings, filters | your browser's `localStorage` | only you |
| Search queries and opened channels | your own Worker (if you set one up) | you, and the Worker operator |
| Page views | Cloudflare Web Analytics (only if the site is hosted there) | the site operator, no cookies |

There are **no cookies, no user accounts, and no ad trackers**. Third-party network requests made by the static frontend are limited to: `telegram.org` (Telegram WebApp SDK), `cdn4.telesco.pe` & `wsrv.nl` (channel/post media & thumbnails), `r.jina.ai` (optional live-post fallback when no Worker is configured), and Cloudflare Web Analytics (`static.cloudflareinsights.com` on non-localhost hosts). The same information is in the Settings dialog.

## 🌐 Deploy to GitHub Pages

1. Push this folder to your GitHub repo
2. Go to **Settings** → **Pages**
3. Select **Deploy from a branch** → `main` → `/ (root)`
4. Your site will be live at `https://yourusername.github.io/repo-name/`

## 🌍 Supported Languages

| Language | Code | Direction |
|----------|------|-----------|
| English  | en   | LTR       |
| فارسی    | fa   | RTL       |
| العربية   | ar   | RTL       |
| 中文     | zh   | LTR       |
| Русский  | ru   | LTR       |
| Español  | es   | LTR       |
| Français | fr   | LTR       |

## ⚙️ How It Works

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│  index.html │────▶│ Cloudflare Worker │────▶│    t.me     │
│  (Frontend) │◀────│   (Proxy/CORS)   │◀────│  (Telegram) │
└─────────────┘     └──────────────────┘     └─────────────┘
```

- The **HTML file** is the frontend — pure vanilla JS, no frameworks
- **Without a worker**, the app uses the local verified database (`channels.js`) with fuzzy search
- **With a worker**, it adds live search, posts and notifications from `t.me`
- The **Cloudflare Worker** acts as a proxy to bypass CORS restrictions
- It scrapes `t.me` for channel data and posts
- All favorites are stored in **localStorage** (client-side)

## 🔧 API Endpoints (Worker)

| Endpoint | Description |
|----------|-------------|
| `GET /api/search?q=keyword` | Search public channels |
| `GET /api/channel/:username` | Get channel info |
| `GET /api/posts/:username` | Get recent posts |
| `GET /api/trending?cat=tech` | Get trending channels |
| `GET /api/categories` | List all categories |

## 📝 Notes

- Telegram doesn't have a public search API, so results come from web scraping `t.me`
- For best results, deploy the Cloudflare Worker
- The worker uses the **free tier** (100,000 requests/day)
- Consider adding your Telegram API credentials to the worker for better rate limits
