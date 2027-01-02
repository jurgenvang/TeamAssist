// Lid bij een andere club: alle clubs van de bond, en het lidnummer erbij zoeken (S129, 0.112.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import worker from '../src/index.js';
import { zoekInLeden } from '../src/lib/bondclubs.js';
import { ZOEKEN_PER_DAG } from '../src/routes/andereclub.js';
import { zoekClubs } from '../public/js/clubs.js';

const CLUBS = [
  { guid: 'BVBL1001', naam: 'Zandbasket', plaats: 'Zanddorp' }, { guid: 'BVBL1002', naam: ' BBC  Voorbeeld ', plaats: null },
  { guid: 'BVBL1003', naam: 'Dubbel', plaats: 'Hier' }, { guid: 'BVBL1004', naam: 'Dubbel', plaats: 'Ginder' },
  { guid: 'BVBL1999', naam: 'Onze Club', plaats: 'Thuis' }, { guid: 'BVBL1005', naam: null, plaats: 'Nergens' },
];
const lid = (vnaam, naam, gebdat, lidNr) => ({ relGuid: `rel-${lidNr}`, lidNr, vnaam, naam, gebdat, teams: [] });
const LEDEN = {
  BVBL1002: [lid('Gus', 'Van den Groot', '03-04-1990', '4455'), lid('Tess', 'Geheim', '01-01-2001', '6677'), lid('Kim', 'Kind', '05-06-2016', '8899')],
  BVBL1003: [lid('An', 'Ander', '01-02-1999', '1')],
  BVBL1004: [lid('Gus', 'Vandengroot', '03-04-1990', '2233')],
};

function zetKlaar({ bond = true } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    UPDATE instellingen SET waarde = 'BVBL1999' WHERE sleutel = 'club_guid';
    INSERT OR IGNORE INTO instellingen (sleutel, waarde) VALUES ('club_guid', 'BVBL1999');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum, lid_nr, rel_guid) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', '1980-01-01', NULL, NULL), ('gus', 'Gus', 'Van Den Groot', 'gus@x.be', '1990-04-03', NULL, NULL),
      ('eigen', 'Eva', 'Eigen', 'eigen@x.be', '1985-01-01', '12', 'rel-12'), ('kind', 'Kim', 'Kind', NULL, strftime('%Y', 'now', '-10 years') || '-06-05', NULL, NULL);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('gus', 'kind');`);
  const urls = [];
  const vraag = async (pad, wie, body = null) => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url) => {
      urls.push(String(url));
      if (!bond) throw new TypeError('geen net met Tess Geheim');
      if (String(url).includes('/OrgList?')) return Response.json(CLUBS);
      return Response.json(LEDEN[new URL(url).searchParams.get('orgguid')] ?? null);
    };
    try {
      const r = await worker.fetch(new Request(`https://localhost${pad}`, { method: body ? 'POST' : 'GET', headers: { cookie: koekje(db, `${wie}@x.be`) }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: db }, {});
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const rij = (id) => { const p = s.prepare('SELECT lid_club, lid_nr, lid_club_zelf_op, rel_guid FROM personen WHERE id = ?').get(id); return [p.lid_club, p.lid_nr, p.lid_club_zelf_op, p.rel_guid]; };
  const alles = () => JSON.stringify(s.prepare('SELECT * FROM logboek').all()) + JSON.stringify(s.prepare('SELECT * FROM personen').all());
  return { s, vraag, rij, urls, alles };
}

test('alle clubs van de bond staan er, met hun gemeente, zonder de eigen club en zonder een club zonder naam', async () => {
  const { vraag } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij/clubs', 'gus')).body.lijst.map((c) => [c.naam, c.plaats]), [['BBC Voorbeeld', null], ['Dubbel', 'Hier'], ['Dubbel', 'Ginder'], ['Zandbasket', 'Zanddorp']]);
});

test('wie zijn club kiest, krijgt zijn lidnummer, en van de anderen op die lijst blijft niets achter', async () => {
  const { vraag, rij, urls, alles } = zetKlaar();
  const r = await vraag('/api/mij/andere-club/zoeken', 'gus', { lid_club: 'bbc voorbeeld' });
  assert.deepEqual([r.status, r.body], [200, { ok: true, lid_club: 'BBC Voorbeeld', lid_nr: '4455' }]);
  assert.deepEqual(rij('gus'), ['BBC Voorbeeld', '4455', null, null], 'nagekeken, en niet gekoppeld alsof het een lid van hier is');
  assert.deepEqual(urls.filter((u) => u.includes('Relaties')).length, 1, 'enkel de gekozen club');
  assert.doesNotMatch(alles() + JSON.stringify(r.body), /Geheim|6677|8899/);
});

test('zonder zekerheid wordt er niets ingevuld, en wie voor zichzelf zoekt hoort niet dat er een naamgenoot is', async () => {
  const { s, vraag, rij, urls } = zetKlaar();
  const zoek = (lid_club, wie = 'gus', meer = {}) => vraag('/api/mij/andere-club/zoeken', wie, { lid_club, ...meer });
  assert.equal((await zoek('')).status, 400);
  assert.match((await zoek('Bestaat Niet')).body.fout, /staat niet bij de bond/);
  const niemand = (await zoek('Zandbasket')).body.fout;
  s.exec(`UPDATE personen SET geboortedatum = '1990-04-04' WHERE id = 'gus'`);
  const r = await zoek('BBC Voorbeeld');
  assert.equal(r.status, 404);
  assert.doesNotMatch(r.body.fout, /iemand met die naam/);
  assert.match(niemand, /bond antwoordt nu niet/, 'een club zonder ledenlijst');
  s.exec(`UPDATE personen SET geboortedatum = NULL WHERE id = 'gus'`);
  urls.length = 0;
  assert.match((await zoek('BBC Voorbeeld')).body.fout, /geboortedatum/);
  assert.equal(urls.length, 0, 'dan vragen we ook niets op');
  assert.deepEqual(rij('gus'), [null, null, null, null]);
  // Een lid van hier heeft niets te zoeken, en voor een ander zoeken kan niet.
  assert.equal((await zoek('BBC Voorbeeld', 'eigen')).status, 409);
  assert.equal((await zoek('BBC Voorbeeld', 'eigen', { voor: 'kind' })).status, 403);
  assert.equal(urls.length, 0);
});

