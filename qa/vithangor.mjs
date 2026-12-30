// Prova nel browser della build: avvia `npm run preview`, poi `npm run e2e`.
// Playwright non è tra le dipendenze: `npm i --no-save playwright && npx playwright install chromium`,
// oppure indica un'installazione esistente con PLAYWRIGHT=/percorso/node_modules/playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const url = process.env.APP_URL ?? 'http://127.0.0.1:4173/';
const sheet = (s) => `${url}#/p/vithangor/scheda/${s}`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(width, init) {
  const context = await browser.newContext({ viewport: { width, height: 880 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  if (init) await page.addInitScript(init);
  const button = (name, exact = true) => page.getByRole('button', { name, exact });
  const fits = async (where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px: ${where} scorre in orizzontale`);
  return { page, button, fits, errors, close: () => { assert.deepEqual(errors, []); return context.close(); } };
}

async function home(width) {
  const { page, button, fits, close } = await open(width);
  await page.goto(url);
  await page.waitForFunction(() => [...document.querySelectorAll('.hero img')].every((x) => x.complete && x.naturalWidth > 0));
  assert.equal(await page.locator('video').count(), 0, 'i video stanno solo nel Background');
  await button('Il tomo').click();
  await page.getByText('I testi del culto').waitFor();
  await fits('home');
  await page.getByRole('link', { name: 'Apri la scheda' }).click();
  await page.locator('.band-game').waitFor();
  assert.equal(await page.locator('video').count(), 0);
  await close();
}

async function background(width) {
  const { page, button, fits, close } = await open(width);
  await page.goto(sheet('storia'));
  await page.waitForFunction(() => { const v = document.querySelector('.band video'); return v && !v.paused && v.currentTime > 0; });
  await page.locator('.film-toggle').click();
  await page.waitForFunction(() => !document.querySelector('.clip video'));
  await fits('Background');
  // Tavola 7: il disegno lascia posto al film, che si ferma alla fine della sua scena.
  await page.locator('.story-strip button').nth(6).click();
  await page.locator('.story-stage[data-mode=film]').waitFor();
  await button('Ferma').waitFor();
  await button('Colora la tavola').waitFor();
  assert.ok(await page.evaluate(() => document.querySelector('.story-stage video').paused));
  await page.locator('.shelf button').first().click();
  await page.locator('.cinema video').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.modal').waitFor({ state: 'detached' });
  await page.evaluate(() => localStorage.removeItem('vithangor:film'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).length), 0, 'con movimento ridotto nessun filmato parte');
  await close();
}

async function play(width) {
  const { page, button, fits, close } = await open(width);
  await page.goto(sheet('panoramica'));
  const hp = async (n) => page.waitForFunction((x) => document.querySelector('.hp-num')?.textContent.includes(x), `${n} / 12`);
  await button('Vantaggio').click();
  await button('Attacca +1').click();
  await page.locator('.toast .roll-total').waitFor();
  assert.equal(await button('Normale').getAttribute('aria-pressed'), 'true', 'il vantaggio vale un tiro solo');
  await button('Danni').click();
  await page.locator('.modal input').first().fill('5');
  await page.keyboard.press('Enter');
  if (await page.locator('.modal').count()) await page.locator('.modal footer .btn').last().click();
  await hp(7);
  await page.locator('.last-event .btn').click();
  await hp(12);
  await page.locator('.ready-row').filter({ hasText: 'Scudo' }).click();
  await page.locator('.modal footer .primary').click();
  await page.locator('.last-event').filter({ hasText: 'Scudo' }).waitFor();
  await page.locator('.ready-row').filter({ hasText: 'Benedizione' }).click();
  await page.locator('.modal footer .primary').click();
  await page.locator('.effects').filter({ hasText: 'Benedizione' }).waitFor();
  assert.equal(await page.locator('.ready .pip.used').count(), 1);
  for (const name of ['Condizioni', 'Combattimento', 'Risorse', 'Registro']) {
    await button(name).click(); await page.locator('.modal').waitFor(); await page.keyboard.press('Escape'); await page.locator('.modal').waitFor({ state: 'detached' });
  }
  await fits('Gioco');
  await close();
}

async function critical() {
  const { page, button, close } = await open(1440, () => {
    Math.random = () => .9999; // il d20 dà sempre 20
  });
  await page.goto(sheet('panoramica'));
  await button('Attacca +1').click();
  await button('Critico 2d6-1').click();
  await button('Danni 1d6-1').waitFor();
  await close();
}

async function level20(width) {
  const { page, button, fits, close } = await open(width);
  await page.goto(sheet('panoramica'));
  await button('Aumenta livello').click();
  await page.locator('.modal select').selectOption('20');
  await button('Applica livello 20').click();
  await page.getByText('Chierico di livello 20', { exact: false }).first().waitFor();
  await page.waitForFunction(() => document.querySelector('.save-dot')?.textContent === 'Salvato');
  await page.reload();
  await page.getByText('Chierico di livello 20', { exact: false }).first().waitFor();
  await fits('Gioco al livello 20');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/l20-${width}.png`, fullPage: true });
  for (const s of ['magia', 'risorse', 'combattimento', 'inventario', 'competenze', 'caratteristiche', 'storia']) {
    await page.goto(sheet(s));
    await page.locator(`.in-${s}`).waitFor();
    assert.equal(await page.locator('h1').count(), 1);
    if (s === 'magia') await page.getByText('Preparati 22 su 22', { exact: false }).first().waitFor();
    if (s === 'risorse') {
      await button('Invocare duplicità').first().click();
      await page.locator('.effects').filter({ hasText: 'Duplicato attivo' }).waitFor();
      await page.getByText('Termina e recupera 20 PF').click();
    }
    if (s === 'combattimento') await page.getByText('Se è ferito: 4d12', { exact: false }).first().click();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/l20-${width}-${s}.png`, fullPage: true });
    await fits(s);
  }
  await close();
}

const runs = { home1440: home(1440), home390: home(390), background1440: background(1440), background390: background(390), play1440: play(1440), play390: play(390), critical: critical(), l20: level20(1440), l20m: level20(390) };
const results = await Promise.allSettled(Object.values(runs));
results.forEach((r, i) => console.log(r.status === 'fulfilled' ? 'OK  ' : 'ERRORE', Object.keys(runs)[i], r.reason?.message ?? ''));
await browser.close();
process.exitCode = results.some((r) => r.status === 'rejected') ? 1 : 0;
