// Serves the production build, drives it in a real Chromium, verifies the
// playground end to end, then takes viewport-only screenshots (desktop
// 1280x800, mobile 390x844).
const { chromium } = require('playwright-core');
const { spawn } = require('child_process');
const path = require('path');

const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome';
const PORT = 4176, URL = `http://127.0.0.1:${PORT}/`;
const wait = () => new Promise((res, rej) => { const t = Date.now(); const tick = () => require('http').get(URL, r => { r.resume(); res(); }).on('error', () => Date.now() - t > 20000 ? rej(new Error('no server')) : setTimeout(tick, 300)); tick(); });

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', path.join(__dirname, 'dist')], { cwd: __dirname, stdio: 'ignore' });
  await wait();
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const external = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('page error:', e.message));
    page.on('request', r => { const u = r.url(); if (!u.startsWith(URL)) external.push(u); });
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Live Code Playground');

    // 1. Default landing template renders in the preview
    await page.waitForTimeout(800);
    const frame = page.frameLocator('iframe.preview');
    const landing = await frame.locator('h1').first().innerText();
    console.log('Default preview shows landing template:', landing.includes('Ship it.'));

    // 2. Typing in HTML pane updates the preview (debounced)
    await page.getByLabel('HTML editor').fill('<h1 id="t">Hello Playground</h1><p id="out"></p>');
    await page.getByRole('tab', { name: 'CSS', exact: true }).click();
    await page.getByLabel('CSS editor').fill('h1 { color: blue; }');
    await page.getByRole('tab', { name: 'JS', exact: true }).click();
    await page.getByLabel('JS editor').fill("console.log('hello from js'); document.getElementById('out').textContent = 'JS ran';");
    await page.waitForTimeout(900);
    console.log('Typed HTML appears in preview:', (await frame.locator('#t').innerText()) === 'Hello Playground');
    console.log('Typed JS ran in preview:', (await frame.locator('#out').innerText()) === 'JS ran');
    console.log('Console captured log:', await page.locator('.console-body').innerText().then(t => t.includes('hello from js')));

    // 3. JS error is captured in the console
    await page.getByLabel('JS editor').fill("throw new Error('boom test');");
    await page.waitForTimeout(900);
    console.log('Console captured error:', await page.locator('.console-body').innerText().then(t => t.includes('boom test')));
    await page.getByLabel('JS editor').fill("console.log('hello from js');");
    await page.waitForTimeout(900);

    // 4. Save snippet, then load it back
    await page.getByLabel('Snippet name').fill('My test snippet');
    await page.getByText('Save snippet', { exact: true }).click();
    await page.waitForSelector('text=My test snippet');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('live-code-playground:snippets:v1') || '[]'));
    console.log('Save snippet to localStorage:', stored.length === 1 && stored[0].name === 'My test snippet');

    // 5. Share URL: copy link, open it in a fresh page, code loads from hash
    await page.getByText('Copy share link').click();
    await page.waitForSelector('text=Share link copied');
    // clipboard is not readable in headless; build the hash from the page instead
    const hash = await page.evaluate(() => {
      // re-derive via the app's own share encoding by reading location after a hash set is not done;
      // instead grab the copied URL from the clipboard permission-free path: use navigator.clipboard
      return navigator.clipboard.readText().catch(() => null);
    });
    console.log('Share link copied to clipboard:', typeof hash === 'string' && hash.includes('#code='));
    if (hash) {
      const page2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page2.goto(hash, { waitUntil: 'networkidle' });
      await page2.waitForTimeout(900);
      const frame2 = page2.frameLocator('iframe.preview');
      console.log('Share URL loads the same code:', (await frame2.locator('#t').innerText()) === 'Hello Playground');
      await page2.close();
    }

    // 6. Template switch works
    await page.getByText('Todo app').click();
    await page.waitForTimeout(900);
    console.log('Todo template loads in preview:', (await frame.locator('h1').first().innerText()) === 'Todo');

    // 7. Preview size toggle changes iframe width
    await page.getByRole('button', { name: 'Mobile', exact: true }).click();
    await page.waitForTimeout(300);
    const wrapW = await page.locator('.preview-wrap').evaluate((el) => el.getBoundingClientRect().width);
    console.log('Preview Mobile width is 390:', Math.round(wrapW) === 390, 'got', Math.round(wrapW));
    await page.getByRole('button', { name: 'Desktop', exact: true }).click();
    await page.waitForTimeout(300);

    // 8. Auto-run off + Ctrl+Enter runs
    await page.getByLabel('Auto-run').uncheck();
    await page.getByRole('tab', { name: 'HTML', exact: true }).click();
    await page.getByLabel('HTML editor').fill('<h1 id="t">CtrlEnter Test</h1>');
    await page.waitForTimeout(800);
    console.log('Auto-run off holds preview:', (await frame.locator('#t').count()) === 0);
    await page.getByLabel('HTML editor').press('Control+Enter');
    await page.waitForTimeout(600);
    console.log('Ctrl+Enter runs preview:', (await frame.locator('#t').innerText()) === 'CtrlEnter Test');
    await page.getByLabel('Auto-run').check();

    // 9. Calculator template computes
    await page.getByText('Calculator').click();
    await page.waitForTimeout(900);
    await frame.locator('button[data-k="7"]').click();
    await frame.locator('button[data-k="+"]').click();
    await frame.locator('button[data-k="8"]').click();
    await frame.locator('button[data-k="="]').click();
    console.log('Calculator 7+8=15:', (await frame.locator('#display').innerText()) === '15');

    // 10. Digital clock ticks
    await page.getByText('Digital clock').click();
    await page.waitForTimeout(600);
    const t1 = await frame.locator('#time').innerText();
    await page.waitForTimeout(2200);
    const t2 = await frame.locator('#time').innerText();
    console.log('Clock ticks (time changes):', t1 !== t2, t1, '->', t2);

    // 11. Console warn/error capture + filter
    await page.getByRole('tab', { name: 'JS', exact: true }).click();
    await page.getByLabel('JS editor').fill("console.log('log test'); console.warn('warn test'); console.error('err test');");
    await page.waitForTimeout(900);
    const consoleText = await page.locator('.console-body').innerText();
    console.log('Console captures warn:', consoleText.includes('warn test'));
    console.log('Console captures error:', consoleText.includes('err test'));
    await page.getByRole('button', { name: /^Errors/ }).click();
    await page.waitForTimeout(300);
    const filtered = await page.locator('.console-body').innerText();
    console.log('Console Errors filter shows only errors:', filtered.includes('err test') && !filtered.includes('log test') && !filtered.includes('warn test'));
    await page.getByRole('button', { name: /^All/ }).click();

    // 12. Format button indents code
    await page.getByLabel('JS editor').fill("if (x) {\nconsole.log(1);\n}");
    await page.getByText('Format', { exact: true }).click();
    console.log('Format indents JS:', (await page.getByLabel('JS editor').inputValue()).includes('\n  console.log(1);'));

    // 13. Clear resets to blank
    await page.locator('header .actions button', { hasText: 'Clear' }).click();
    await page.waitForTimeout(300);
    console.log('Clear empties HTML editor:', (await page.getByLabel('HTML editor').inputValue()) === '');

    // 14. Duplicate snippet works
    await page.getByRole('tab', { name: 'HTML', exact: true }).click();
    await page.getByLabel('HTML editor').fill('<h1 id="t">Dup Test</h1>');
    await page.waitForTimeout(900);
    await page.getByLabel('Snippet name').fill('Dup source');
    await page.getByText('Save snippet', { exact: true }).click();
    await page.waitForSelector('text=Dup source');
    await page.getByText('Duplicate', { exact: true }).first().click();
    await page.waitForSelector('text=Dup source (copy)');
    console.log('Duplicate snippet creates copy:', true);

    // 15. Navbar template loads and validates
    await page.getByText('Navbar + form validation').click();
    await page.waitForTimeout(900);
    await frame.locator('button[type="submit"]').click();
    await page.waitForTimeout(300);
    console.log('Navbar form shows validation errors:', (await frame.locator('#emailErr').innerText()).includes('valid email'));

    console.log('No external network requests:', external.length === 0, external);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(__dirname, 'screenshot-desktop.png') });

    // Mobile viewport
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mob = await mobCtx.newPage();
    mob.on('pageerror', e => console.log('mobile page error:', e.message));
    await mob.goto(URL, { waitUntil: 'networkidle' });
    await mob.waitForTimeout(900);
    await mob.screenshot({ path: path.join(__dirname, 'screenshot-mobile.png') });
    console.log('ALL BROWSER TESTS DONE');
  } finally { await browser.close(); server.kill(); }
})().catch(e => { console.error('TEST FAILED:', e); process.exit(1); });
