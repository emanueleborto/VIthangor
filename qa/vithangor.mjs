// Prova nel browser della build: avvia `npm run preview`, poi `npm run e2e`.
// Playwright non è tra le dipendenze: `npm i --no-save playwright && npx playwright install chromium`,
// oppure indica un'installazione esistente con PLAYWRIGHT=/percorso/node_modules/playwright.
// AXE=/percorso/axe.min.js aggiunge il controllo di accessibilità. SHOTS=cartella salva le schermate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const url = process.env.APP_URL ?? 'http://127.0.0.1:4173/';
const at = (path) => `${url}#/${path}`;
const PAGES = ['', 'personaggio', 'gioco', 'strategie', 'grimorio', 'grimorio/dominio', 'inventario', 'diario'];
const SIZES = [[3840, 2000], [3440, 1300], [2560, 1300], [1920, 940], [1920, 1080], [1536, 730], [1280, 620], [1024, 768], [820, 1180], [667, 375], [360, 640], [1440, 900], [1366, 768], [1024, 1366], [768, 1024], [390, 844], [375, 812], [844, 390]];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** Una scheda salvata al 1º livello, come quella di chi usava già il sito. */
const LEVEL1 = readFileSync(new URL('./salvataggio-livello1.json', import.meta.url), 'utf8');

async function open([width, height], { init, settings, fresh, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1100, ...options });
  if (settings) await context.addInitScript((s) => localStorage.setItem('archivio-delle-maschere:impostazioni', s), JSON.stringify(settings));
  if (!fresh) await context.addInitScript((s) => { if (!localStorage.getItem('vithangor:scheda:v1')) localStorage.setItem('vithangor:scheda:v1', s); }, LEVEL1);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  const button = (name, exact = true) => page.getByRole('button', { name, exact });
  const bar = (name) => page.locator('.quickbar').getByRole('button', { name, exact: true });
  const pf = (n) => page.waitForFunction((x) => document.querySelector('.qb-pf b')?.textContent === x, String(n));
  const saved = () => page.waitForFunction(() => document.querySelector('.save-dot')?.textContent === 'Salvato');
  return { page, button, bar, pf, saved, close: () => { assert.deepEqual(errors, []); return context.close(); } };
}

/** Ogni pagina a una risoluzione: immagini, titolo unico, nessuno scorrimento laterale, bersagli da 44 px, contrasto. */
async function look(size) {
  const { page, close } = await open(size, { fresh: true, settings: { theme: 'nero', view: 'illustrata', whispers: true } });
  const wrong = [];
  for (const p of PAGES) {
    await page.goto(at(p));
    await page.locator('h1').first().waitFor();
    // Percorre la pagina, così ogni disegno entra nello schermo.
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * .7) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
    await page.waitForFunction(() => ![...document.querySelectorAll('[data-reveal="attesa"], [data-reveal="scorre"]')].some((e) => e.getClientRects().length), null, { timeout: 15_000 });
    const r = await page.evaluate(() => {
      const box = document.scrollingElement;
      box.scrollLeft = 50;
      const side = box.scrollLeft; box.scrollLeft = 0;
      const small = matchMedia('(max-width: 760px)').matches ? [...document.querySelectorAll('.quickbar button, .bottomnav a, main .btn, main .seg button, main .colpo, main .num-btn, main .ready-row, main .magia-apri')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.height < 43.5 || q.width < 43.5); }).map((e) => e.textContent.trim().slice(0, 30)) : [];
      return { side, h1: document.querySelectorAll('h1').length, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src), small };
    });
    const w = `${size.join('×')} /${p}`;
    if (r.side) wrong.push(`${w}: scorre di lato di ${r.side}px`);
    if (r.h1 !== 1) wrong.push(`${w}: ${r.h1} titoli principali`);
    if (r.broken.length) wrong.push(`${w}: immagini mancanti ${r.broken}`);
    if (r.small.length) wrong.push(`${w}: bersagli piccoli ${r.small}`);
    await page.evaluate(() => scrollTo(0, 0));
    if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOTS}/${size[0]}-${p.replace('/', '-') || 'home'}.png` }); }
    if (process.env.AXE) {
      await page.evaluate(readFileSync(process.env.AXE, 'utf8'));
      const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`));
      bad.forEach((b) => wrong.push(`${w}: ${b}`));
    }
  }
  assert.deepEqual(wrong, []);
  await close();
}

