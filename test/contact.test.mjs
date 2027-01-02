// Telefoon en adres in één vorm, en het scherm Rollen (0.76.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { koekje } from './aanmelden.mjs';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { belLink, maakGelijk, plaatsnaam, telefoon } from '../public/js/contact.js';
import { koppelContactvelden } from '../public/js/contactvelden.js';
import { internationaal } from '../public/js/officials-hulp.js';
import { gelijkHtml } from '../public/js/schermen/personen.js';
import { rollenHtml, VOLGORDE } from '../public/js/schermen/rollen.js';
import { ROLUITLEG } from '../public/js/hulp.js';
import { klaarmaken, pasPersoonAan } from '../src/lib/persoonwijzigen.js';
import { maakSjabloonplan } from '../src/lib/sjabloonplan.js';
import { contactGelijkzetten } from '../src/routes/admin/contact.js';
import { persoonNieuw } from '../src/routes/admin/persoon.js';
import { rollenTonen } from '../src/routes/admin/rollen.js';

test('elke schrijfwijze van een Belgisch nummer geeft dezelfde vorm', () => {
  for (const t of ['0470123456', '0470/12.34.56', '0470 12 34 56', '+32470123456', '0032 470 12 34 56', '+32 (0)470 12 34 56', '+320470123456', '470123456', '32470123456', ' 0470-12-34-56 ']) {
    assert.equal(telefoon(t).waarde, '+32 470 12 34 56', t);
  }
  assert.equal(telefoon('016 12 34 56').waarde, '+32 16 12 34 56');
  assert.equal(telefoon('02/123.45.67').waarde, '+32 2 123 45 67');
  assert.equal(telefoon('04 123 45 67').waarde, '+32 4 123 45 67', 'Luik begint ook met een 4');
});

test('een buitenlands nummer houdt zijn landnummer, en een tweede keer verandert er niets', () => {
  assert.equal(telefoon('+31 6 1234 5678').waarde, '+31 612345678');
  assert.equal(telefoon('+31 (0)6 1234 5678').waarde, '+31 612345678');
  assert.equal(telefoon('0033 6 12 34 56 78').waarde, '+33 612345678');
  assert.equal(telefoon('+1 (212) 555-0100').waarde, '+1 2125550100');
  assert.equal(telefoon('+352 621 123 456').waarde, '+352 621123456');
  for (const t of ['+32 470 12 34 56', '+32 2 123 45 67', '+31 612345678', '+352 621123456']) assert.equal(telefoon(t).waarde, t);
});

test('wat geen nummer is, wordt niet geraden', () => {
  for (const t of ['0470', '0470 12 34 5', '0470 12 34 56 78', '123456789', 'geen', '0470123456 (mama)', '0470123456 of 0471123456', '+32 440 12 34 56', '+31 12', '+0123456789', '+1234567890123456']) {
    assert.match(telefoon(t).fout ?? '', /\+32 470 12 34 56/, t);
  }
  assert.deepEqual([telefoon(''), telefoon('  '), telefoon(null)], [{ waarde: null }, { waarde: null }, { waarde: null }]);
});

test('bellen en WhatsApp werken met de vaste vorm', () => {
  assert.equal(belLink('+32 470 12 34 56'), 'tel:+32470123456');
  assert.equal(internationaal('+32 470 12 34 56'), '32470123456');
});

test('hoofdletters: enkel wie niet koos, krijgt ze van de app', () => {
  const paren = { LEUVEN: 'Leuven', 'sint-martens-latem': 'Sint-Martens-Latem', 'HEIST-OP-DEN-BERG': 'Heist-op-den-Berg', "'s-gravenwezel": "'s-Gravenwezel", 'De Smet de Naeyerlaan': 'De Smet de Naeyerlaan', '  Grote   Markt ': 'Grote Markt', 'école': 'École', 'de lange laan': 'De Lange Laan', '': null };
  for (const [in_, uit] of Object.entries(paren)) assert.equal(plaatsnaam(in_), uit, in_);
});

const adres = (velden, bestaand) => maakGelijk(velden, bestaand).velden;

