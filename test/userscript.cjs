// Run with Playwright and its Chromium installed: node --test test/userscript.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');

const iherb = 'https://www.iherb.com/?utm_source=X&utm_medium=paid_social&utm_campaign=hk_x_1212&rcode=mkt1556&pcode=D12BUY';
const paidPoster = `<div><a href="${iherb}"><img alt="12.12 Mega Sale"></a><a href="${iherb}">自 iherb.com</a></div>`;
const hncloud = 'https://www.hncloud.com/activity/activity_2026midAutumn.html?utm_source=X&utm_medium=PPC&utm_campaign=YS&utm_term=FFQ';
const slides = href => `<div>
  <div data-card-slide="true"><a href="${href}"><img alt="Card 1"></a></div>
  <div data-card-slide="true"><a href="${href}"><img alt="Card 2"></a></div>
</div>`;
const chevron = '<svg data-icon="icon-chevron-right-md" width="24" height="24"><path d="M9 5l7 7-7 7"/></svg>';
const videoBar = `<div class="flex flex-col"><div class="w-full rounded-t-md"><video controls></video></div><a class="flex justify-between rounded-b-md" href="https://card.land/share/clips/example?ref=sample"><span>了解更多</span>${chevron}</a></div>`;
const fixture = `<!doctype html><html lang="zh"><meta charset="utf-8"><style>
.media{position:relative;width:320px;height:180px}.media>*{position:absolute;inset:0;width:100%;height:100%}
.row{display:flex;width:500px}.row a{display:block;width:120px}</style>
<div role="dialog"><div class="row"><a href="/quick_promote_web">Boost post</a></div></div>
<article id="ad"><a href="https://example.org">来自 example.org 的广告</a></article>
<article id="card"><div class="media"><video></video><div class="media"><a href="https://example.org/ad"></a></div></div></article>
<article id="iherb">${paidPoster}</article>
<article id="hncloud"><div class="flex flex-col">${slides(hncloud)}<a href="${hncloud}">自 hncloud.com</a></div></article>
<article id="video-bar">${videoBar}</article>
<article id="left-arrow">${videoBar.replace('chevron-right', 'chevron-left')}</article>
<article id="body-bar"><div data-testid="tweetText">${videoBar}</div></article>
<article id="source-only"><div><div><video controls></video></div><a href="https://card.land/share/clips/example?ref=sample">自 card.land</a></div></article>
<article id="poster-source"><div><a href="https://t.co/preview"><img alt="loading"><span>loading</span></a><a href="https://t.co/preview">自 cards.miyacat.icu</a></div></article>
<article id="paid-cta"><a href="https://shop.example/?utm_medium=paid"><img alt="Sale"><span>立即选购</span></a></article>
<article id="organic-cta"><a href="https://shop.example/?utm_medium=organic_social&utm_campaign=paid_social"><img alt="Sale">立即选购</a></article>
<article id="body-link"><div data-testid="tweetText">${paidPoster}</div></article>
<article id="text-only"><a href="${iherb}">商品链接</a></article>
<article id="paid-video"><div><div class="media"><video></video><a href="${iherb}"></a></div><a href="${iherb}">立即选购</a></div></article>
<article id="paid-preview"><div><video controls></video><a href="${iherb}"><img alt="预览"></a></div></article>
<article id="organic-video"><div><video controls></video><a href="https://shop.example/?utm_medium=social">立即选购</a></div></article>
<article id="promoted"><div><a id="post42-promoted" href="/brand">广告</a><button aria-haspopup="menu">更多</button></div><video></video></article>
<article id="normal"><div data-testid="tweetText"><a href="${iherb}">来自 example.org 的广告</a><a href="/brand">广告</a></div><div class="media"><video></video><a href="/brand/status/456/video/1"></a></div></article>`;

