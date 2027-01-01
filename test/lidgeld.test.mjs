// Lidgeld (C64 tot C67, 0.104.0): wie ziet wat, wie mag wat, en wat telt als betaald.
//
// Alles loopt door de echte Worker, met het adres dat het scherm zelf gebruikt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { maakWorker } from '../src/index.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { epcTekst, ibanKlopt, mededeling, statusVan } from '../src/lib/lidgeld.js';
import { magMeekijken } from '../src/lib/meekijken.js';
import { lidgeldHtml } from '../public/js/schermen/lidgeld.js';

const IBAN = 'BE68 5390 0754 7034'; // het voorbeeldnummer uit de documentatie, van niemand
const ANDERE = 'BE71096123456769';
const vandaag = brusselDatum();

function zetKlaar({ aan = true } = {}) {
  const db = maakDb();
  const jaar = Number(vandaag.slice(0, 4));
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', '2026-2027', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'U14 A', 'U14 A', 1), ('T2', 'S', 'U16 B', 'U16 B', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('baas', 'Bo', 'Baas', 'baas@x.be', '1980-01-01'), ('fin', 'Finn', 'Kas', 'fin@x.be', '1980-01-01'), ('coach', 'Cas', 'Coach', 'coach@x.be', '1980-01-01'),
      ('mama', 'Mia', 'Mama', 'mama@x.be', '1980-01-01'), ('kind', 'Kim', 'Kind', 'kind@x.be', '${jaar - 12}-06-01'), ('groot', 'Gus', 'Groot', 'groot@x.be', '${jaar - 20}-06-01'),
      ('blanco', 'Bas', 'Blanco', 'blanco@x.be', NULL);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('fin', 'FINADM');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S'), ('kind', 'T2', 'S'), ('groot', 'T1', 'S'), ('blanco', 'T1', 'S');
    INSERT INTO lidgeld_bedragen (seizoen, team_guid, bedrag_cent) VALUES ('S', 'T1', 25000), ('S', 'T2', 30000);`);
  if (aan) db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('lidgeld_aan', '1'), ('lidgeld_rekening', '${IBAN.replace(/ /g, '')}'), ('lidgeld_begunstigde', 'Basket Voorbeeld')`);
  const worker = maakWorker();
  const env = { DB: db, ASSETS: { fetch: async () => new Response('app') } };
  const vraag = async (wie, pad, body) => {
    const r = await worker.fetch(new Request(`https://teamassist.clubassist.org${pad}`, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { cookie: koekje(db, `${wie}@x.be`), origin: 'https://teamassist.clubassist.org', 'content-type': 'application/json' },
    }), env, { waitUntil: (p) => p });
    return { status: r.status, body: await r.json() };
  };
  const lijst = async () => Object.fromEntries((await vraag('baas', '/api/admin/lidgeld')).body.leden.map((l) => [l.persoon_id, l]));
  const q = (sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
  return { db, vraag, lijst, q };
}

test('de mededeling heeft een geldig controlegetal, en elk nummer een ander', () => {
  for (const id of [0, 1, 54, 97, 12345]) {
    const c = mededeling(id).match(/^\+\+\+(\d{3})\/(\d{4})\/(\d{5})\+\+\+$/).slice(1).join('');
    assert.equal(Number(c.slice(0, 10)) % 97 || 97, Number(c.slice(10)));
  }
  assert.ok(Array.from({ length: 200 }, (_, i) => mededeling(i)).some((m) => m.endsWith('97+++')), 'rest nul wordt 97');
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => mededeling(i))).size, 200);
});

test('een tikfout in het rekeningnummer valt op', () => {
  assert.ok(ibanKlopt(IBAN));
  for (const fout of ['BE68 5390 0754 7035', 'BE86 5390 0754 7034', 'BE68 5390 0754 703', '', null, '539-0075470-34']) assert.ok(!ibanKlopt(fout), fout);
});

test('de QR-tekst volgt de Europese standaard, regel per regel', () => {
  assert.deepEqual(epcTekst({ begunstigde: ' Basket  Voorbeeld ', iban: IBAN, cent: 25005, mededeling: mededeling(1) }).split('\n'),
    ['BCD', '002', '1', 'SCT', '', 'Basket Voorbeeld', 'BE68539007547034', 'EUR250.05', '', mededeling(1)]);
});

