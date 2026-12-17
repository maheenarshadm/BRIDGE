const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ channel: 'msedge', headless: true }); const p = await b.newPage(); await p.setContent('<h1>ok</h1>'); console.log(await p.textContent('h1'), b.version()); await b.close(); })().catch(e => { console.error(e); process.exit(1); });