test('straat, nummer en bus komen elk in hun eigen vak', () => {
  assert.deepEqual(adres({ straat: 'kerkstraat 5 bus 2' }), { straat: 'Kerkstraat', nummer: '5', bus: '2' });
  assert.deepEqual(adres({ straat: 'Kerkstraat 12 a', nummer: null }), { straat: 'Kerkstraat', nummer: '12A' });
  assert.deepEqual(adres({ straat: 'KERKSTRAAT 5 bus 2' }), { straat: 'Kerkstraat', nummer: '5', bus: '2' });
  assert.deepEqual(adres({ straat: 'Kerkstraat, 12' }), { straat: 'Kerkstraat', nummer: '12' });
  assert.deepEqual(adres({ nummer: '12 b bus 3a' }), { nummer: '12B', bus: '3A' });
  assert.deepEqual(adres({ bus: 'Bus 4' }), { bus: '4' });
  assert.deepEqual(adres({ straat: 'Laan 1945' }), { straat: 'Laan 1945' }, 'een jaartal hoort bij de naam');
  assert.deepEqual(adres({ nummer: '12/14' }), { nummer: '12/14' }, 'dat kunnen twee huizen zijn');
  assert.deepEqual(adres({ straat: 'Kerkstraat 5', nummer: '7' }), { straat: 'Kerkstraat 5', nummer: '7' }, 'er staat al een nummer');
  assert.deepEqual(adres({ straat: 'Kerkstraat 5' }, { nummer: '7' }), { straat: 'Kerkstraat 5' });
  assert.deepEqual(adres({ straat: 'Kerkstraat 5 bus 2' }, { bus: '9' }), { straat: 'Kerkstraat 5 bus 2' });
  assert.deepEqual(adres({ nummer: '5 bus 2' }, { bus: '9' }), { nummer: '5 bus 2' });
});

test('postcode: vier cijfers, of een buitenlandse', () => {
  for (const [t, uit] of [['3000', '3000'], ['B-3000', '3000'], ['b 3000', '3000'], ['1234ab', '1234 AB'], ['59000', '59000'], ['sw1a 1aa', 'SW1A 1AA'], ['L-1234', 'L-1234'], ['', null]]) assert.equal(adres({ postcode: t }).postcode, uit, t);
  for (const t of ['300', '0123', 'Leuven', '3000 Leuven']) assert.equal(maakGelijk({ postcode: t }).fouten[0]?.veld, 'postcode', t);
});

test('een oud nummer dat niet klopt, houdt een andere wijziging niet tegen', async () => {
  const bestaand = { tel_gsm: 'mama 0470', straat: 'X' };
  assert.deepEqual(maakGelijk({ tel_gsm: 'mama 0470', straat: 'Y' }, bestaand), { velden: { tel_gsm: 'mama 0470', straat: 'Y' }, fouten: [] });
  assert.equal(klaarmaken({ tel_gsm: 'papa 0470' }, bestaand).fouten.length, 1);
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, tel_gsm) VALUES ('a', 'An', 'A', '0470123456')`);
  assert.match((await pasPersoonAan(db, 'a', { tel_gsm: '0470' })).fout, /geen telefoonnummer/);
  await pasPersoonAan(db, 'a', { straat: 'KERKSTRAAT 5', postcode: 'b-3000' });
  assert.deepEqual({ ...db._sqlite.prepare('SELECT tel_gsm, straat, nummer, postcode FROM personen').get() }, { tel_gsm: '0470123456', straat: 'Kerkstraat', nummer: '5', postcode: '3000' });
});

test('het sjabloon: dezelfde nummers anders getypt zijn geen wijziging, een fout nummer is een rijfout', () => {
  const speler = { id: 'p1', voornaam: 'Kim', achternaam: 'K', tel_gsm: '+32 470 12 34 56', geboortedatum: null, email: null };
  const plan = (tel_gsm) => maakSjabloonplan([{ id: 'p1', voornaam: 'Kim', achternaam: 'K', tel_gsm }], [speler], [], []);
  assert.equal(plan('470123456').spelerwijzigingen.length, 0);
  assert.equal(plan('0471/12.34.56').spelerwijzigingen.length, 1);
  assert.match(plan('0471').rijfouten[0].reden, /geen telefoonnummer/);
});

test('een nieuwe persoon krijgt de vaste vorm, of een duidelijke fout', async () => {
  const db = maakDb();
  const maak = async (tel_gsm, voornaam) => (await persoonNieuw({ db, persoon: { id: 'baas' }, seizoen: { code: 'S' }, request: new Request('https://x', { method: 'POST', body: JSON.stringify({ voornaam, achternaam: 'B', email: `${voornaam}@X.be`, tel_gsm }) }) })).json();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'Bea', 'Baas')`);
  assert.match((await maak('0470', 'an')).fout, /geen telefoonnummer/);
  const { id } = await maak('0470/12 34 56', 'An');
  assert.deepEqual({ ...db._sqlite.prepare('SELECT tel_gsm, email FROM personen WHERE id = ?').get(id) }, { tel_gsm: '+32 470 12 34 56', email: 'an@x.be' });
});