test('merged userscript on an X-shaped page', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const mode of ['default', 'hide', 'play', 'notices-off']) await t.test(mode, async () => {
    const keepVideo = mode !== 'hide';
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    try {
      await page.route('https://x.com/**', route => route.fulfill({contentType: 'text/html', body: fixture}));
      await page.goto('https://x.com/test/status/123/analytics');
      await page.evaluate(mode => {
        window.commands = new Map();
        const prefs = mode === 'notices-off' ? {showRedirectNotice: false} : mode === 'default' ? {} : {mode};
        window.GM_getValue = (key, fallback) => prefs[key] ?? fallback;
        window.GM_setValue = (key, value) => { window.saved = [key, value]; };
        window.GM_registerMenuCommand = (name, run) => { window.commands.set(name, run); return name; };
        window.GM_unregisterMenuCommand = name => window.commands.delete(name);
      }, mode);
      await page.addScriptTag({path: path.join(__dirname, '../x-detailed-analytics-link.user.js')});
      assert.deepEqual(errors, []);
      await page.locator('#ad').waitFor({state: 'hidden'});
      assert.equal(await page.locator('#normal .media a').isVisible(), true);
      assert.equal(await page.getByText('查看详细分析').getAttribute('href'), 'https://x.com/i/account_analytics/content/123');
      assert.equal(await page.locator('#card').isVisible(), keepVideo);
      assert.equal(await page.locator('#promoted').isVisible(), false);
      for (const id of ['iherb', 'hncloud', 'paid-cta', 'paid-video', 'paid-preview', 'video-bar', 'poster-source']) {
        assert.equal(await page.locator(`#${id}`).isVisible(), false, id);
      }
      for (const id of ['organic-cta', 'body-link', 'text-only', 'organic-video', 'left-arrow', 'body-bar', 'source-only']) {
        assert.equal(await page.locator(`#${id}`).isVisible(), true, id);
      }
      await page.locator('#video-bar svg').evaluate(svg => svg.setAttribute('data-icon', 'icon-chevron-down-md'));
      await page.locator('#video-bar').waitFor({state: 'visible'});
      await page.locator('#poster-source a').last().evaluate(a => { a.href = 'https://t.co/different'; });
      await page.locator('#poster-source').waitFor({state: 'visible'});
      // X reuses post nodes. A normal link to the same shop must make the post visible again.
      for (const id of ['iherb', 'hncloud']) {
        await page.locator(`#${id} a`).evaluateAll(links => links.forEach(a => { a.search = '?utm_medium=social&utm_campaign=PPC'; }));
        await page.locator(`#${id}`).waitFor({state: 'visible'});
      }
      if (keepVideo) {
        assert.equal(await page.locator('#card video').evaluate(v => v.controls), true);
        assert.equal(await page.locator('#card a').isVisible(), false);
      }
      assert.match(await page.evaluate(() => [...window.commands.keys()][0]), keepVideo ? /隐藏/ : /保留/);
      const notice = page.getByText('已拦截广告跳转', {exact: true});
      assert.equal(await notice.count(), keepVideo && mode !== 'notices-off' ? 1 : 0);
      if (mode === 'notices-off') {
        await page.evaluate(() => window.commands.get('开启视频拦截提示')());
        await notice.waitFor({state: 'visible'});
      }
      if (keepVideo) {
        assert.equal(await notice.evaluate(n => {
          const b = n.getBoundingClientRect();
          return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.tagName;
        }), 'VIDEO');
        await page.evaluate(() => window.commands.get('关闭视频拦截提示')());
        await notice.waitFor({state: 'hidden'});
        assert.deepEqual(await page.evaluate(() => window.saved), ['showRedirectNotice', false]);
        assert.equal(await page.locator('#card a').isVisible(), false);
        await page.evaluate(() => window.commands.get('开启视频拦截提示')());
        await notice.waitFor({state: 'visible'});
        // A video overlay can be the only paid link, and its destination can change in place.
        await page.locator('#card a').evaluate(a => { a.search = '?utm_medium=paid_promotion'; });
        await page.locator('#card').waitFor({state: 'hidden'});
        await page.locator('#card a').evaluate(a => { a.search = '?utm_medium=social'; });
        await notice.waitFor({state: 'visible'});
        assert.equal(await page.locator('#card a').isVisible(), false);
        await page.locator('#card a').evaluate(a => a.remove());
        await notice.waitFor({state: 'detached'});
      }
      await page.evaluate(() => {
        history.pushState(null, '', '/home');
        document.querySelector('#ad a').textContent = 'ordinary link';
        document.body.insertAdjacentHTML('beforeend', '<article id="later"><a href="https://example.org">Ad from example.org</a></article>');
      });
      await page.locator('#ad').waitFor({state: 'visible'});
      assert.equal(await page.locator('#later').isVisible(), false);
      assert.equal(await page.getByText('查看详细分析').count(), 0);
    } finally { await page.close(); }
  });
});