test('elke stand', () => {
  assert.deepEqual([[null, 0], [0, 0], [100, 0], [100, 50], [100, 100], [100, 101]].map(([b, c]) => statusVan(b, c)), ['geen', 'niets', 'open', 'deels', 'betaald', 'teveel']);
});

test('standaard uit: niemand ziet het, en het menu toont het niet', async () => {
  const k = zetKlaar({ aan: false });
  assert.deepEqual((await k.vraag('mama', '/api/lidgeld')).body, { aan: false, leden: [] });
  assert.equal((await k.vraag('mama', '/api/mij')).body.lidgeld, false);
  const beheer = (await k.vraag('fin', '/api/admin/lidgeld')).body;
  assert.equal(beheer.aan, false);
  assert.equal(beheer.proefcode, null);
  assert.equal(beheer.leden.length, 3, 'klaarzetten kan al');
});

test('een ouder ziet zijn kind, een volwassene zichzelf, en niemand anders iets', async () => {
  const k = zetKlaar();
  const namen = async (wie) => (await k.vraag(wie, '/api/lidgeld')).body.leden.map((l) => l.naam);
  assert.deepEqual(await namen('mama'), ['Kim Kind']);
  assert.deepEqual(await namen('groot'), ['Gus Groot']);
  for (const wie of ['kind', 'blanco', 'coach', 'baas']) assert.deepEqual(await namen(wie), [], wie);
  for (const [wie, ja] of [['mama', true], ['groot', true], ['kind', false], ['blanco', false], ['coach', false], ['baas', false]]) {
    assert.equal((await k.vraag(wie, '/api/mij')).body.lidgeld, ja, wie);
  }
  const [l] = (await k.vraag('mama', '/api/lidgeld')).body.leden;
  assert.equal(l.bedrag_cent, 30000, 'twee ploegen: het hoogste bedrag, één keer');
  assert.match(l.qr, /\nEUR300\.00\n/);
  assert.ok(l.qr.endsWith(l.mededeling));
});

test('enkel de clubbeheerder en de financieel beheerder', async () => {
  const k = zetKlaar();
  for (const wie of ['coach', 'mama', 'groot']) {
    assert.equal((await k.vraag(wie, '/api/admin/lidgeld')).status, 403, wie);
    for (const pad of ['instellen', 'bedragen', 'lid', 'betaald', 'betaling-weg']) assert.equal((await k.vraag(wie, `/api/admin/lidgeld/${pad}`, { id: 1 })).status, 403, `${wie} ${pad}`);
  }
  for (const wie of ['baas', 'fin']) assert.equal((await k.vraag(wie, '/api/admin/lidgeld')).status, 200, wie);
});

test('een platformbeheerder die meekijkt, ziet niet wie betaalde', () => {
  for (const pad of ['/api/lidgeld', '/api/admin/lidgeld']) assert.ok(!magMeekijken('GET', pad), pad);
});

test('aanzetten kan pas met een rekening, een naam en een bedrag', async () => {
  const k = zetKlaar({ aan: false });
  const zet = (o) => k.vraag('fin', '/api/admin/lidgeld/instellen', { aan: true, iban: IBAN, begunstigde: 'Basket Voorbeeld', ...o });
  assert.equal((await zet({ iban: 'BE68 5390 0754 7035' })).status, 400);
  assert.equal((await zet({ iban: '' })).status, 400);
  assert.equal((await zet({ begunstigde: '  ' })).status, 400);
  k.db._sqlite.exec('DELETE FROM lidgeld_bedragen');
  assert.equal((await zet()).status, 400);
  assert.equal((await k.vraag('mama', '/api/lidgeld')).body.aan, false);
  await k.vraag('fin', '/api/admin/lidgeld/bedragen', { bedragen: [{ team_guid: 'T1', cent: 10000 }] });
  assert.equal((await zet()).status, 200);
  assert.equal((await k.vraag('mama', '/api/lidgeld')).body.leden[0].bedrag_cent, 10000);
});