test('gelijkzetten: eerst een droogloop, en wat niet te lezen is blijft staan', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, tel_gsm, straat, gemeente, is_testpersoon) VALUES
    ('a', 'An', 'A', '0470123456', 'KERKSTRAAT 5', NULL, 0), ('b', 'Bo', '<b>', 'mama 0470', NULL, 'LEUVEN', 0),
    ('c', 'Cis', 'C', '+32 470 12 34 56', NULL, NULL, 0), ('t', 'Test', 'T', '0470123456', NULL, NULL, 1), ('baas', 'Bea', 'Baas', NULL, NULL, NULL, 0)`);
  const vraag = async (q = '') => (await contactGelijkzetten({ db, persoon: { id: 'baas' }, request: new Request(`https://x/${q}`, { method: 'POST' }) })).json();
  const alles = () => JSON.stringify(db._sqlite.prepare('SELECT id, tel_gsm, straat, nummer, gemeente FROM personen ORDER BY id').all());
  const voor = alles();
  const droog = await vraag();
  assert.equal(alles(), voor, 'een droogloop schrijft niets');
  assert.deepEqual([droog.droogloop, droog.wijzigen.map((p) => p.id), droog.nakijken.map((p) => p.id)], [true, ['b', 'a'], ['b']]);
  assert.deepEqual([droog.wijzigen[1].was, droog.wijzigen[1].wordt], ['0470123456 · KERKSTRAAT 5', '+32 470 12 34 56 · Kerkstraat · 5']);
  const html = gelijkHtml(droog);
  assert.ok(html.includes('&lt;b&gt;') && !html.includes('<b>'));

  await vraag('?uitvoeren=1');
  const rij = (id) => ({ ...db._sqlite.prepare('SELECT tel_gsm, straat, nummer, gemeente FROM personen WHERE id = ?').get(id) });
  assert.deepEqual(rij('a'), { tel_gsm: '+32 470 12 34 56', straat: 'Kerkstraat', nummer: '5', gemeente: null });
  assert.deepEqual(rij('b'), { tel_gsm: 'mama 0470', straat: null, nummer: null, gemeente: 'Leuven' });
  assert.equal(rij('t').tel_gsm, '0470123456');
  const log = db._sqlite.prepare(`SELECT wie, details FROM logboek WHERE wat = 'telefoons en adressen gelijkgezet'`).all().map((r) => ({ ...r }));
  assert.deepEqual(log, [{ wie: 'baas', details: '2 personen' }], 'geen namen of nummers');
  const na = await vraag('?uitvoeren=1');
  assert.deepEqual([na.wijzigen.length, na.nakijken.length], [0, 1]);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'telefoons en adressen gelijkgezet'`).get().n, 1);
});

/** Een formulier met net genoeg DOM voor koppelContactvelden. */
function vakken(waarden) {
  const luister = {};
  const alle = Object.entries(waarden).map(([name, value]) => ({
    name, value, defaultValue: value, fout: '', gemeld: 0,
    setCustomValidity(t) { this.fout = t; }, checkValidity() { return !this.fout; }, reportValidity() { this.gemeld += 1; },
  }));
  koppelContactvelden({ addEventListener: (s, f) => { luister[s] = f; }, querySelectorAll: () => alle }, (v) => v.name);
  const v = Object.fromEntries(alle.map((x) => [x.name, x]));
  return { v, typ: (naam, t) => { v[naam].value = t; luister.input({ target: v[naam] }); luister.change({ target: v[naam] }); } };
}

test('het veld toont meteen wat er bewaard wordt, en een fout bij het vak zelf', () => {
  const { v, typ } = vakken({ voornaam: 'kim', tel_gsm: 'oud nummer', gemeente: 'LEUVEN', straat: '', nummer: '' });
  typ('voornaam', 'Kim');
  assert.equal(v.gemeente.value, 'LEUVEN', 'een ander vak raakt het adres niet');
  typ('straat', 'kerkstraat 5');
  assert.deepEqual([v.straat.value, v.nummer.value, v.tel_gsm.value, v.tel_gsm.fout], ['Kerkstraat', '5', 'oud nummer', ''], 'het oude nummer houdt niets tegen');
  typ('tel_gsm', '0470');
  assert.match(v.tel_gsm.fout, /geen telefoonnummer/);
  assert.deepEqual([v.tel_gsm.value, v.tel_gsm.gemeld], ['0470', 1], 'wat iemand typte, blijft staan');
  typ('tel_gsm', '0470123456');
  assert.deepEqual([v.tel_gsm.value, v.tel_gsm.fout], ['+32 470 12 34 56', '']);
  typ('voornaam', 'KIM');
  assert.equal(v.voornaam.value, 'KIM', 'een naam blijft zoals getypt');
});

test('Medewerkers met extra rechten: wie dit seizoen welke rol heeft, met uitleg, en de namen als tekst', async () => {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1), ('OUD', 'Vorig', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', 'S', 'Club U12 A', 'U12 A'), ('T2', 'S', 'Club U14 A', NULL), ('T1', 'OUD', 'Oud', 'Oud');
    INSERT INTO personen (id, voornaam, achternaam, actief, is_testpersoon) VALUES
      ('baas', 'Bea', 'Baas', 1, 0), ('co', 'Cas', '<b>Coach', 1, 0), ('weg', 'Wim', 'Weg', 0, 0), ('test', 'Test', 'Persoon', 1, 1), ('kind', 'Kim', 'Kind', 1, 0), ('exkind', 'Ex', 'Kind', 1, 0), ('mama', 'Mia', 'Mama', 1, 0);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron) VALUES ('co', 'COACH', 'T1', 'S', 'vbl'), ('co', 'COACH', 'T2', 'S', 'club'), ('mama', 'COACH', 'T1', 'OUD', 'club');
    INSERT INTO rollen (persoon_id, rol, bron) VALUES ('baas', 'ADMIN', 'club'), ('weg', 'ADMIN', 'club'), ('test', 'ADMIN', 'club');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bij_bond, bron) VALUES ('kind', 'T1', 'S', 1, 'vbl'), ('kind', 'T2', 'S', 1, 'vbl'), ('exkind', 'T1', 'S', 0, 'vbl'), ('weg', 'T1', 'S', 1, 'vbl'), ('mama', 'T1', 'OUD', 1, 'vbl');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind'), ('mama', 'exkind'), ('baas', 'weg'), ('weg', 'kind');
  `);
  const uit = await (await rollenTonen({ db, seizoen: { code: 'S' }, persoon: { id: 'baas' } })).json();
  assert.deepEqual(uit.rollen.map((r) => [r.rol, r.id, r.ploeg]), [['ADMIN', 'baas', null], ['COACH', 'co', 'Club U14 A'], ['COACH', 'co', 'U12 A']]);
  assert.deepEqual(uit.tellingen, { SPELER: 1, OUVO: 1 });
  const html = rollenHtml(uit);
  assert.equal(html.split('data-persoon="co"').length, 2, 'een coach van twee ploegen staat er één keer');
  // Waar de rol vandaan komt, en enkel wat de club zelf gaf is weg te halen (S131).
  assert.match(html, /Club U14 A <span class="herkomst" data-bron="club">zelf gegeven<\/span><button[^>]*data-weg="COACH"[^>]*data-team="T2"/);
  assert.match(html, /U12 A <span class="herkomst" data-bron="vbl">via de bond<\/span><\/span>/);
  assert.ok(!html.includes('data-weg="ADMIN"'), 'je eigen rol als Club Admin niet');
  assert.match(rollenHtml({ ...uit, ik: 'co' }), /data-weg="ADMIN"[^>]*data-wie="baas"/);
  assert.match(html, /<details class="roldeel" data-rol="COACH">/, 'dichtgeklapt');
  assert.match(rollenHtml(uit, { open: new Set(['COACH']) }), /data-rol="COACH" open/);
  // Filteren: op naam zonder accenten, en op herkomst. Wat niets heeft, valt weg.
  const bond = rollenHtml(uit, { bron: 'vbl' });
  assert.ok(bond.includes('data-team') === false && /data-rol="COACH" open/.test(bond) && !bond.includes('data-rol="ADMIN"') && !bond.includes('Volgt vanzelf'));
  assert.ok(rollenHtml(uit, { zoek: ' béa ' }).includes('data-rol="ADMIN" open'));
  assert.match(rollenHtml(uit, { zoek: 'niemand zo' }), /Niemand gevonden/);
  assert.ok(html.includes('&lt;b&gt;Coach') && !html.includes('Cas <b>Coach'));
  assert.match(html, /IT Admin<\/b> <span class="rolaantal">niemand/);
  assert.match(html, /Speler<\/b> <span class="rolaantal">1</);
  for (const tekst of Object.values(ROLUITLEG)) assert.ok(html.includes(tekst), tekst);
  assert.deepEqual([...VOLGORDE].sort(), Object.keys(ROLUITLEG).sort(), 'elke rol die je kan geven, staat in het scherm');
  assert.match(rollenHtml({ ...uit, rollen: [{ rol: 'NIEUW', id: 'x', voornaam: 'X', achternaam: 'Y', ploeg: null }] }), /NIEUW/);
});

