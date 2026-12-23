import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const [,, base, role] = process.argv;
const browser = await puppeteer.launch({ args: [...chromium.args, '--no-sandbox'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: 1280, height: 900 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(m.text())) errors.push('CONSOLE ' + m.text().slice(0, 200)); });
await page.goto(`${base}/index.html?role=${role}`, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 2500));
const labels = await page.$$eval('.side-links button', bs => bs.map(b => b.innerText.trim()));
const broken = [];
for (let i = 0; i < labels.length; i++) {
  const btns = await page.$$('.side-links button');
  if (!btns[i]) continue;
  await btns[i].click().catch(() => {});
  await new Promise(r => setTimeout(r, 700));
  const text = await page.evaluate(() => document.body.innerText);
  if (text.includes('حدث خطأ غير متوقع')) { broken.push(labels[i]); await page.goto(`${base}/index.html?role=${role}`, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1800)); }
}
console.log(role.padEnd(8), 'pages:', labels.length, '| broken:', JSON.stringify(broken), '| errors:', errors.length);
[...new Set(errors)].slice(0, 6).forEach(e => console.log('   ', e));
await browser.close();
