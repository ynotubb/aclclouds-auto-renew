
import { chromium } from 'playwright';

const HTML = `<!doctype html><html><body>
  <button class="client-btn client-btn--secondary client-btn--sm" style="display:none">Renouveler</button>
  <button id="real" class="client-btn client-btn--primary client-btn--sm">Renouveler</button>
</body></html>`;

const RENEW_BTN_SEL = 'button:has-text("Renouveler"), button:has-text("Renew")';

function oldPick(page) {
  return page.locator(RENEW_BTN_SEL).first();
}

async function firstVisible(locator, limit = 12) {
  const n = Math.min(await locator.count(), limit);
  for (let i = 0; i < n; i++) {
    const el = locator.nth(i);
    if (await el.isVisible().catch(() => false)) return el;
  }
  return null;
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(HTML);

const total = await page.locator(RENEW_BTN_SEL).count();
console.log(`匹配到的按钮总数: ${total}`);

const oldEl = oldPick(page);
console.log(`旧逻辑 first() 可见性: ${await oldEl.isVisible()}  ← 就是它导致 30s 超时`);

const oldHasBtn = total > 0;
console.log(`旧逻辑 hasBtn(count>0) = ${oldHasBtn}  (误判为有可用按钮)`);

const newEl = await firstVisible(page.locator(RENEW_BTN_SEL));
console.log(`新逻辑 firstVisible() 命中: ${newEl ? await newEl.getAttribute('id') : 'null'}`);

if (!newEl) throw new Error('FAIL: firstVisible 未找到可见按钮');
if ((await newEl.getAttribute('id')) !== 'real') throw new Error('FAIL: 命中了错误的按钮');
await newEl.click({ timeout: 3000 });
console.log('新逻辑 click() 成功，未超时 ✓');

await page.setContent('<button style="display:none">Renouveler</button>');
const t0 = Date.now();
const none = await firstVisible(page.locator(RENEW_BTN_SEL));
const cost = Date.now() - t0;
if (none !== null) throw new Error('FAIL: 只有隐藏按钮时应返回 null');
console.log(`只有隐藏按钮时返回 null，耗时 ${cost}ms（旧逻辑会空等 30000ms）✓`);

await browser.close();
console.log('\nALL PASS');
