// Het openen van de app op een traag netwerk (0.76.1).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bestanden, metBestanden, metLijst, metVersie, modules } from '../tools/genereer-preload.mjs';

const lees = (pad) => readFileSync(new URL(`../public/${pad}`, import.meta.url), 'utf8');
const html = lees('index.html');
const app = lees('js/app.js');

test('index.html noemt elke module vooraf (anders: node tools/genereer-preload.mjs)', () => {
  assert.ok(modules().length > 30 && modules().includes('/js/schermen/agenda.js') && modules().includes('/js/contact.js'));
  // Wat enkel een coach of beheerder nodig heeft, laadt pas als hij het opent (werk.js, 0.93.0).
  assert.ok(!modules().includes('/js/schermen/rollen.js') && !modules().includes('/js/werk.js'));
  assert.equal(metLijst(html), html);
  assert.match(html, /<link rel="modulepreload" href="\/js\/api\.js">/);
});

test('sw.js kent elk bestand met zijn controlegetal (anders: node tools/genereer-preload.mjs)', () => {
  assert.equal(metVersie(html), html);
  assert.equal(metBestanden(lees('sw.js')), lees('sw.js'));
  const lijst = Object.keys(bestanden());
  for (const m of ['/', '/stijl.css', '/js/werk.js', '/js/schermen/rollen.js', ...modules()]) assert.ok(lijst.includes(m), m);
  assert.ok(!lijst.some((p) => p.includes('sw.js') || p.endsWith('.html')));
});

test('het icoon staat vooraan en op de vaste plaats, want iOS tekent anders een letter (0.95.2)', () => {
  assert.ok(html.indexOf('rel="apple-touch-icon"') > 0 && html.indexOf('rel="apple-touch-icon"') < html.indexOf('rel="stylesheet"'));
  const bytes = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url));
  for (const p of ['apple-touch-icon.png', 'apple-touch-icon-precomposed.png']) assert.deepEqual(bytes(p), bytes('icoon/apple-touch-icon.png'));
});

test("'Bezig met laden' staat er zonder script, en de uitleg komt uit de stijl", () => {
  const blok = html.match(/<section id="laden"[^>]*>[\s\S]*?<\/section>/)[0];
  assert.ok(!/<section id="laden"[^>]*hidden/.test(blok));
  assert.match(blok, /Bezig met laden/);
  assert.match(blok, /<a href="\/">Opnieuw proberen/);
  assert.match(lees('stijl.css'), /\.laden-traag \{ visibility: hidden; animation: laden-toon 0s 8s forwards; \}/);
});

test('het verdwijnt bij elk eerste scherm, en een fout bij het openen staat er', () => {
  assert.match(app, /function toonAanmelden\(\) \{\s*klaarMetLaden\(\);/);
  assert.match(app, /if \(uitkomst\.status === 200\) klaarMetLaden\(\);/);
  assert.match(app, /start\(\)\.catch\(/);
});