async function play(size) {
  const { page, button, bar, pf, saved, close } = await open(size);
  await page.goto(at(''));
  assert.equal(await page.locator('video').count(), 0, 'i filmati stanno solo nel Diario');
  await page.getByRole('link', { name: 'Entra in Gioco' }).click();
  await page.locator('.scena-gioco').waitFor();
  const scene = page.locator('main');
  // Il vantaggio vale un tiro solo.
  await button('Vantaggio').click();
  await scene.getByRole('button', { name: /^Attacca\s?\+1 con Mazza/ }).click();
  await page.locator('.toast .roll-total').waitFor();
  assert.equal(await button('Normale').getAttribute('aria-pressed'), 'true');
  // Danni, annullamento, PF temporanei, cure.
  await bar('Danni').click();
  await page.locator('.modal input').first().fill('5');
  await page.locator('.modal footer .danger').click();
  await pf(7);
  await page.locator('.ultimo').getByRole('button', { name: 'Annulla' }).click();
  await pf(12);
  await scene.getByRole('button', { name: 'PF temporanei' }).click();
  await page.locator('.modal input').first().fill('3');
  await page.keyboard.press('Enter');
  await page.getByText('+3 temporanei').waitFor();
  await bar('Danni').click();
  await page.locator('.modal input').first().fill('8');
  await page.keyboard.press('Enter');
  await pf(7);
  await bar('Cure').click();
  await page.locator('.modal input').first().fill('2');
  await page.keyboard.press('Enter');
  await pf(9);
  // Lancio, slot, concentrazione.
  await page.locator('.ready-row').filter({ hasText: 'Benedizione' }).click();
  await page.locator('.modal footer .primary').click();
  await page.locator('.attivi').filter({ hasText: 'Benedizione' }).waitFor();
  assert.equal(await page.locator('.ready .pip.used').count(), 1);
  await page.locator('.conc-riga').click();
  await page.locator('.modal').getByRole('button', { name: 'Interrompi' }).click();
  await page.locator('.conc-riga').filter({ hasText: 'Nessuna magia' }).waitFor();
  // Dadi liberi.
  await bar('Tira un dado').click();
  await page.locator('.dice-grid button').nth(1).click();
  await page.keyboard.press('Escape');
  await page.locator('.modal').waitFor({ state: 'detached' });
  // Riposo lungo: tutto torna, e ricaricando resta.
  await scene.locator('.riposi').getByRole('button', { name: 'Riposo lungo' }).click();
  await page.locator('.modal footer .primary').click();
  await pf(12);
  assert.equal(await page.locator('.ready .pip.used').count(), 0);
  // L'aspetto compatto si ricorda, e non tocca i dati.
  await page.waitForTimeout(800);
  await saved();
  const before = await page.evaluate(() => localStorage.getItem('vithangor:scheda:v1'));
  await button('Compatta').click();
  await page.locator('.gioco.compatta').waitFor();
  await saved();
  await page.reload();
  await page.locator('.gioco.compatta').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('vithangor:scheda:v1')), before);
  await close();
}

async function pagesWork(size) {
  const { page, button, pf, close } = await open(size);
  // Inventario: togliere lo scudo cambia la CA, e i riposi si fanno anche da qui.
  await page.goto(at('inventario'));
  await page.locator('.armeria').getByRole('button', { name: 'Scudo', exact: true }).click();
  const ac = () => page.locator('.armeria [data-ca] dd').innerText();
  assert.equal(await ac(), '17');
  await button('Riponi lo scudo').click();
  await page.waitForFunction(() => document.querySelector('.armeria [data-ca] dd').innerText === '15');
  await button('Imbraccia lo scudo').click();
  await page.waitForFunction(() => document.querySelector('.armeria [data-ca] dd').innerText === '17');
  await page.locator('.armeria').getByRole('button', { name: 'Mazza', exact: true }).click();
  await page.locator('.armeria').getByRole('button', { name: 'Attacca', exact: true }).click();
  await page.locator('.toast .roll-total').waitFor();
  // Grimorio: ricerca, dettaglio, preparazione.
  await page.goto(at('grimorio'));
  await page.getByRole('searchbox').fill('fiam');
  assert.equal(await page.locator('.magia-riga').count(), 1);
  await page.locator('.magia-apri').click();
  await page.locator('.flame').first().waitFor();
  if (await page.locator('.modal').count()) { await page.keyboard.press('Escape'); await page.locator('.modal').waitFor({ state: 'detached' }); }
  await button('Prepara incantesimi').click();
  await page.locator('.modal .prep-griglia').first().waitFor();
  await page.keyboard.press('Escape');
  // Il duplicato si guarda gratis al 1º livello, ma non si può invocare.
  await page.goto(at('grimorio/dominio'));
  assert.ok(await button('Invoca il duplicato').isDisabled());
  await button('Sciogli la copia').click();
  await button('Guarda senza invocare').click();
  // Tavola di studio.
  await page.goto(at('personaggio'));
  await page.locator('.studio').getByRole('button', { name: 'Retro', exact: true }).click();
  await page.locator('.note-voci').getByRole('button', { name: 'Stivali' }).click();
  await page.getByText('Suola spessa').first().waitFor();
  await button('Ingrandisci').click();
  await page.locator('.modal footer').getByRole('button', { name: 'Ingrandisci' }).click();
  await page.keyboard.press('Escape');
  // Diario: nessun filmato parte da solo.
  await page.goto(at('diario'));
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).length), 0);
  await button('Guarda: il passo di Gliecia').click();
  await page.waitForFunction(() => { const v = document.querySelector('.film-scene video'); return v && v.muted && v.currentTime > 0; });
  await page.locator('.story-strip button').nth(6).click();
  await page.locator('.story-stage[data-mode=film]').waitFor();
  await page.locator('.shelf button').first().click();
  await page.locator('.cinema video').waitFor();
  await page.keyboard.press('Escape');
  await button('Modifica identità').click();
  await page.locator('.modal textarea').first().waitFor();
  await page.keyboard.press('Escape');
  await page.goto(at('gioco'));
  await pf(12);
  await close();
}