test('een ouder zoekt voor zijn minderjarig kind, en hoogstens tien keer per dag', async () => {
  const { s, vraag, rij } = zetKlaar();
  LEDEN.BVBL1002[2].gebdat = `05-06-${s.prepare(`SELECT strftime('%Y', 'now', '-10 years') AS j`).get().j}`;
  const zoek = () => vraag('/api/mij/andere-club/zoeken', 'gus', { lid_club: 'BBC Voorbeeld', voor: 'kind' });
  assert.equal((await zoek()).status, 200);
  assert.equal(rij('kind')[1], '8899');
  for (let i = 1; i < ZOEKEN_PER_DAG; i++) assert.equal((await zoek()).status, 200);
  assert.equal((await zoek()).status, 429);
});

test('een nummer dat al bij iemand staat: de beheerder leest bij wie, een lid niet', async () => {
  const { s, vraag, rij } = zetKlaar();
  s.exec(`UPDATE personen SET lid_nr = '004455' WHERE id = 'eigen'`);
  const zelf = await vraag('/api/mij/andere-club/zoeken', 'gus', { lid_club: 'BBC Voorbeeld' });
  assert.equal(zelf.status, 409);
  assert.doesNotMatch(zelf.body.fout, /Eva/);
  const baas = await vraag('/api/admin/persoon/andere-club/zoeken', 'baas', { id: 'gus', lid_club: 'BBC Voorbeeld' });
  assert.equal(baas.status, 409);
  assert.match(baas.body.fout, /Eva Eigen.*samen/);
  assert.equal(rij('gus')[1], null);
});

test('de beheerder zoekt op de fiche, ook bij twee clubs met dezelfde naam, en leest waarom het niet lukt', async () => {
  const { s, vraag, rij } = zetKlaar();
  const zoek = (lid_club, wie = 'baas', id = 'gus') => vraag('/api/admin/persoon/andere-club/zoeken', wie, { id, lid_club });
  assert.equal((await zoek('Dubbel', 'gus')).status, 403);
  assert.equal((await zoek('Dubbel', 'baas', 'niemand')).status, 404);
  assert.equal((await zoek('Dubbel')).status, 200);
  assert.deepEqual(rij('gus'), ['Dubbel', '2233', null, null]);
  s.exec(`UPDATE personen SET geboortedatum = '1990-04-04' WHERE id = 'gus'`);
  assert.match((await zoek('BBC Voorbeeld')).body.fout, /andere geboortedatum/);
  s.exec(`UPDATE personen SET geboortedatum = NULL WHERE id = 'gus'`);
  assert.equal((await zoek('BBC Voorbeeld')).status, 409);
});

test('antwoordt de bond niet, dan zegt de app dat, zonder de tekst van de fout', async () => {
  const { vraag, alles } = zetKlaar({ bond: false });
  const r = await vraag('/api/mij/andere-club/zoeken', 'gus', { lid_club: 'BBC Voorbeeld' });
  assert.equal(r.status, 404);
  assert.match(r.body.fout, /antwoordt nu niet/);
  assert.doesNotMatch(r.body.fout + alles(), /Geheim/);
});

test('twee leden met dezelfde naam en geboortedatum: dan kiest de app niet', () => {
  const p = { voornaam: 'Zoë', achternaam: "D'Hondt", geboortedatum: '2000-02-01' };
  const l = (lidNr, naam = 'Zoe Dhondt', sGebDat = '01-02-2000') => ({ naam, sGebDat, lidNr });
  assert.deepEqual(zoekInLeden([l('1'), l('2')], p), { reden: 'meer' });
  assert.deepEqual(zoekInLeden([l('1'), l('1')], p), { lid_nr: '1' });
  assert.deepEqual(zoekInLeden([l('1', 'Zoe Dhondt', 'onleesbaar')], p), { reden: 'datum' });
  assert.deepEqual(zoekInLeden([l('')], p), { reden: 'datum' });
  assert.deepEqual(zoekInLeden([l('1', 'Zoe Dhont')], p), { reden: 'niemand' });
});

test('een club kiezen kan op een stuk van de naam en op de gemeente', () => {
  const lijst = [{ naam: 'KBBC Leuvense Ster', plaats: 'Herent' }, { naam: 'Ster Basket', plaats: 'Léuven' }, { naam: 'Ander', plaats: null }];
  const namen = (t) => zoekClubs(lijst, t).map((c) => c.naam);
  assert.deepEqual(namen('leuv'), ['KBBC Leuvense Ster', 'Ster Basket']);
  assert.deepEqual(namen('ster'), ['Ster Basket', 'KBBC Leuvense Ster'], 'wie ermee begint eerst');
  assert.deepEqual(namen('ster herent'), ['KBBC Leuvense Ster']);
  assert.deepEqual(namen('a'), []);
});
