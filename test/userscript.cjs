// Run with Playwright and its Chromium installed: node --test test/userscript.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');

const fixture = `<!doctype html><html lang="zh"><meta charset="utf-8"><style>
.media{position:relative;width:320px;height:180px}.media>*{position:absolute;inset:0;width:100%;height:100%}
.row{display:flex;width:500px}.row a{display:block;width:120px}</style>
<div role="dialog"><div class="row"><a href="/quick_promote_web">Boost post</a></div></div>
<article id="ad"><a href="https://example.org">来自 example.org 的广告</a></article>
<article id="card"><div class="media"><video></video><a href="https://example.org/ad"></a></div></article>
<article id="promoted"><div><a id="post42-promoted" href="/brand">广告</a><button aria-haspopup="menu">更多</button></div><video></video></article>
<article id="normal"><div data-testid="tweetText"><a href="https://example.org">来自 example.org 的广告</a><a href="/brand">广告</a></div><video></video></article>`;

test('merged userscript on an X-shaped page', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const mode of ['default', 'hide', 'play']) await t.test(mode, async () => {
    const keepVideo = mode !== 'hide';
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    try {
      await page.route('https://x.com/**', route => route.fulfill({contentType: 'text/html', body: fixture}));
      await page.goto('https://x.com/test/status/123/analytics');
      await page.evaluate(mode => {
        window.GM_getValue = (_, fallback) => mode === 'default' ? fallback : mode;
        window.GM_setValue = () => {};
        window.GM_registerMenuCommand = name => { window.menuLabel = name; };
      }, mode);
      await page.addScriptTag({path: path.join(__dirname, '../x-detailed-analytics-link.user.js')});
      assert.deepEqual(errors, []);
      await page.locator('#ad').waitFor({state: 'hidden'});
      assert.equal(await page.locator('#normal').isVisible(), true);
      assert.equal(await page.getByText('查看详细分析').getAttribute('href'), 'https://x.com/i/account_analytics/content/123');
      assert.equal(await page.locator('#card').isVisible(), keepVideo);
      assert.equal(await page.locator('#promoted').isVisible(), false);
      if (keepVideo) {
        assert.equal(await page.locator('#card video').evaluate(v => v.controls), true);
        assert.equal(await page.locator('#card a').isVisible(), false);
      }
      assert.match(await page.evaluate(() => window.menuLabel), keepVideo ? /隐藏/ : /保留/);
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