/** Strategie: segue il livello della scheda, guarda avanti senza toccarla, e dice che cosa manca dopo un lancio. */
async function strategies(size) {
  const { page, button, saved, close } = await open(size);
  await page.goto(at('strategie'));
  await page.getByRole('heading', { name: 'Benedici chi colpisce' }).waitFor();
  const before = await page.evaluate(() => localStorage.getItem('vithangor:scheda:v1'));
  for (let l = 20; l > 1; l--) {
    await button(`Livello ${l}`).click();
    await page.getByText(`Così giocherai al ${l}º livello`).waitFor();
    // Tutte aperte: nulla deve uscire di lato.
    await page.evaluate(() => { document.querySelectorAll('.strategie details').forEach((e) => { e.open = true; }); document.scrollingElement.scrollLeft = 50; });
    assert.equal(await page.evaluate(() => document.scrollingElement.scrollLeft), 0, `strategie al livello ${l} scorre di lato`);
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('vithangor:scheda:v1')), before, 'guardare un altro livello non cambia la scheda');
  await button('Torna al 1º').click();
  // Due slot al 1º livello: dopo due Benedizioni non è più pronta.
  for (let n = 0; n < 2; n++) {
    await page.locator('.strat-prima').getByRole('button', { name: 'Benedizione', exact: true }).click();
    await page.locator('.modal footer').getByRole('button', { name: 'Lancia Benedizione' }).click();
    await page.locator('.modal footer .primary').click();
    await page.locator('.modal').waitFor({ state: 'detached' });
  }
  await page.locator('.strat-prima .strat-stato.no').filter({ hasText: 'uno slot di 1º' }).waitFor();
  await saved();
  await close();
}

async function critical() {
  const { page, button, close } = await open([1440, 900], { init: () => { Math.random = () => .9999; } }); // il d20 dà sempre 20
  await page.goto(at('gioco'));
  await page.getByRole('button', { name: /con Mazza/ }).click();
  await page.locator('.crit-word').waitFor();
  await button('Critico 2d6-1').click();
  await button('Danni 1d6-1').waitFor();
  await close();
}

async function level20(size) {
  const { page, button, saved, close } = await open(size);
  await page.goto(at('personaggio'));
  await button('Aumenta livello').click();
  // Prima il livello successivo, con ciò che sblocca; poi un salto diretto al 20º.
  await page.locator('.modal .voce').filter({ hasText: 'Incanalare divinità' }).locator('summary').click();
  await page.locator('.modal .voce[open] .voce-testo').waitFor();
  await button('Sali al livello 2').click();
  await page.getByText('Ora sei al livello 2').waitFor();
  await button('Vai al livello 3').click();
  await page.getByText('Scegli un altro livello').click();
  await page.locator('.modal select').selectOption('20');
  await button('Sali al livello 20').click();
  await button('Torna alla scheda').click();
  assert.equal(await page.locator('.privilegi .voce').count(), 25, 'al 20º livello tutti i privilegi sono in elenco');
  await page.waitForFunction(() => document.querySelector('.livello b')?.textContent === '20');
  await saved();
  await page.goto(at('gioco'));
  await page.reload();
  await page.getByText('Chierico, livello 20').waitFor();
  for (const p of PAGES) {
    await page.goto(at(p));
    await page.locator('h1').first().waitFor();
    await page.evaluate(() => { document.scrollingElement.scrollLeft = 50; });
    assert.equal(await page.evaluate(() => document.scrollingElement.scrollLeft), 0, `/${p} al 20º livello scorre di lato`);
    if (process.env.SHOTS) { await page.waitForTimeout(1300); await page.screenshot({ path: `${process.env.SHOTS}/l20-${size[0]}-${p.replace('/', '-') || 'home'}.png`, fullPage: p === 'gioco' }); }
  }
  // Duplicato vero: spende un uso, resta dopo il cambio di pagina, termina con la cura.
  await page.goto(at('grimorio/dominio'));
  await button('Invoca il duplicato').click();
  await page.getByText('Copia attiva per 1 minuto').waitFor();
  await page.goto(at('gioco'));
  await page.locator('.attivi').filter({ hasText: 'Duplicato' }).waitFor();
  await page.goto(at('grimorio/dominio'));
  await button('Termina e recupera 20 PF').click();
  await button('Invoca il duplicato').waitFor();
  await close();
}