test('een andere rekening: elke beheerder krijgt bericht, zonder het nummer', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', 'normaal') ON CONFLICT (sleutel) DO UPDATE SET waarde = 'normaal'`);
  const echt = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id: 'x', data: [] });
  try { assert.equal((await k.vraag('fin', '/api/admin/lidgeld/instellen', { aan: true, iban: ANDERE, begunstigde: 'Iemand Anders' })).status, 200); } finally { globalThis.fetch = echt; }
  const berichten = k.q(`SELECT persoon_id, inhoud FROM berichten ORDER BY persoon_id`);
  assert.deepEqual(berichten.map((b) => b.persoon_id), ['baas', 'fin']);
  assert.ok(berichten.every((b) => /Finn Kas/.test(b.inhoud) && !/BE71|0961/.test(b.inhoud)));
});

test('betalen: deels, de rest, te veel, en een vergissing weg', async () => {
  const k = zetKlaar();
  const betaal = (o) => k.vraag('fin', '/api/admin/lidgeld/betaald', { bron: 'manueel', betalingen: [{ datum: vandaag, ...o }] });
  const { id } = (await k.lijst()).groot;
  assert.deepEqual((await betaal({ id, cent: 10000, al: 0 })).body, { aantal: 1, overgeslagen: 0 });
  let l = (await k.vraag('groot', '/api/lidgeld')).body.leden[0];
  assert.deepEqual([l.status, l.open_cent], ['deels', 15000]);
  assert.match(l.qr, /\nEUR150\.00\n/, 'de code vraagt enkel wat nog open staat');
  assert.deepEqual((await betaal({ id, cent: 15000, al: 0 })).body, { aantal: 0, overgeslagen: 1 }, 'een oud scherm of een dubbele tik telt niet');
  await betaal({ id, cent: 15000, al: 10000 });
  l = (await k.vraag('groot', '/api/lidgeld')).body.leden[0];
  assert.deepEqual([l.status, l.qr], ['betaald', null]);
  await betaal({ id, cent: 100, al: 25000 });
  const nu = (await k.lijst()).groot;
  assert.equal(nu.status, 'teveel');
  assert.equal((await k.vraag('fin', '/api/admin/lidgeld/betaling-weg', { id: nu.betalingen.at(-1).id })).status, 200);
  assert.equal((await k.lijst()).groot.status, 'betaald');
});

test('wat niet kan als betaling', async () => {
  const k = zetKlaar();
  const { id } = (await k.lijst()).groot;
  const goed = { id, cent: 100, al: 0, datum: vandaag };
  for (const fout of [{ cent: 0 }, { cent: -5 }, { cent: 1.5 }, { cent: '100' }, { datum: plusDagen(vandaag, 5) }, { datum: '2026-02-31' }, { datum: '2010-01-01' }, { al: undefined }, { kenmerk: 'a'.repeat(32) }]) {
    assert.equal((await k.vraag('fin', '/api/admin/lidgeld/betaald', { bron: 'manueel', betalingen: [{ ...goed, ...fout }] })).status, 400, JSON.stringify(fout));
  }
  assert.equal((await k.vraag('fin', '/api/admin/lidgeld/betaald', { bron: 'bank', betalingen: [goed] })).status, 400, 'uit de bank moet er een kenmerk zijn');
  assert.deepEqual(k.q('SELECT * FROM lidgeld_betalingen'), []);
});

test('dezelfde bankverrichting telt maar één keer, en er komt niets van de betaler in de databank', async () => {
  const k = zetKlaar();
  const { id } = (await k.lijst()).groot;
  const bank = (al) => k.vraag('fin', '/api/admin/lidgeld/betaald', { bron: 'bank', betalingen: [{ id, cent: 100, al, datum: vandaag, kenmerk: 'a'.repeat(32), naam: 'Oma Betaalt', rekening: 'BE00' }] });
  assert.equal((await bank(0)).body.aantal, 1);
  assert.equal((await bank(100)).body.aantal, 0);
  const alles = JSON.stringify(k.q('SELECT * FROM lidgeld_betalingen')) + JSON.stringify(k.q('SELECT * FROM logboek'));
  assert.doesNotMatch(alles, /Oma|BE00/);
});

