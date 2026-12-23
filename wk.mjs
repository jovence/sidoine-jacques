import { webkit, devices } from '@playwright/test';
const b = await webkit.launch(); let bad = 0;
for (const [n, d] of [['iphone', devices['iPhone 15']], ['se', devices['iPhone SE']], ['land', devices['iPhone 15 landscape']], ['ipad', devices['iPad (gen 7)']]]) {
  const c = await b.newContext({ ...d, deviceScaleFactor: 1 }); const g = await c.newPage();
  g.on('pageerror', e => { bad++; console.log('ERR', n, e.message); }); g.on('console', m => m.type() === 'error' && console.log('CON', n, m.text()));
  await g.goto('http://localhost:4173/'); await g.waitForTimeout(2000); await g.screenshot({ path: `wk/${n}-0.jpg`, type: 'jpeg', quality: 60 });
  await g.locator('.cover button').tap(); await g.waitForTimeout(3500); await g.screenshot({ path: `wk/${n}-1.jpg`, type: 'jpeg', quality: 60 });
  let k = 2;
  for (const i of ['invitation', 'programme', 'tenue', 'galerie', 'rsvp', 'cadeaux', 'mots', 'faq']) {
    await g.locator(`.dock a[href="#${i}"]`).tap(); await g.waitForTimeout(2600);
    const cur = await g.evaluate(() => document.querySelector('.dock [aria-current]')?.getAttribute('href'));
    if (cur !== '#' + i) { bad++; console.log('NAV', n, i, cur); }
    await g.screenshot({ path: `wk/${n}-${k++}.jpg`, type: 'jpeg', quality: 60 });
  }
  const o = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad++;
  console.log(n, d.viewport.width, d.viewport.height, 'overflow', o); await c.close();
}
await b.close(); console.log('problems', bad);
