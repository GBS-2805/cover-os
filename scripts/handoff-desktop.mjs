// Desktop-width review of handoff/index.html: explicit 1200 and 1440 viewports,
// full/top/section captures and computed-layout metrics. No preview wrapper.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = process.env.HANDOFF_OUT || 'artifacts/handoff-desktop';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});

const all = {};
for (const width of [1200, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const failed = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
  await page.goto(process.env.HANDOFF_URL || 'http://127.0.0.1:3000/handoff/', { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.8);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    scrollTo(0, 0);
  });
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
    const loaded = Promise.all(Array.from(document.images).map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    }));
    await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, 5000))]);
  });
  await page.waitForTimeout(300);

  const metrics = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.x.toFixed(1) };
    };
    const cols = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).gridTemplateColumns : null;
    };
    const tables = Array.from(document.querySelectorAll('.table-wrap')).map((wrap) => ({
      wrapW: +wrap.getBoundingClientRect().width.toFixed(1),
      scrollW: wrap.scrollWidth,
      overflows: wrap.scrollWidth > wrap.clientWidth + 1,
    }));
    return {
      viewport: `${innerWidth}x${innerHeight}`,
      docScrollWidth: document.documentElement.scrollWidth,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1,
      pageHeight: document.body.scrollHeight,
      grids: {
        status: cols('.status-grid'),
        artifact: cols('.artifact'),
        gallery: cols('.gallery'),
        split: cols('.split'),
        links: cols('.links'),
        facts: cols('.facts'),
      },
      nav: { ...box('.nav'), scrollW: document.querySelector('.nav').scrollWidth },
      lede: box('.lede'),
      hero: box('h1'),
      card: box('.status-grid .card'),
      artifactCard: box('.artifact .card'),
      galleryFigure: box('.gallery figure'),
      tables,
      glossary: { cols: getComputedStyle(document.querySelector('.glossary')).gridTemplateColumns, ...box('.glossary') },
      footer: { ...box('footer'), display: getComputedStyle(document.querySelector('footer .wrap')).display, wrap: getComputedStyle(document.querySelector('footer .wrap')).flexWrap },
      images: Array.from(document.images).map((i) => ({
        file: i.currentSrc.split('/').pop(),
        loaded: i.complete && i.naturalWidth > 0,
        natural: `${i.naturalWidth}x${i.naturalHeight}`,
        rendered: `${Math.round(i.getBoundingClientRect().width)}x${Math.round(i.getBoundingClientRect().height)}`,
      })),
      text: {
        h2Widths: Array.from(document.querySelectorAll('h2')).map((h) => +h.getBoundingClientRect().width.toFixed(0)),
        bodyFont: getComputedStyle(document.body).fontSize,
        ledeLines: Math.round(document.querySelector('.lede').getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector('.lede')).lineHeight)),
      },
    };
  });

  await page.screenshot({ path: `${OUT}/desktop-${width}-top.png` });
  for (const [name, sel] of [['status', '#status'], ['artifact', '#artifact'], ['surfaces', '#surfaces'], ['screens', '#screens'], ['checks', '#checks'], ['install', '#install'], ['limits', '#limits'], ['source', '#source'], ['words', '#words'], ['footer', 'footer']]) {
    const el = await page.$(sel);
    await el.screenshot({ path: `${OUT}/desktop-${width}-${name}.png` });
  }
  await page.screenshot({ path: `${OUT}/desktop-${width}-full.png`, fullPage: true });

  all[width] = { metrics, consoleErrors, failed };
  await page.close();
}
await browser.close();
writeFileSync(`${OUT}/metrics.json`, JSON.stringify(all, null, 2));
console.log(JSON.stringify(all, null, 2));