/** Vecchi collegamenti, esportazione e ripristino, dati che nessuno tocca. */
async function data() {
  const { page, button, bar, pf, saved, close } = await open([1440, 900], { acceptDownloads: true });
  for (const [old, now] of [['p/vithangor/scheda/panoramica', 'gioco'], ['p/vithangor/scheda/magia', 'grimorio'], ['p/vithangor/scheda/inventario', 'inventario'], ['p/vithangor/scheda/storia', 'diario'], ['p/vithangor/scheda/caratteristiche', 'personaggio']]) {
    await page.goto(at(old));
    await page.locator(`.vista-${now}`).waitFor();
  }
  await page.goto(at('gioco'));
  await bar('Danni').click();
  await page.locator('.modal input').first().fill('4');
  await page.keyboard.press('Enter');
  await pf(8);
  await saved();
  await page.goto(at('personaggio'));
  await page.getByText('Copia di sicurezza', { exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), button(/Esporta/, false).click()]);
  const path = await file.path(), json = JSON.parse(readFileSync(path, 'utf8'));
  assert.ok(JSON.stringify(json).includes('Vithangor'));
  await page.goto(at('gioco'));
  await bar('Cure').click();
  await page.locator('.modal input').first().fill('4');
  await page.keyboard.press('Enter');
  await pf(12);
  page.once('dialog', (d) => d.accept());
  await page.goto(at('personaggio'));
  await page.locator('input[type=file]').setInputFiles({ name: 'scheda.json', mimeType: 'application/json', buffer: readFileSync(path) });
  await page.goto(at('gioco'));
  await pf(8);
  await close();
}

async function still() {
  const { page, close } = await open([1440, 900], { fresh: true, reducedMotion: 'reduce' });
  for (const p of PAGES) {
    await page.goto(at(p));
    await page.waitForTimeout(250);
    assert.equal(await page.locator('[data-reveal]:not([data-reveal=fatto])').count(), 0, `/${p}: con movimento ridotto i disegni ci sono subito`);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).length), 0);
  }
  await close();
}

/** Senza salvataggi si parte dal 3º livello; chi ha già una scheda conserva il suo. */
async function start() {
  for (const [fresh, level] of [[true, '3'], [false, '1']]) {
    const { page, close } = await open([390, 844], { fresh });
    await page.goto(at('personaggio'));
    await page.waitForFunction((l) => document.querySelector('.livello b')?.textContent === l, level);
    await page.goto(at('diario/identita'));
    await page.locator('#identita').getByText('un bavero alto lo copre fino al naso').waitFor();
    await close();
  }
}

const all = {
  ...Object.fromEntries(SIZES.map((s) => [`vista ${s.join('×')}`, () => look(s)])),
  'gioco 1440': () => play([1440, 900]), 'gioco 390': () => play([390, 844]), 'pagine 1440': () => pagesWork([1440, 900]), 'pagine 390': () => pagesWork([390, 844]),
  'strategie 1440': () => strategies([1440, 900]), 'strategie 390': () => strategies([390, 844]),
  critico: critical, 'livello 20, 1440': () => level20([1440, 900]), 'livello 20, 390': () => level20([390, 844]), dati: data, partenza: start, 'movimento ridotto': still,
};
const wanted = Object.entries(all).filter(([k]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(k));
let failed = 0;
async function worker() {
  for (let job; (job = wanted.shift());) {
    try { await job[1](); console.log('OK    ', job[0]); }
    catch (e) { failed++; console.log('ERRORE', job[0], e.message.slice(0, 2500)); }
  }
}
await Promise.all(Array.from({ length: Number(process.env.WORKERS ?? 4) }, worker));
await browser.close();
process.exitCode = failed ? 1 : 0;
