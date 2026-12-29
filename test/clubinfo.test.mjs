// Documenten en contactpersonen van de club zelf (S82, 0.97.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { bouwRechten } from '../src/lib/rechten.js';
import { CLUBINSTELLINGEN } from '../src/lib/backup.js';
import { keurContact, keurDocument } from '../src/lib/clubinfo.js';
import { clubinfoLijstHtml } from '../public/js/schermen/clubinfo.js';
import { contactenHtml } from '../public/js/schermen/melden.js';

const J16 = 'BVBL1125J16  1';
const ROLLEN = {
  lid: [], coach: [{ rol: 'COACH', team_guid: J16 }], pv: [{ rol: 'PLOEGV', team_guid: J16 }], baas: [{ rol: 'ADMIN', team_guid: null }],
};

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'An', 'Baas')`);
  const vraag = async (methode, pad, body, wie = 'baas') => {
    const route = ROUTES.find((r) => r.methode === methode && r.pad === pad);
    const res = await route.doe({
      db, persoon: { id: 'baas' }, rechten: bouwRechten({ rollen: ROLLEN[wie] }),
      request: new Request(`https://x${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, body: await res.json() };
  };
  return { db, zet: (body) => vraag('POST', '/api/admin/clubinfo', body), weg: (body) => vraag('POST', '/api/admin/clubinfo/weghalen', body), lees: async (wie) => (await vraag('GET', '/api/clubinfo', null, wie)).body };
}

test('enkel een clubbeheerder wijzigt de lijsten; lezen kan elk lid', () => {
  const van = (pad) => ROUTES.filter((r) => r.pad.startsWith(pad)).map((r) => r.recht);
  assert.deepEqual(van('/api/admin/clubinfo'), ['systeem.beheren', 'systeem.beheren', 'systeem.beheren']);
  assert.deepEqual(ROUTES.filter((r) => r.pad === '/api/clubinfo').map((r) => [r.methode, r.recht, r.publiek]), [['GET', undefined, undefined]]);
});

test('een document voor de begeleiding komt bij een gewoon lid niet mee', async () => {
  const k = zetKlaar();
  await k.zet({ soort: 'document', naam: 'Huisreglement', url: 'https://club.be/h.pdf' });
  await k.zet({ soort: 'document', naam: 'Leerlijn', url: 'https://club.be/l.pdf', voor: 'begeleiding' });
  const namen = async (wie) => (await k.lees(wie)).documenten.map((d) => d.naam);
  assert.deepEqual(await namen('lid'), ['Huisreglement']);
  for (const wie of ['coach', 'pv', 'baas']) assert.deepEqual(await namen(wie), ['Huisreglement', 'Leerlijn'], wie);
});

test('toevoegen, wijzigen en weghalen; de volgorde blijft', async () => {
  const k = zetKlaar();
  const een = (await k.zet({ soort: 'document', naam: 'Eerste', url: 'https://club.be/1' })).body.id;
  await k.zet({ soort: 'document', naam: 'Tweede', url: 'https://club.be/2' });
  assert.equal((await k.zet({ soort: 'document', id: een, naam: 'Beter', url: 'https://club.be/1' })).status, 200);
  assert.deepEqual((await k.lees('lid')).documenten.map((d) => d.naam), ['Beter', 'Tweede']);
  assert.equal((await k.weg({ soort: 'document', id: een })).status, 200);
  assert.deepEqual((await k.lees('lid')).documenten.map((d) => d.naam), ['Tweede']);
  assert.equal((await k.weg({ soort: 'document', id: een })).status, 404);
  assert.equal((await k.zet({ soort: 'document', id: een, naam: 'Weg', url: 'https://club.be/1' })).status, 404, 'een andere beheerder haalde het net weg');
  assert.equal((await k.zet({ soort: 'constructor', naam: 'x' })).status, 400);
});

