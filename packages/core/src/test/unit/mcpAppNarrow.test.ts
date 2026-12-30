// MCP App views in a browser side panel (openspec add-browser-side-panel):
// at about 400 px wide the cards sit in one column and nothing scrolls sideways.
import * as assert from 'node:assert';
import { findBrowser } from '../../export/browserDiscovery';
import { MCP_APP_CSS } from '../../preview/mcpApp/appCss';

const cards = (cls: string, n: number): string => `<div class="${cls}">${Array.from({ length: n }, (_, i) => `<div class="od-card" style="min-height:40px">Card ${i}</div>`).join('')}</div>`;

describe('MCP App views in a narrow side panel', function () {
  this.timeout(60000);

  it('lay out in one column at 479 px (a wide side panel) with no sideways scrolling', async function () {
    const found = await findBrowser();
    if (!found.ok) return this.skip();
    const { default: puppeteer } = await import('puppeteer-core');
    const browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 479, height: 800 });
      await page.setContent(`<!doctype html><html><head><style>${MCP_APP_CSS} body{overflow:auto}</style></head><body><div id="root" style="height:auto">${cards('od-cards', 4)}${cards('od-directions', 3)}${cards('od-home-browse', 2)}${cards('od-campaign-tiles', 3)}<div class="od-ds-tiles">${cards('x', 0)}<div>a</div><div>b</div><div>c</div></div></div></body></html>`);
      const result = await page.evaluate(() => {
        const columns = (sel: string): number => getComputedStyle(document.querySelector(sel)!).gridTemplateColumns.split(' ').length;
        return {
          cards: columns('.od-cards'),
          directions: columns('.od-directions'),
          browse: columns('.od-home-browse'),
          campaign: columns('.od-campaign-tiles'),
          tiles: columns('.od-ds-tiles'),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      assert.deepStrictEqual({ ...result, overflow: result.overflow > 0 }, { cards: 1, directions: 1, browse: 1, campaign: 1, tiles: 2, overflow: false });
    } finally {
      await browser.close();
    }
  });
});