test('een eigen bedrag wint van dat van de ploeg, ook nul, en de reden wordt niet bewaard', async () => {
  const k = zetKlaar();
  const { id, mededeling: m } = (await k.lijst()).groot;
  const zet = (cent) => k.vraag('fin', '/api/admin/lidgeld/lid', { id, cent });
  await zet(5000);
  let nu = (await k.lijst()).groot;
  assert.deepEqual([nu.bedrag_cent, nu.eigen, nu.mededeling], [5000, true, m], 'de mededeling blijft dezelfde');
  await zet(0);
  assert.equal((await k.vraag('groot', '/api/lidgeld')).body.leden[0].status, 'niets');
  await zet(null);
  nu = (await k.lijst()).groot;
  assert.deepEqual([nu.bedrag_cent, nu.eigen], [25000, false]);
  assert.equal((await zet(-1)).status, 400);
});

test('de lijst zegt wie zijn lidgeld niet kan zien', async () => {
  const l = await zetKlaar().lijst();
  assert.deepEqual([l.kind.ziet, l.groot.ziet, l.blanco.ziet], ['ouder', 'zelf', 'niemand']);
  assert.ok(!('geboortedatum' in l.groot));
});

test('weg uit de ploeg: wie niets betaalde, valt weg uit de lijst; wie betaalde, blijft', async () => {
  const k = zetKlaar();
  const l = await k.lijst();
  await k.vraag('fin', '/api/admin/lidgeld/betaald', { bron: 'manueel', betalingen: [{ id: l.groot.id, cent: 100, al: 0, datum: vandaag }] });
  k.db._sqlite.exec(`DELETE FROM team_spelers WHERE persoon_id IN ('groot', 'blanco')`);
  assert.deepEqual(Object.keys(await k.lijst()).sort(), ['groot', 'kind']);
});

test('het scherm van een ouder: code, gegevens om te kopiëren, en na betalen geen code meer', () => {
  const basis = { naam: 'Kim <b>', ploegen: 'U14 A', bedrag_cent: 25000, betaald_cent: 0, open_cent: 25000, status: 'open', mededeling: mededeling(1), betalingen: [], qr: epcTekst({ begunstigde: 'B', iban: IBAN, cent: 25000, mededeling: mededeling(1) }) };
  const toon = (o) => lidgeldHtml({ aan: true, seizoen: '2026-2027', begunstigde: 'Basket', iban: IBAN, leden: [{ ...basis, ...o }] });
  const open = toon();
  assert.match(open, /<svg class="qr"/);
  assert.match(open, /data-lidgeldkopie="BE68539007547034"/);
  assert.match(open, /data-lidgeldkopie="250,00"/);
  assert.ok(open.includes(`data-lidgeldkopie="${mededeling(1)}"`));
  assert.ok(open.includes('Kim &lt;b&gt;'));
  const klaar = toon({ status: 'betaald', open_cent: 0, betaald_cent: 25000, qr: null, betalingen: [{ datum: '2027-01-02', cent: 25000 }] });
  assert.doesNotMatch(klaar, /<svg|BE68/);
  assert.match(klaar, /02\/01\/2027: € 250,00/);
  assert.match(lidgeldHtml({ aan: false, leden: [] }), /geen lidgeld om te tonen/);
});

test('S109: het SQL-bestand zet Regio uit bij wie ze aanzette, en raakt niemand anders', () => {
  const sql = readFileSync(new URL('../migratie-0.104.0.sql', import.meta.url), 'utf8');
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, verborgen_tabs) VALUES ('nooit', 'a', 'a', NULL), ('aan', 'b', 'b', '[]'), ('ander', 'c', 'c', '["mijnclub"]'), ('uit', 'd', 'd', '["regio"]')`);
  db._sqlite.exec(sql);
  assert.deepEqual(db._sqlite.prepare(`SELECT id, verborgen_tabs AS v FROM personen ORDER BY id`).all().map((r) => [r.id, r.v]),
    [['aan', '["regio"]'], ['ander', '["mijnclub","regio"]'], ['nooit', null], ['uit', '["regio"]']]);
});