test('hoogstens twintig documenten', async () => {
  const k = zetKlaar();
  for (let i = 0; i < 20; i += 1) assert.equal((await k.zet({ soort: 'document', naam: `Doc ${i}`, url: 'https://club.be/x' })).status, 200);
  assert.equal((await k.zet({ soort: 'document', naam: 'te veel', url: 'https://club.be/x' })).status, 400);
});

test('enkel https: een andere link kan code uitvoeren of meegelezen worden', () => {
  for (const url of ['http://club.be', 'javascript:alert(1)', 'data:text/html,x', 'club.be', '']) assert.ok(keurDocument({ naam: 'Doc', url }).fout, url);
  assert.equal(keurDocument({ naam: ' Huis  reglement ', url: 'https://club.be/a b' }).url, 'https://club.be/a%20b');
  assert.equal(keurDocument({ naam: ' Huis  reglement ', url: 'https://club.be' }).naam, 'Huis reglement');
});

test('een contactpersoon heeft een nummer of een adres nodig, in één vorm bewaard', () => {
  const basis = { naam: 'Mia Meter', waarvoor: 'Lidgeld' };
  assert.match(keurContact(basis).fout, /telefoonnummer of een e-mailadres/);
  assert.ok(keurContact({ ...basis, telefoon: 'bel maar' }).fout);
  assert.ok(keurContact({ ...basis, email: 'mia' }).fout);
  assert.deepEqual(keurContact({ ...basis, telefoon: '0470/12.34.56', email: 'Mia@Club.be' }), { ...basis, email: 'mia@club.be', telefoon: '+32 470 12 34 56', integriteit: false });
});

test('het aanspreekpunt integriteit staat eerst, en zegt dat de beheerders het niet zien', async () => {
  const k = zetKlaar();
  await k.zet({ soort: 'contact', naam: 'Mia Meter', waarvoor: 'Lidgeld', email: 'mia@club.be' });
  await k.zet({ soort: 'contact', naam: 'Api Steller', waarvoor: 'Integriteit', telefoon: '0470 12 34 56', integriteit: true });
  const { contacten } = await k.lees('lid');
  assert.deepEqual(contacten.map((c) => c.waarvoor), ['Integriteit', 'Lidgeld']);
  const uit = contactenHtml(contacten);
  assert.equal(uit.match(/De beheerders zien dit niet/g).length, 1);
  assert.match(uit, /href="tel:\+32470123456"/);
  assert.match(uit, /href="mailto:mia@club\.be"/);
  assert.equal(contactenHtml([]), '');
});

test('een naam komt niet in het logboek, en niet in de backup zonder persoonsgegevens', async () => {
  const k = zetKlaar();
  await k.zet({ soort: 'contact', naam: 'Mia Meter', waarvoor: 'Lidgeld', email: 'mia@club.be' });
  const id = (await k.lees('lid')).contacten[0].id;
  await k.weg({ soort: 'contact', id });
  const log = k.db._sqlite.prepare(`SELECT wat, details FROM logboek ORDER BY id`).all().map((x) => ({ ...x }));
  assert.deepEqual(log, [{ wat: 'contact toegevoegd', details: 'Lidgeld' }, { wat: 'contact weggehaald', details: 'Lidgeld' }]);
  assert.ok(CLUBINSTELLINGEN.includes('eigen_documenten') && !CLUBINSTELLINGEN.includes('contactpersonen'));
});

test('iets onleesbaars in de databank legt het scherm niet stil', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('contactpersonen', '{kapot'), ('eigen_documenten', '"x"')`);
  assert.deepEqual(await k.lees('lid'), { documenten: [], contacten: [] });
});

test('de lijst bij Configuratie ontsmet wat een beheerder typte', () => {
  const uit = clubinfoLijstHtml({ documenten: [{ id: 'a', naam: '<img>', url: 'https://x.be', uitleg: '', voor: 'begeleiding' }], contacten: [] });
  assert.match(uit.documenten, /&lt;img&gt;[\s\S]*enkel begeleiding/);
  assert.match(uit.contacten, /Nog niemand/);
});
