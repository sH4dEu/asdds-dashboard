const puppeteer = require('puppeteer-core');
const { URL } = require('url');

async function crawlWithPuppeteer(startUrl, options = {}, progressCallback = null) {
  const maxPages = options.maxPages || 50;
  const concurrency = options.concurrency || options.crawlConcurrency || 4;
  const navTimeout = options.navigationTimeout || options.timeout || 5000;
  const blockTypes = options.blockTypes || ['image', 'stylesheet', 'font', 'media', 'websocket'];
  const visited = new Set();
  const toVisit = [startUrl];
  const pages = [];
  // Prefer system Chromium to avoid large automatic download
  const chromiumPaths = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome-stable'];
  const exe = chromiumPaths.find(p => require('fs').existsSync(p));
  const launchOpts = { args: ['--no-sandbox', '--disable-setuid-sandbox'] };
  if (exe) launchOpts.executablePath = exe;
  const browser = await puppeteer.launch(launchOpts);
  try {
    // Worker pool
    const workers = [];
    for (let i = 0; i < concurrency; i++) {
      workers.push((async () => {
        const page = await browser.newPage();
        await page.setViewport({ width: 1366, height: 768 });
        page.setDefaultNavigationTimeout(navTimeout);
        // Block images, styles, fonts, media to speed up
        try {
          await page.setRequestInterception(true);
          page.on('request', (req) => {
            const rtype = req.resourceType();
            if (blockTypes.includes(rtype)) return req.abort();
            // block common analytics/trackers
            const urlStr = req.url();
            if (/googlesyndication|google-analytics|doubleclick|facebook|tracking|analytics/i.test(urlStr)) return req.abort();
            req.continue();
          });
        } catch (e) { /* ignore */ }

        while (true) {
          if (pages.length >= maxPages) break;
          const url = (function(){
            // critical section
            let u = null;
            if (toVisit.length) u = toVisit.shift();
            return u;
          })();
          if (!url) break;
          if (visited.has(url)) continue;
          visited.add(url);
          progressCallback && progressCallback({ stage: 'crawl', url, visited: visited.size });
          try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: navTimeout }).catch(()=>{});
            // small pause to allow important XHRs
            await page.waitForTimeout(250).catch(()=>{});
            const body = await page.content();
            const reqHeaders = {};
            pages.push({ url, body, headers: reqHeaders });

            // extract links
            const anchors = await page.$$eval('a[href], link[href], script[src], img[src]', els => els.map(e => e.getAttribute('href') || e.getAttribute('src'))).catch(()=>[]);
            for (const a of anchors) {
              if (!a) continue;
              try {
                const u = new URL(a, url).toString();
                if (!visited.has(u) && new URL(u).origin === new URL(startUrl).origin) toVisit.push(u);
              } catch (e) { }
            }
          } catch (e) {
            // continue on page errors
          }
        }

        try { await page.close(); } catch(e){}
      })());
    }

    await Promise.all(workers);
    // quick wordpress detection
    const wordpressDetected = pages.some(p => /wp-content|wp-includes|wp-admin|content="WordPress|\?rest_route=\//i.test(p.body || ''));
    return { pages, wordpressDetected };
  } finally {
    try { await browser.close(); } catch (e) {}
  }
}

module.exports = { crawlWithPuppeteer };