// Inspect the paint opportunity that *inserts* the card, not the next frame.
test('ads are hidden at first paint and when inserted during a frame', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const script = require('node:fs').readFileSync(path.join(__dirname, '../x-detailed-analytics-link.user.js'), 'utf8');
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const ad = '<article id="sumus"><div>Sumus</div><a href="https://sumus.im/"><div>Headline</div><div>来自 <span>sumus.ai</span> 的广告</div><span>了解更多</span></a></article>';
  await page.addInitScript({content: `window.GM_getValue = (_, d) => d; window.GM_registerMenuCommand = () => {};\n${script}`});
  await page.route('https://x.com/**', r => r.fulfill({contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="zh"><body>' + ad + `<article id="paid">${paidPoster}</article>` + '<article id="normal">正文提到来自 sumus.ai 的广告</article><script>window.first = new Promise(resolve => requestAnimationFrame(() => resolve([sumus.offsetHeight, paid.offsetHeight, normal.offsetHeight > 0])));</script>'}));
  await page.goto('https://x.com/home');
  const first = await page.evaluate(() => window.first);
  const dynamic = await page.evaluate(({ad, iherb, chevron, carousel}) => new Promise(resolve => {
    requestAnimationFrame(() => document.body.insertAdjacentHTML('beforeend', ad.replace('id="sumus"', 'id="inserted"')
      + '<article id="badge"><a id="post1-promoted" href="/brand">广告</a></article>'
      + '<article id="business"><a href="/XBusiness">Business</a><a href="https://x.com/i/ads"><span>Learn More</span><span>来自 x.com 的广告</span></a></article>'
      + '<article id="organic"><a href="/XBusiness">Business</a><div data-testid="tweetText"><a href="https://x.com/i/ads">来自 x.com 的广告</a></div></article>'
      + ['hotvideo.online', 'twixa.ink', 'ordinary.example'].map((host, i) => `<article id="poster${i}"><div><a href="https://t.co/card"><img alt="Preview"></a><a href="https://t.co/card">自 ${host}</a></div></article>`).join('')
      + '<article id="native"><div><video controls></video><a href="https://t.co/card">自 hotvideo.online</a></div></article>'
      + `<article id="paidSource"><div><div><video></video></div><a href="${iherb}">自 iherb.com</a></div></article>`
      + `<article id="imageBar"><div class="flex flex-col"><a class="w-full rounded-t-md" href="https://t.co/shop"><img alt="Preview"></a><a class="flex justify-between rounded-b-md" href="https://t.co/shop"><span>Shop now</span>${chevron}</a></div></article>`
      + `<article id="carouselBar"><div class="flex flex-col">${carousel}<a class="flex justify-between rounded-b-md" href="https://t.co/shop"><span>了解更多</span>${chevron}</a></div></article>`
      + '<article id="sourceCard"><div><a href="https://t.co/sample"><img alt="loading"></a><a href="https://t.co/sample">自 cards.miyacat.icu</a></div></article>'));
    requestAnimationFrame(() => resolve(['inserted', 'badge', 'business', 'organic', 'poster0', 'poster1', 'poster2', 'native', 'paidSource', 'imageBar', 'carouselBar', 'sourceCard'].filter(id => document.getElementById(id).offsetHeight > 0)));
  }), {ad, iherb, chevron, carousel: slides('https://t.co/shop')});
  assert.deepEqual(errors, []);
  assert.deepEqual(first, [0, 0, true]);
  assert.deepEqual(dynamic, ['organic', 'poster2', 'native']);
  assert.match(script, /@run-at\s+document-start/);
});

test('only one detailed analytics control survives duplicate scripts and dialog updates', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('https://x.com/**', r => r.fulfill({contentType: 'text/html', body: fixture.split('<article')[0]}));
  await page.goto('https://x.com/test/status/123/analytics');
  await page.evaluate(() => { window.GM_getValue = (_, d) => d; window.GM_registerMenuCommand = () => {}; });
  const install = () => page.addScriptTag({path: path.join(__dirname, '../x-detailed-analytics-link.user.js')});
  await install();
  await install();
  const dest = '/i/account_analytics/content/123';
  const links = page.locator(`[role=dialog] a[href$="${dest}"]`);
  assert.equal(await links.count(), 1);
  // Older scripts can mount after this one, and X may later supply its own link.
  await links.evaluate(a => a.after(a.cloneNode(true)));
  assert.equal(await links.count(), 1);
  await page.locator('.row').evaluate((row, href) => row.insertAdjacentHTML('beforeend', `<a id="native" href="${href}">Analytics</a>`), dest);
  assert.equal(await links.count(), 1);
  assert.equal(await links.getAttribute('id'), 'native');
  assert.equal(await page.getByText('Boost post').count(), 1);
  await page.evaluate(() => {
    history.pushState(null, '', '/test/status/456/analytics');
    document.querySelector('#native').remove();
  });
  assert.equal(await page.locator('[role=dialog] a[href$="/content/456"]').count(), 1);
});