test('beide routes zijn enkel voor wie personen beheert', () => {
  for (const [pad, recht] of [['/api/admin/rollen', 'personen.beheren'], ['/api/admin/personen/gelijkzetten', 'leden.beheren']]) assert.equal(ROUTES.find((r) => r.pad === pad).recht, recht);
});

test('Medewerkers met extra rechten: geven en weghalen door de echte Worker, en een rol van de bond blijft (S131)', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1); INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club G12 A', 'U12 A', 1), ('T2', 'S', 'Club G14 A', 'U14 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'Bea', 'Baas', 'bea@x.be'), ('co', 'Cas', 'Coach', 'cas@x.be');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron) VALUES ('baas', 'ADMIN', NULL, NULL, 'club'), ('co', 'COACH', 'T1', 'S', 'vbl')`);
  const roep = async (wie, pad, body) => {
    const kop = { cookie: koekje(db, `${wie}@x.be`) };
    const res = await worker.fetch(new Request(`https://teamassist.clubassist.org${pad}`, body ? { method: 'POST', body: JSON.stringify(body), headers: { ...kop, 'content-type': 'application/json', origin: 'https://teamassist.clubassist.org' } } : { headers: kop }), { DB: db }, { waitUntil() {} });
    return { ...(await res.json()), status: res.status };
  };
  assert.equal((await roep('cas', '/api/admin/rollen')).status, 403);
  // Wat het scherm nodig heeft om te geven: zoeken op naam, en de ploegen.
  assert.deepEqual((await roep('bea', '/api/admin/personen?zoek=cas')).personen.map((p) => [p.id, p.actief]), [['co', 1]]);
  assert.equal((await roep('bea', '/api/admin/teams')).teams.length, 2);
  assert.equal((await roep('bea', '/api/admin/persoon/rol-koppelen', { persoon_id: 'co', rol: 'COACH', team_guid: 'T2' })).status, 200);
  assert.equal((await roep('bea', '/api/admin/persoon/rol-koppelen', { persoon_id: 'co', rol: 'MENTOR' })).status, 200);
  const uit = await roep('bea', '/api/admin/rollen');
  assert.equal(uit.ik, 'baas');
  assert.deepEqual(uit.rollen.filter((r) => r.id === 'co').map((r) => [r.rol, r.team_guid, r.bron]).sort(), [['COACH', 'T1', 'vbl'], ['COACH', 'T2', 'club'], ['MENTOR', null, 'club']]);
  assert.match((await roep('bea', '/api/admin/persoon/rol-ontkoppelen', { persoon_id: 'co', rol: 'COACH', team_guid: 'T1' })).fout, /van de bond/);
  assert.equal((await roep('bea', '/api/admin/persoon/rol-ontkoppelen', { persoon_id: 'co', rol: 'MENTOR' })).status, 200);
  assert.match((await roep('bea', '/api/admin/persoon/rol-ontkoppelen', { persoon_id: 'baas', rol: 'ADMIN' })).fout, /eigen rol/);
});
