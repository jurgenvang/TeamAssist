// De privacyverklaring (0.65.0): ze zegt wat de app doet, en komt niet naar
// buiten voor ze nagelezen is.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bouwRechten } from '../src/lib/rechten.js';
import { maakDb } from './d1.mjs';
import worker, { ROUTES } from '../src/index.js';
import { GROEPEN } from '../src/lib/inzage.js';
import { WAT_EN_WAAROM, privacyVan } from '../src/lib/privacy.js';
import { privacyOntwerp } from '../src/routes/privacy.js';
import { instellingBewaren } from '../src/routes/admin/instellingen.js';
import { bouwOpgave } from '../src/lib/aanwezigheidregels.js';
import { welkomTekst } from '../src/lib/welkom.js';
import { verklaringHtml } from '../public/js/privacy-tekst.js';
import { privacyStand } from '../public/js/schermen/privacy.js';
import { REDENEN } from '../public/js/schermen/gezin.js';

const ADMINRECHTEN = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const zet = (db, sleutel, waarde) => instellingBewaren({ db, rechten: ADMINRECHTEN, persoon: { id: 'p' }, request: new Request('https://localhost', { method: 'POST', body: JSON.stringify({ sleutel, waarde }) }) });
const publiek = async (db, pad) => (await worker.fetch(new Request(`https://localhost${pad}`), { DB: db })).json();

test('een ontwerp komt niet naar buiten; gepubliceerd kan iedereen ze lezen', async () => {
  const db = maakDb();
  assert.deepEqual(await publiek(db, '/api/privacy'), { gepubliceerd: false });
  assert.equal((await publiek(db, '/api/branding')).privacy, false);
  assert.ok((await (await privacyOntwerp({ db })).json()).delen.length > 5, 'een beheerder leest het ontwerp wel');
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/privacy').recht, 'systeem.beheren');

  assert.equal((await zet(db, 'privacy_gepubliceerd', true)).status, 400, 'niet zonder contactadres');
  for (const w of ['geen adres', 'x@y']) assert.equal((await zet(db, 'privacy_contact', w)).status, 400, w);
  assert.equal((await zet(db, 'privacy_contact', 'privacy@club.be')).status, 200);
  assert.deepEqual(await publiek(db, '/api/privacy'), { gepubliceerd: false }, 'een adres alleen publiceert niets');
  assert.equal((await publiek(db, '/api/branding')).privacy, false, 'en dan ook geen link');
  assert.equal((await zet(db, 'privacy_gepubliceerd', true)).status, 200);
  assert.equal((await zet(db, 'privacy_contact', '')).status, 400, 'het adres kan dan niet meer weg');

  const p = await publiek(db, '/api/privacy');
  assert.equal(p.gepubliceerd, true);
  assert.match(p.sinds, /^\d{4}-\d\d-\d\d$/);
  assert.match(JSON.stringify(p), /privacy@club\.be/);
  const branding = await publiek(db, '/api/branding');
  assert.equal(branding.privacy, true);
  assert.doesNotMatch(JSON.stringify(branding), /privacy@club/);
  // Buiten het scherm om leeggemaakt: dan liever niets dan een verklaring zonder adres.
  db._sqlite.exec(`UPDATE instellingen SET waarde = '' WHERE sleutel = 'privacy_contact'`);
  assert.equal((await publiek(db, '/api/privacy')).gepubliceerd, false);
  assert.equal((await publiek(db, '/api/branding')).privacy, false);
  assert.equal((await zet(db, 'privacy_gepubliceerd', false)).status, 200);
});

test('elke soort gegevens staat erin, met dezelfde termijn als bij Wat bewaren we?', async () => {
  assert.deepEqual(Object.keys(WAT_EN_WAAROM).sort(), GROEPEN.map((g) => g.naam).sort());
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('opkuis_vorig_seizoen', '09-15'), ('privacy_zetel', 'vzw Bears, Straat 1')`);
  const p = await privacyVan(db);
  const tekst = JSON.stringify(p);
  assert.equal(p.gegevens.length, GROEPEN.length);
  assert.doesNotMatch(tekst, /\{opkuis\}|undefined|1 augustus/);
  assert.match(p.gegevens.find((g) => g.naam === 'Aanwezigheden').hoelang, /15 september/);
  assert.match(JSON.stringify(p.delen), /op 15 september na het seizoen/);
  assert.match(tekst, /vzw Bears, Straat 1, beslist/);
  assert.match(tekst, /tot 30 dagen na de laatste poging/);
  assert.match(tekst, /fluit, met enkel de initialen/);
  db._sqlite.exec(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('extern_namen', 'volledig')`);
  assert.match(JSON.stringify(await privacyVan(db)), /fluit, met de volledige naam/);
});

test('wat de verklaring belooft, doet de app ook', async () => {
  // Je gezondheid hoef je niet te zeggen.
  assert.equal(bouwOpgave({ status: 'afwezig', reden: 'ander', doorPersoonId: 'p' }).opgave_toelichting, null);
  const tekst = JSON.stringify(await privacyVan(maakDb()));
  assert.ok(tekst.includes(`„${REDENEN.ander}”`));
  // De ondersteuners: elke externe dienst waar de app gegevens heen stuurt.
  for (const naam of ['Cloudflare', 'Resend', 'Apple', 'Google', 'Mozilla', 'Gegevensbeschermingsautoriteit']) assert.ok(tekst.includes(naam), naam);
  assert.doesNotMatch(tekst, /Supabase/);
  assert.match(JSON.stringify(await privacyVan(maakDb(), { SUPABASE_URL: 'https://localhost' })), /Supabase: daar liep het aanmelden vroeger/);
  assert.ok(lees('public/index.html').includes('Mijn gegevens'));
});

test('de links staan er pas als er iets te lezen valt', () => {
  const links = [...lees('public/index.html').matchAll(/<a [^>]*href="\/privacy\.html"[^>]*>/g)].map((m) => m[0]);
  assert.equal(links.length, 2);
  for (const l of links) assert.match(l, /data-privacylink hidden/);
  assert.match(lees('public/js/huisstijl.js'), /\[data-privacylink\]'\)\) link\.hidden = !gegevens\.privacy;/);
  const k = { voornaam: 'A', email: 'a@x.be' };
  assert.match(welkomTekst(k, { adres: 'https://app', privacy: true }), /https:\/\/app\/privacy\.html/);
  assert.doesNotMatch(welkomTekst(k, { adres: 'https://app' }), /privacy/);
});

test('het scherm ontsmet, en zegt wat er nog moet gebeuren', () => {
  const html = verklaringHtml({ delen: [{ titel: '<i>', tekst: ['<b>'], lijst: ['<u>'], slot: ['<s>'], gegevens: true }], gegevens: [{ naam: '<b>', wat: '<b>', waarom: '<b>', wie: '<b>', hoelang: '<b>' }], sinds: '2027-01-02' });
  assert.doesNotMatch(html, /<[ibus]>/);
  assert.match(html, /Geldt sinds 2 januari 2027/);
  assert.match(privacyStand({ gepubliceerd: false, contact: '' }), /contactadres/);
  assert.doesNotMatch(privacyStand({ gepubliceerd: false, contact: 'x@x.be' }), /contactadres/);
  assert.match(privacyStand({ gepubliceerd: true }), /iedereen/);
});
