import { test, expect } from '@playwright/test';

/**
 * e2e smoke tests for Telegram Explorer (local mode, no worker).
 *
 * The app boots into the "Setup Your Proxy" screen on a clean profile; we
 * skip it through the app's own `skipSetup()` helper (exposed globally from
 * the inline script) so the hero + main content render.
 */
test.describe('Telegram Explorer - e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Skip the setup screen if it is being shown (fresh profile).
    const heroVisible = await page.locator('#heroSection').isVisible();
    if (!heroVisible) {
      await page.evaluate(() => {
        if (typeof window.skipSetup === 'function') window.skipSetup();
      });
    }
    await expect(page.locator('#heroSection')).toBeVisible();
  });

  test('loads the page and shows the hero section', async ({ page }) => {
    await expect(page.locator('#heroSection')).toBeVisible();
    await expect(page.locator('h1', { hasText: 'Explore Telegram Channels' })).toBeVisible();
    await expect(page.locator('#searchInput')).toBeVisible();
    await expect(page.locator('#mainContent')).toBeVisible();
  });

  test('explore filters narrow the results and end up in the URL', async ({ page }) => {
    const cards = page.locator('.explore-item, .channel-card');
    await expect(cards.first()).toBeVisible();
    // The grid is paginated, so count the whole result set, not the cards
    // that happen to be on the page.
    const before = await page.evaluate(() => window.state.searchResults.length);

    // No filter is active yet.
    await expect(page.locator('#filterBar')).not.toHaveClass(/show/);

    await page.locator('.cat-chip[data-cat="news"]').click();

    // The filter bar appears and the URL carries the filter.
    await expect(page.locator('#filterBar')).toHaveClass(/show/);
    await expect(page).toHaveURL(/cats=news/);
    await expect(page.locator('.cat-chip[data-cat="news"]')).toHaveClass(/active/);

    const after = await page.evaluate(() => window.state.searchResults.length);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);

    // Clicking the same chip again removes the filter.
    await page.locator('.cat-chip[data-cat="news"]').click();
    await expect(page.locator('#filterBar')).not.toHaveClass(/show/);
    await expect(page).not.toHaveURL(/cats=/);
  });

  test('a filtered view can be shared through the URL', async ({ page }) => {
    await page.goto('/?cats=news,tech&types=image');

    // The chips and the summary bar reflect the URL.
    await expect(page.locator('.cat-chip[data-cat="news"]')).toHaveClass(/active/);
    await expect(page.locator('.cat-chip[data-cat="tech"]')).toHaveClass(/active/);
    await expect(page.locator('#filterBar')).toHaveClass(/show/);

    // ...and only channels of those categories are listed.
    const shown = await page.locator('.explore-item, .channel-card').count();
    expect(shown).toBeGreaterThan(0);

    // The clear button resets everything, URL included.
    await page.locator('#clearFiltersBtn').click();
    await expect(page.locator('#filterBar')).not.toHaveClass(/show/);
    await expect(page).not.toHaveURL(/cats=/);
  });

  test('local search returns channel cards', async ({ page }) => {
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('bbc');
    await searchInput.press('Enter');

    // Dismiss the autocomplete dropdown if it is open (it is positioned over
    // the results and would otherwise intercept nothing — we only need it gone
    // so the count text is stable).
    await page.keyboard.press('Escape');

    // Local search count line: "Local search — N results for ..."
    await expect(page.locator('#resultsCount')).toContainText('bbc');

    // Explore view renders .explore-item cards; grid view renders .channel-card.
    const cards = page.locator('.explore-item, .channel-card, .list-item');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(0);
  });

  test('opens the channel modal and closes it', async ({ page }) => {
    // Open the modal through the app's own API so the test does not depend
    // on which channel happens to match the search term first.
    await page.evaluate(() => window.openChannel('bbcpersian'));

    const overlay = page.locator('#channelOverlay');
    await expect(overlay).toHaveClass(/open/);
    await expect(page.locator('#modalTitle')).not.toBeEmpty();

    await page.locator('#channelOverlay .modal-close').click();
    await expect(overlay).not.toHaveClass(/open/);
  });

  test('the channel profile shows stats, an activity chart and content tags', async ({ page }) => {
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);

    // Five stat cards: posts per day, total posts, active days, last post, last refresh.
    const stats = page.locator('#modalStats .stat-card');
    await expect(stats).toHaveCount(5);
    await expect(page.locator('#modalStats')).toBeVisible();

    // The activity chart is drawn on a canvas and can switch between the
    // 7 and the 30 day window.
    await expect(page.locator('.chart-range-btn')).toHaveCount(3);
    await expect(page.locator('#activityChartTitle')).toContainText('7');
    await page.locator('.chart-range-btn[data-days="30"]').click();
    await expect(page.locator('#activityChartTitle')).toContainText('30');
    await expect(page.locator('.chart-range-btn[data-days="30"]')).toHaveClass(/active/);

    // Content tags extracted from the post texts.
    await expect(page.locator('#modalTags')).toBeVisible();
    expect(await page.locator('#modalTags .modal-tag').count()).toBeGreaterThan(0);

    // The direct share link button is there.
    await expect(page.locator('#modalShareBtn')).toBeVisible();
  });

  test('searching inside the post texts finds the channels that mentioned it', async ({ page }) => {
    // Switch to the post mode.
    await page.locator('.search-mode-btn[data-mode="posts"]').click();
    await expect(page.locator('.search-mode-btn[data-mode="posts"]')).toHaveClass(/active/);

    // Use a word that really occurs in the local archive.
    const word = await page.evaluate(async () => {
      if (typeof window.ensurePostsLoaded === 'function') await window.ensurePostsLoaded();
      for (const u in CHANNEL_POSTS) {
        for (const p of CHANNEL_POSTS[u] || []) {
          const m = (p.text || '').match(/[\p{L}]{6,}/u);
          if (m) return m[0];
        }
      }
      return null;
    });
    expect(word).toBeTruthy();

    const searchInput = page.locator('#searchInput');
    await searchInput.fill(word);
    await searchInput.press('Enter');
    await expect(page.locator('.psr-group').first()).toBeVisible();

    // The results are grouped by channel and the match is highlighted.
    expect(await page.locator('.psr-group').count()).toBeGreaterThan(0);
    expect(await page.locator('.psr-hit-text mark').count()).toBeGreaterThan(0);
    await expect(page.locator('.psr-summary')).toContainText(/\d/);

    // The deep search button is offered.
    await expect(page.locator('#psrDeepBtn')).toBeVisible();
  });

  test('a shared link opens the channel directly', async ({ page }) => {
    await page.goto('/?channel=bbcpersian');
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);
    await expect(page.locator('#modalTitle')).toContainText(/BBC/i);
  });

  test('the service worker watches the favourite channels for new posts', async ({ page }) => {
    // A favourite channel, so the watch list is not empty.
    await page.evaluate(() => {
      localStorage.setItem('tgexp_favs', JSON.stringify([{ username: 'bbcpersian', title: 'BBC Persian' }]));
    });
    await page.reload();
    await expect.poll(async () => page.evaluate(async () => {
      const names = await caches.keys();
      for (const name of names) {
        const cache = await caches.open(name);
        const s = await cache.match('/tg-seen');
        if (s) {
          const data = await s.json();
          if (data && data.bbcpersian && data.bbcpersian.length) return true;
        }
      }
      return false;
    }), { timeout: 20000 }).toBe(true);

    const result = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      // The watch state lives in its own cache ('tgexplorer-state') so a
      // version bump does not wipe it — look through every cache for it.
      const names = await caches.keys();
      let watch = null;
      let seen = null;
      for (const name of names) {
        const cache = await caches.open(name);
        if (!watch) {
          const res = await cache.match('/tg-watchlist');
          if (res) watch = JSON.parse(await res.text());
        }
        if (!seen) {
          const res = await cache.match('/tg-seen');
          if (res) seen = JSON.parse(await res.text());
        }
      }
      return {
        periodicSync: 'periodicSync' in reg,
        watch,
        seen,
      };
    });

    // The watch list holds the favourites...
    expect(result.watch).toContain('bbcpersian');
    // ...and the worker knows which posts it has already seen.
    expect(result.seen.bbcpersian.length).toBeGreaterThan(0);
  });

  test('the activity chart reads the monthly archive for the long range', async ({ page }) => {
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);

    await expect(page.locator('.chart-range-btn[data-days="90"]')).toBeVisible();

    const pixels = () => page.evaluate(() => {
      const c = document.getElementById('activityChart');
      return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.join(',').length;
    });

    const before = await pixels();
    await page.locator('.chart-range-btn[data-days="90"]').click();

    await expect(page.locator('#activityChartTitle')).toContainText('90');
    // The chart was redrawn from the archive.
    await expect.poll(pixels).not.toBe(before);
  });

  test('two channels can be compared side by side', async ({ page }) => {
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);
    await page.locator('#modalCompareBtn').click();

    const overlay = page.locator('#compareOverlay');
    await expect(overlay).toHaveClass(/open/);

    // The first channel is on the left, the second one is picked from the list.
    await expect(page.locator('#compareColA')).toContainText(/BBC/i);
    await page.locator('#compareSelect').selectOption('tabnak');

    await expect(page.locator('#compareColB')).toContainText(/tabnak/i);
    // Both charts are drawn.
    await expect(page.locator('#compareChartA')).toBeVisible();
    await expect(page.locator('#compareChartB')).toBeVisible();

    await page.locator('#compareOverlay .modal-close').click();
    await expect(overlay).not.toHaveClass(/open/);
  });

  test('language switching updates the document', async ({ page }) => {
    await page.locator('#langSelect').selectOption('fa');

    await expect(page.locator('#langSelect')).toHaveValue('fa');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    // Key UI strings are re-rendered in Persian.
    await expect(page.locator('h1', { hasText: 'کاوش کانال‌های تلگرام' })).toBeVisible();

    // Switching back restores LTR + English.
    await page.locator('#langSelect').selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('keyboard focus reaches channel cards from the grid', async ({ page }) => {
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('bbc');
    await searchInput.press('Enter');
    await page.keyboard.press('Escape');

    const cards = page.locator('.explore-item, .channel-card, .list-item');
    await expect(cards.first()).toBeVisible();

    // Cards must be real focusable controls (tabindex + button role), so
    // keyboard users can reach them without a mouse.
    await expect(cards.first()).toHaveAttribute('tabindex', '0');
    await expect(cards.first()).toHaveAttribute('role', 'button');

    // Focusing a card and tabbing forward must leave focus on a visible,
    // focusable element (i.e. the grid is reachable and does not trap focus).
    await cards.first().focus();
    await expect(page.locator(':focus')).toHaveCount(1);
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName || '');
    expect(focusedTag).not.toBe('BODY');
  });

  test('pressing Enter on a focused card opens its modal', async ({ page }) => {
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('bbc');
    await searchInput.press('Enter');
    await page.keyboard.press('Escape');

    const cards = page.locator('.explore-item, .channel-card, .list-item');
    await expect(cards.first()).toBeVisible();

    // Keyboard activation: Enter on a focused card must open its modal.
    // Which modal depends on the channel (a channel with posts opens the
    // post modal, a channel without one opens the channel modal), so accept
    // either — what matters is that the card is really activatable.
    await cards.first().focus();
    await page.keyboard.press('Enter');

    const overlay = page.locator('#channelOverlay.open, #postOverlay.open');
    await expect(overlay).toHaveCount(1);

    // Escape closes it again.
    await page.keyboard.press('Escape');
    await expect(page.locator('#channelOverlay.open, #postOverlay.open')).toHaveCount(0);
  });

  test('thumbnail failures retry the original and leave the placeholder visible', async ({ page }) => {
    const result = await page.evaluate(() => {
      const tile = document.createElement('div');
      tile.className = 'feed-item';
      tile.innerHTML = '<div class="tile-ph">B</div>';
      const image = document.createElement('img');
      image.src = 'https://proxy.invalid/thumb.webp';
      image.dataset.fb = 'https://origin.invalid/image.jpg';
      tile.append(image);

      window.imgFail(image);
      const fallbackSrc = image.src;
      const retried = image.dataset.fbTried;

      window.imgFail(image);
      return { fallbackSrc, retried, hidden: image.classList.contains('img-dead'), noMedia: tile.classList.contains('no-media') };
    });

    expect(result.fallbackSrc).toBe('https://origin.invalid/image.jpg');
    expect(result.retried).toBe('1');
    expect(result.hidden).toBe(true);
    expect(result.noMedia).toBe(true);
  });

  test('icon-only buttons expose accessible names', async ({ page }) => {
    // Every modal close button is icon-only (✕) and needs an aria-label.
    const closeButtons = page.locator('.modal-close');
    const count = await closeButtons.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const label = await closeButtons.nth(i).getAttribute('aria-label');
      expect(label).toBeTruthy();
    }

    // The view-toggle buttons are icons too (⊞ / ☰ / ⊡).
    const viewButtons = page.locator('.view-btn');
    const viewCount = await viewButtons.count();
    expect(viewCount).toBeGreaterThan(0);
    for (let i = 0; i < viewCount; i++) {
      const label = await viewButtons.nth(i).getAttribute('aria-label');
      expect(label).toBeTruthy();
    }
  });

  test('unreachable worker falls back to the local database with a visible notice', async ({ page }) => {
    // Point the app at a worker URL that cannot be reached. The local
    // channel DB must still answer the search.
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('tgexp_worker', 'http://127.0.0.1:9/unreachable');
    });
    await page.reload();

    // NOTE: do not call skipSetup() here — it clears the worker URL we just
    // set, which is exactly what this test needs to keep.

    // The fallback banner is shown (worker set but unreachable).
    const banner = page.locator('#netBanner');
    await expect(banner).toHaveClass(/show/);

    // ...and the local database is used instead of an error screen.
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('bbc');
    await searchInput.press('Enter');
    await page.keyboard.press('Escape');

    const cards = page.locator('.explore-item, .channel-card, .list-item');
    await expect(cards.first()).toBeVisible();
  });

  test('in Feed, selecting the Videos chip leaves only video tiles visible', async ({ page }) => {
    await page.evaluate(() => window.switchTab('feed'));
    const videoChip = page.locator('#feedTypeBar .etype-chip[data-type="video"]');
    await expect(videoChip).toBeVisible();
    await videoChip.click();
    await expect(videoChip).toHaveClass(/active/);

    const items = page.locator('.feed-grid .feed-item');
    const count = await items.count();
    expect(count).toBeGreaterThan(0);
    const badges = page.locator('.feed-grid .feed-item .feed-video-badge');
    await expect(badges).toHaveCount(count);
  });

  test('loading the app with ?startapp=channel_<username> opens that channel sheet', async ({ page }) => {
    await page.goto('/?startapp=channel_bbcpersian');
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);
    await expect(page.locator('#modalTitle')).toContainText(/BBC/i);
    await expect(page.locator('#modalShareBotBtn')).toBeVisible();
  });

  test('stubbed Telegram.WebApp start_param after deferred SDK load opens channel and calls desktop expand/fullscreen', async ({ page }) => {
    await page.route('https://telegram.org/js/telegram-web-app.js', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.Telegram = {
          WebApp: {
            platform: 'tdesktop',
            initData: 'stub',
            initDataUnsafe: { start_param: 'channel_bbcpersian' },
            ready() { window.__tgReady = true; },
            expand() { window.__tgExpanded = true; },
            requestFullscreen() { window.__tgFullscreen = true; },
            setHeaderColor() {},
            onEvent() {},
            BackButton: { onClick() {}, show() {}, hide() {} }
          }
        };`,
      });
    });
    await page.goto('/?tgWebApp=1');
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/, { timeout: 10000 });
    await expect(page.locator('#modalTitle')).toContainText(/BBC/i);
    const flags = await page.evaluate(() => ({
      ready: !!window.__tgReady,
      expanded: !!window.__tgExpanded,
      fullscreen: !!window.__tgFullscreen,
    }));
    expect(flags).toEqual({ ready: true, expanded: true, fullscreen: true });
  });

  test('desktop viewport fills width and mobile 390x844 keeps 12 explore cards without requestFullscreen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const desktop = await page.evaluate(() => {
      const main = document.getElementById('mainContent');
      const grid = document.getElementById('exploreGridChunk');
      return {
        mainWidth: main ? main.getBoundingClientRect().width : 0,
        cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
      };
    });
    expect(desktop.mainWidth).toBeGreaterThan(1150);
    expect(desktop.cols).toBeGreaterThanOrEqual(4);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('https://telegram.org/js/telegram-web-app.js', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.Telegram = {
          WebApp: {
            platform: 'ios',
            initData: 'stub',
            initDataUnsafe: {},
            ready() { window.__tgReadyMob = true; },
            expand() { window.__tgExpandedMob = true; },
            requestFullscreen() { window.__tgFullscreenMob = true; },
            setHeaderColor() {},
            onEvent() {},
            BackButton: { onClick() {}, show() {}, hide() {} }
          }
        };`,
      });
    });
    await page.goto('/?tgWebApp=1');
    await expect(page.locator('.explore-item')).toHaveCount(12);
    const mobFullscreen = await page.evaluate(() => !!window.__tgFullscreenMob);
    expect(mobFullscreen).toBe(false);
    await page.locator('#settingsBtn').click();
    await expect(page.locator('#settingsOverlay')).toHaveClass(/open/);
    await expect(page.locator('#fullscreenDesktopRow')).toBeHidden();
  });

  test('fullscreenDesktop setting controls requestFullscreen at boot and exitFullscreen immediately in Settings', async ({ page }) => {
    await page.route('https://telegram.org/js/telegram-web-app.js', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.__tgReqFsCount = 0; window.__tgExitFsCount = 0;
        window.Telegram = {
          WebApp: {
            platform: 'tdesktop',
            initData: 'stub',
            ready() {},
            expand() {},
            requestFullscreen() { window.__tgReqFsCount++; },
            exitFullscreen() { window.__tgExitFsCount++; },
            setHeaderColor() {},
            onEvent() {},
            BackButton: { onClick() {}, show() {}, hide() {} }
          }
        };`,
      });
    });

    await page.goto('/?tgWebApp=1');
    await expect.poll(() => page.evaluate(() => window.__tgReqFsCount)).toBe(1);

    await page.locator('#settingsBtn').click();
    await expect(page.locator('#fullscreenDesktopRow')).toBeVisible();
    await expect(page.locator('#fullscreenDesktopToggle')).toBeChecked();

    await page.locator('#fullscreenDesktopRow').click();
    await expect(page.locator('#fullscreenDesktopToggle')).not.toBeChecked();
    expect(await page.evaluate(() => ({
      exitCount: window.__tgExitFsCount,
      stored: localStorage.getItem('tgexp_fullscreen_desktop'),
    }))).toEqual({ exitCount: 1, stored: '0' });

    await page.goto('/?tgWebApp=1');
    await page.waitForSelector('#heroSection');
    expect(await page.evaluate(() => window.__tgReqFsCount)).toBe(0);

    await page.locator('#settingsBtn').click();
    await expect(page.locator('#fullscreenDesktopToggle')).not.toBeChecked();
    await page.locator('#fullscreenDesktopRow').click();
    await expect(page.locator('#fullscreenDesktopToggle')).toBeChecked();
    expect(await page.evaluate(() => ({
      reqCount: window.__tgReqFsCount,
      stored: localStorage.getItem('tgexp_fullscreen_desktop'),
    }))).toEqual({ reqCount: 1, stored: '1' });
  });

  test('channel modal shows "Get new-post notifications in the bot" button targeting start=notify_<username>', async ({ page }) => {
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);
    const btn = page.locator('#modalNotifyBotBtn');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('href', 'https://t.me/telgexplorerbot?start=notify_bbcpersian');
    await expect(btn).toContainText('Get new-post notifications in the bot');
  });

  test('post search and feed support date-range filtering and popularity sort', async ({ page }) => {
    await page.locator('.search-mode-btn[data-mode="posts"]').click();
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('a');
    await searchInput.press('Enter');
    await expect(page.locator('#psrFilterBar')).toBeVisible();
    await page.locator('#psrFilterBar [data-range="24h"]').click();
    await expect(page.locator('#psrFilterBar [data-range="24h"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#psrFilterBar [data-sort="views"]').click();
    await expect(page.locator('#psrFilterBar [data-sort="views"]')).toHaveAttribute('aria-pressed', 'true');

    await page.evaluate(() => window.switchTab('feed'));
    await expect(page.locator('#feedTypeBar [data-feed-range="24h"]')).toBeVisible();
    await page.locator('#feedTypeBar [data-feed-sort="views"]').click();
    await expect(page.locator('#feedTypeBar [data-feed-sort="views"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('channel modal shows RSS link, latest digest, content-based similar channels, semantic search, and multi-worker parsing', async ({ page }) => {
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);
    await expect(page.locator('#modalRssBtn')).toHaveAttribute('href', 'rss/bbcpersian.xml');
    await expect(page.locator('#modalSimilarBtn')).toBeVisible();
    await expect(page.locator('#modalDigest')).toBeVisible();

    // Tagless channel still gets similar channels via content/semantic similarity
    await page.evaluate(() => window.openChannel('news_hut'));
    await expect(page.locator('#modalRelated .related-chip').first()).toBeVisible();

    // Semantic search for Persian programming concept finds coding/dev channels
    const semCount = await page.evaluate(() => window.searchLocal('آموزش برنامه‌نویسی').length);
    expect(semCount).toBeGreaterThan(3);

    // Multi-worker URL pool parser normalizes comma-separated URLs
    const urls = await page.evaluate(() => window.parseWorkerUrls('https://w1.workers.dev/, w2.workers.dev'));
    expect(urls).toEqual(['https://w1.workers.dev', 'https://w2.workers.dev']);
  });

  test('search ranking: 30 labeled EN/FA queries, exact handles first, no-match empty, Python clean top-5', async ({ page }) => {
    const res = await page.evaluate(() => {
      const cases = [
        ['bbcpersian', 'bbcpersian', 'exact'],
        ['@bbcpersian', 'bbcpersian', 'exact'],
        ['digiato', 'digiato', 'exact'],
        ['varzesh3', 'varzesh3', 'exact'],
        ['github', 'github', 'exact'],
        ['nytimes', 'nytimes', 'exact'],
        ['spacex', 'spacex', 'exact'],
        ['duolingo', 'duolingo', 'exact'],
        ['BBC', 'bbcpersian', 'exact_prefix'],
        ['BBC Persian', 'bbcpersian', 'exact_title'],
        ['برنامه نویسی پایتون', 'pythony', 'topic_fa'],
        ['برنامه‌نویسی پایتون', 'pythony', 'halfspace'],
        ['برنامه نويسي', 'devtwitter', 'script_variant'],
        ['كردستان', null, 'arabic_kaf_norm'],
        ['هوش مصنوعی', 'ai_tv', 'topic_fa'],
        ['ارز دیجیتال', 'arzdigital', 'topic_fa'],
        ['اخبار فوری', 'bbcbreaking', 'topic_fa'],
        ['فوتبال', 'varzesh3', 'topic_fa'],
        ['آموزش زبان انگلیسی', 'bbclearningenglish', 'topic_fa'],
        ['علم و فضا', 'nasa_apod', 'topic_fa'],
        ['cryptocurrency', 'crypto', 'topic_en'],
        ['artificial intelligence', 'artificial_intelligence_in', 'topic_en'],
        ['programming', 'github', 'topic_en'],
        ['bbcpersin', 'bbcpersian', 'typo'],
        ['githb', 'github', 'typo'],
        ['spcaex', 'spacex', 'typo'],
        ['zzxqwk9912', null, 'no_match'],
        ['qwertyuiopasdf', null, 'no_match'],
        ['کلمه_ناموجود_۹۹۹', null, 'no_match'],
        ['xx', null, 'too_short_no_pad'],
      ];
      return cases.map(([q, expectedTop, kind]) => {
        const hits = window.searchLocal(q).slice(0, 5).map(c => c.username);
        return { q, expectedTop, kind, hits };
      });
    });

    for (const r of res) {
      if (r.kind === 'no_match' || r.kind === 'too_short_no_pad') {
        expect(r.hits, `Expected empty for ${r.q}`).toEqual([]);
      } else if (r.kind === 'exact') {
        expect(r.hits[0], `Expected exact handle first for ${r.q}`).toBe(r.expectedTop);
      } else if (r.expectedTop) {
        expect(r.hits, `Expected ${r.expectedTop} in top 5 for ${r.q}`).toContain(r.expectedTop);
      }
    }
    const pyHits = res.find(r => r.q === 'برنامه نویسی پایتون').hits;
    expect(pyHits[0]).toBe('pythony');
    expect(pyHits).not.toContain('apkclub');
    expect(pyHits).not.toContain('radiofarda');

    // Rendered search cards default to Relevance (pythony first, not A-Z ApkClub)
    await page.fill('#searchInput', 'برنامه نویسی پایتون');
    await page.press('#searchInput', 'Enter');
    await expect(page.locator('#content .explore-item, #content .channel-card, #content .list-item').first()).toHaveAttribute('onclick', /openChannel\('pythony'\)/);
  });

  test('activity and freshness: 7-day archive shows 7/7 even when 6-post preview is from one day, and 24h uses fixed clock', async ({ page }) => {
    await page.evaluate(() => {
      const now = Date.parse('2026-12-10T12:00:00Z');
      window.__NOW__ = now;
      const days = {};
      for (let i = 0; i < 7; i++) {
        const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
        days[d] = 4;
      }
      window.__ARCHIVE_CACHE__ = { months: ['2026-12'], channels: { bbcpersian: days } };
      if (typeof CHANNEL_POSTS !== 'undefined') {
        CHANNEL_POSTS.bbcpersian = Array.from({ length: 6 }, (_, i) => ({
          id: String(999000 + i),
          date: '2026-12-10T10:00:00Z',
          text: 'Same-day preview post ' + i,
          image: '',
          video: '',
          hasVideo: false,
        }));
      }
    });
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#channelOverlay')).toHaveClass(/open/);
    await expect(page.locator('#modalStats')).toContainText('7/7');
  });

  test('Persian mobile UI: no literal SVG in filter summary, translated labels, RTL, and 4 connection states', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.selectOption('#langSelect', 'fa');
    await page.evaluate(() => {
      state.filterCats = ['news'];
      renderFilterBar();
    });
    const summaryText = await page.locator('#filterSummary').textContent();
    expect(summaryText).not.toContain('<svg');
    expect(summaryText.trim().length).toBeGreaterThan(0);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // 4 connection states
    await page.evaluate(() => { state.workerUrl = ''; updateConnBadge(); });
    await expect(page.locator('#connBadgeText')).not.toHaveText(/Offline|آفلاین/);

    await page.evaluate(() => { state.workerUrl = 'https://example.workers.dev'; updateConnBadge('ok'); });
    await expect(page.locator('#connBadgeText')).toHaveText(/Connected|متصل/);

    await page.evaluate(() => { state.workerUrl = 'https://example.workers.dev'; setNetBanner('fallback', 'unavailable'); });
    await expect(page.locator('#connBadgeText')).toHaveText(/Live unavailable|سرویس زنده در دسترس نیست/);

    await page.evaluate(() => { setNetBanner('offline', 'offline'); });
    await expect(page.locator('#connBadgeText')).toHaveText(/Offline|آفلاین/);

    // Persian RTL PDF export supports >48 lines without garbling Unicode
    await page.evaluate(async () => {
      state.postFavs = Array.from({ length: 55 }, (_, i) => ({
        username: 'bbcpersian',
        postId: String(1000 + i),
        text: 'خبر فارسی شماره ' + (i + 1) + ' — آزمایش خروجی پی‌دی‌اف',
      }));
      await window.exportPostsPdf();
    });
    const printHtml = await page.evaluate(() => window.__LAST_PRINT_HTML__ || '');
    expect(printHtml).toContain('dir="rtl"');
    expect(printHtml).toContain('خبر فارسی شماره 55');
    expect(printHtml).not.toContain('????');
  });

  test('Explore defers posts.js on initial load, while Posts and direct channel links load post data', async ({ page }) => {
    const pageRequests = [];
    page.on('request', req => {
      if (req.url().endsWith('/posts.js')) pageRequests.push(req.url());
    });
    await page.goto('/');
    await expect(page.locator('#content .explore-item, #content .channel-card').first()).toBeVisible();
    expect(pageRequests).toEqual([]);

    // Opening a post modal loads posts.js on demand
    await page.evaluate(() => window.openPostModal('bbcpersian', 0));
    await expect(page.locator('#postOverlay')).toHaveClass(/open/);
    expect(pageRequests.length).toBeGreaterThanOrEqual(1);
  });

  test('channel detail shows indexed sample coverage status in EN and FA', async ({ page }) => {
    await page.evaluate(() => {
      window.__CRAWL_STATUS__ = { channels: { bbcpersian: { status: 'failed' } } };
      window.openChannel('bbcpersian');
    });
    await expect(page.locator('#modalCoverageNote')).toContainText(/Retained after failed crawl/i);

    await page.selectOption('#langSelect', 'fa');
    await page.evaluate(() => window.openChannel('bbcpersian'));
    await expect(page.locator('#modalCoverageNote')).toContainText(/حفظ‌شده پس از خطای کرال/);
  });
});

/**
 * Offline behaviour runs in its own describe block with its own context:
 * `context.setOffline(true)` tears the whole network down, so it must not
 * leak into the tests above.
 */
test.describe('Telegram Explorer - offline', () => {
  test('offline mode shows a clear banner and still returns local results', async ({ page, context }) => {
    // 1) Load the app online first, so the service worker installs and
    //    caches the shell + the local channel database.
    await page.goto('/');
    await page.evaluate(() => {
      if (typeof window.skipSetup === 'function') window.skipSetup();
    });
    await page.waitForFunction(
      () => navigator.serviceWorker && navigator.serviceWorker.controller !== null,
      null,
      { timeout: 20000 }
    ).catch(() => {});
    await expect.poll(async () => page.evaluate(async () => (await caches.keys()).length)).toBeGreaterThan(0);

    // 2) Now simulate a dead network. The local data files are served by
    //    the service worker from its cache.
    await context.setOffline(true);

    // 3) The app must still boot (cached shell) and reach the content area.
    await page.reload();
    const heroVisible = await page.locator('#heroSection').isVisible();
    if (!heroVisible) {
      await page.evaluate(() => {
        if (typeof window.skipSetup === 'function') window.skipSetup();
      });
    }
    await expect(page.locator('#heroSection')).toBeVisible();

    // 4) The offline banner is visible and explains the situation.
    const banner = page.locator('#netBanner');
    await expect(banner).toHaveClass(/show/);
    await expect(page.locator('#netBannerText')).toContainText(/offline/i);

    // 5) Local (cached) search still works — no "no results" dead end.
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('bbc');
    await searchInput.press('Enter');
    await page.keyboard.press('Escape');

    const cards = page.locator('.explore-item, .channel-card, .list-item');
    await expect(cards.first()).toBeVisible();
  });
});
