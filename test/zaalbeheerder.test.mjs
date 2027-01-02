// De zaalbeheerder (S35) en de losse training (S19), 0.83.0.
//
// Het zwaartepunt: de zaalbeheerder ziet de zalen en geen personen, de coach voegt
// enkel bij zijn eigen ploeg toe, de droogloop bewaart en verstuurt niets, en wie de
// zalen beheert krijgt het te weten — met wat er wringt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb, schemaVoor088 } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { trainingToevoegen } from '../src/routes/admin/trainingtoevoegen.js';
import { trainingWijzigen } from '../src/routes/admin/trainingwijzigen.js';
import { trainingenTonen } from '../src/routes/admin/trainingsreeksen.js';
import { rolKoppelen } from '../src/routes/admin/persoon.js';
import { zaalbeheerders } from '../src/lib/zaalbeheer.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { plusDagen } from '../src/lib/klok.js';
import { isoWeekdag } from '../src/lib/trainingsgenerator.js';
import { formulier, voorbeeld, uitslag } from '../public/js/schermen/training-wijzigen.js';
import { voorbeeldTraining } from '../public/js/schermen/ploeg.js';

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');
// Een dinsdag in oktober van het volgende seizoen: nooit voorbij, wanneer de tests ook lopen.
const J = new Date().getUTCFullYear() + 1;
const S = `${J}-${String((J + 1) % 100).padStart(2, '0')}`;
let D = `${J}-10-01`;
while (isoWeekdag(D) !== 2) D = plusDagen(D, 1);

function zetKlaar({ zaal = true } = {}) {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Straks', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', '${S}', 'Club G14 A', 'U14 A'), ('T2', '${S}', 'Club G12 A', 'U12 A');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('coach', 'Cas', 'Coach', 'cas@x.be', '1980-01-01'), ('coord', 'Cor', 'Coord', 'cor@x.be', '1980-01-01'), ('pv', 'Pia', 'Ploeg', 'pia@x.be', '1980-01-01'),
      ('ander', 'An', 'Ander', 'an@x.be', '1980-01-01'), ('baas', 'Bea', 'Baas', 'bea@x.be', '1980-01-01'), ('zara', 'Zara', 'Zaal', 'zara@x.be', '1980-01-01'),
      ('groot', 'Gus', 'Groot', 'gus@x.be', '1990-01-01'), ('stil', 'Sam', 'Stil', NULL, '1990-01-01');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', '${S}'), ('coord', 'COORD', 'T1', '${S}'), ('pv', 'PLOEGV', 'T1', '${S}'),
      ('ander', 'COACH', 'T2', '${S}'), ('baas', 'ADMIN', NULL, NULL)${zaal ? `, ('zara', 'ZAALADM', NULL, NULL)` : ''};
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('groot', 'T1', '${S}');
    INSERT INTO zalen (id, naam) VALUES ('A', 'Zaal A'), ('B', 'Zaal B');
    INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde) VALUES ('A', '${S}', 2, '18:00', '19:30'), ('A', '${S}', 2, '19:30', '21:00'), ('A', '${S}', 3, '14:00', '16:00');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const doe = async (route, wie, body, pad = '/x') => {
    const persoon = db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(wie);
    const mails = [];
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
    try {
      const r = await route({
        db, env: { RESEND_API_KEY: 'x' }, persoon, rechten: await rechtenVoor(db, wie, S), seizoen: { code: S, naam: S },
        request: new Request(`https://x${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      return { status: r.status, body: await r.json(), mails, aan: mails.map((m) => [m.to].flat()[0]).sort() };
    } finally { globalThis.fetch = oud; }
  };
  const erbij = (over = {}, wie = 'coach') => doe(trainingToevoegen, wie, { team: 'T1', datum: D, begin: '18:00', einde: '19:30', zaal_id: 'A', ...over });
  const alles = (sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
  return { db, doe, erbij, alles, sql: (q) => db._sqlite.exec(q) };
}

test('de zaalbeheerder raakt aan de zalen, en aan geen personen, ploegen of trainingsuren', async () => {
  const { db } = zetKlaar();
  const r = await rechtenVoor(db, 'zara', S);
  assert.deepEqual(Object.keys(r.overzicht()), ['zalen.beheren']);
  const open = ROUTES.filter((x) => x.recht && r.mag(x.recht, 'T1')).map((x) => x.pad);
  assert.ok(open.includes('/api/admin/zalen/sluiting') && open.includes('/api/admin/reistijden') && open.includes('/api/admin/zalen/sjabloon'));
  assert.deepEqual(open.filter((p) => !/^\/api\/admin\/(zalen|reistijden)/.test(p)), []);
  // En elke route van de zalen zit erbij: geen enkele bleef bij systeem.beheren achter.
  assert.deepEqual(ROUTES.filter((x) => /^\/api\/admin\/(zalen|reistijden)/.test(x.pad) && x.recht !== 'zalen.beheren'), []);
});

test('het scherm vraagt van een zaalbeheerder niets wat geweigerd wordt', () => {
  const html = lees('public/index.html');
  const van = html.indexOf('<section id="tab-zaalbeheer"');
  const blok = html.slice(van, html.indexOf('</section>', van));
  // Vakanties, begindag en trainingsuren staan sinds S111 bij Trainingen: een ander tabblad, met een ander recht.
  const rechten = [...blok.matchAll(/data-recht="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(rechten.length > 5);
  assert.deepEqual([...new Set(rechten)], ['zalen.beheren']);
  assert.match(lees('public/js/werk.js'), /if \(tab === 'zaalbeheer'\) \{\s*laadZalen\(\);\s*\}/);
});

test('de rol vraagt een e-mailadres: anders komt er nooit een bericht aan', async () => {
  const { doe, alles } = zetKlaar({ zaal: false });
  assert.equal((await doe(rolKoppelen, 'baas', { persoon_id: 'stil', rol: 'ZAALADM' })).status, 400);
  assert.equal((await doe(rolKoppelen, 'baas', { persoon_id: 'zara', rol: 'ZAALADM' })).status, 200);
  assert.equal(alles(`SELECT persoon_id FROM rollen WHERE rol = 'ZAALADM'`).length, 1);
});

test('zaalbeheer: de zaalbeheerder, en anders de clubbeheerder', async () => {
  const { db, sql } = zetKlaar();
  const wie = async (behalve) => (await zaalbeheerders(db, behalve)).map((p) => p.id);
  assert.deepEqual(await wie(), ['zara']);
  // Wie het zelf doet, hoeft geen bericht; de beheerder springt dan niet in.
  assert.deepEqual(await wie(new Set(['zara'])), []);
  for (const weg of [`UPDATE personen SET actief = 0 WHERE id = 'zara'`, `UPDATE personen SET actief = 1, email = NULL WHERE id = 'zara'`, `UPDATE personen SET email = 'z@x.be', is_testpersoon = 1 WHERE id = 'zara'`]) {
    sql(weg);
    assert.deepEqual(await wie(), ['baas'], weg);
  }
});

test('de droogloop toont wie het hoort, en bewaart of verstuurt niets', async () => {
  const { erbij, alles } = zetKlaar();
  const r = await erbij({ reden: 'tornooi' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.droogloop, true);
  assert.deepEqual(r.body.ontvangers, { spelers: ['Gus Groot'], begeleiding: ['Cor Coord', 'Pia Ploeg'], ouders: 0, onbereikbaar: [], zaalbeheer: ['Zara Zaal'] });
  assert.deepEqual(r.body.waarschuwingen, []);
  await erbij({ uitvoeren: 'ja' });
  assert.equal(alles('SELECT id FROM trainingen').length, 0);
  assert.equal(alles('SELECT id FROM berichten').length, 0);
  assert.equal(r.mails.length, 0);
});

test('toevoegen: de training staat er, en ploeg, coördinator en zaalbeheer horen het', async () => {
  const { erbij, alles, doe } = zetKlaar();
  const r = await erbij({ reden: 'tornooi', uitvoeren: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const [t] = alles('SELECT * FROM trainingen');
  assert.deepEqual([t.id, t.team_guid, t.seizoen, t.reeks_id, t.datum, t.begin, t.einde, t.zaal_id, t.bron, t.status, t.opmerking],
    [r.body.id, 'T1', S, null, D, '18:00', '19:30', 'A', 'handmatig', 'gepland', 'tornooi']);
  assert.deepEqual(r.aan, ['cor@x.be', 'gus@x.be', 'pia@x.be', 'zara@x.be'], 'niet wie het zelf deed, en niet de clubbeheerder');
  const tekst = (adres) => r.mails.find((m) => [m.to].flat()[0] === adres);
  assert.match(tekst('gus@x.be').subject, /^Extra training: U14 A, dinsdag \d+ oktober om 18:00/);
  assert.match(tekst('gus@x.be').text, /Reden: tornooi/);
  assert.match(tekst('gus@x.be').text, /Zeg in de app of je komt/);
  assert.doesNotMatch(tekst('cor@x.be').text, /of je komt/);
  assert.match(tekst('zara@x.be').text, /Cas Coach voegde een losse training toe voor U14 A: dinsdag \d+ oktober van 18:00 tot 19:30, Zaal A\./);
  assert.doesNotMatch(tekst('zara@x.be').text, /Gus/, 'geen spelers voor de zaalbeheerder');
  assert.match(alles(`SELECT details FROM logboek WHERE wat = 'losse training toegevoegd'`)[0].details, /U14 A.*Zaal A — tornooi \(3 van 3 verwittigd\)/);
  const lijst = await doe(trainingenTonen, 'coach', null, '/x?team=T1');
  assert.equal(lijst.body.trainingen.length, 1);
});

test('twee keer toevoegen geeft geen twee trainingen', async () => {
  const { erbij, alles, sql } = zetKlaar();
  const [a, b] = await Promise.all([erbij({ uitvoeren: true }), erbij({ uitvoeren: true })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 400]);
  assert.match((await erbij()).body.fout, /al een training/);
  assert.equal(alles('SELECT id FROM trainingen').length, 1);
  // Een afgelaste houdt een nieuwe niet tegen.
  sql(`UPDATE trainingen SET status = 'afgelast'`);
  assert.equal((await erbij({ uitvoeren: true })).status, 200);
});

test('de zaaluren van de club: aansluitende blokken tellen samen', async () => {
  const { erbij } = zetKlaar();
  const zegt = async (over) => (await erbij(over)).body.waarschuwingen.filter((w) => /zaaluren/.test(w)).length;
  assert.equal(await zegt({ begin: '18:30', einde: '20:45' }), 0, 'over twee blokken heen');
  assert.equal(await zegt({ begin: '20:00', einde: '21:30' }), 1);
  assert.equal(await zegt({ begin: '17:30', einde: '19:00' }), 1);
  assert.equal(await zegt({ begin: '14:00', einde: '15:00' }), 1, 'dat blok is van woensdag');
  assert.equal(await zegt({ zaal_id: 'B' }), 0, 'van die zaal zijn geen uren ingevuld');
  assert.equal(await zegt({ zaal_id: null, locatie_tekst: 'Schoolzaal' }), 0);
});

test('wat wringt, staat ook in het bericht aan zaalbeheer, en houdt niets tegen', async () => {
  const { erbij, sql } = zetKlaar();
  sql(`INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, zaal_id) VALUES ('T2', '${S}', '${D}', '18:30', '20:00', 'A')`);
  const r = await erbij({ uitvoeren: true });
  assert.equal(r.status, 200);
  assert.match(r.body.waarschuwingen.join(' '), /U12 A/);
  assert.match(r.mails.find((m) => [m.to].flat()[0] === 'zara@x.be').text, /Let op: .*U12 A/);
  assert.doesNotMatch(r.mails.find((m) => [m.to].flat()[0] === 'gus@x.be').text, /U12 A/);
});

test('wie het niet mag, en wat niet klopt, wordt geweigerd', async () => {
  const { erbij, alles } = zetKlaar();
  for (const wie of ['ander', 'pv', 'groot', 'zara']) assert.equal((await erbij({ uitvoeren: true }, wie)).status, 403, wie);
  assert.equal((await erbij({ team: '' })).status, 400);
  assert.equal((await erbij({ team: 'WEG' }, 'baas')).status, 404);
  for (const fout of [{ datum: '2020-01-01' }, { datum: 'morgen' }, { einde: '17:00' }, { begin: '25:00' }, { zaal_id: 'X' }, { zaal_id: null }, { reden: 'x'.repeat(400) }]) {
    assert.equal((await erbij({ ...fout, uitvoeren: true })).status, 400, JSON.stringify(fout));
  }
  assert.equal(alles('SELECT id FROM trainingen').length, 0);
  for (const wie of ['coord', 'baas']) assert.equal((await erbij({}, wie)).status, 200, wie);
});

test('wie met vakantie is, staat meteen op afwezig', async () => {
  const { erbij, alles, sql } = zetKlaar();
  sql(`INSERT INTO afwezigheden (persoon_id, van, tot, reden, door) VALUES ('groot', '${plusDagen(D, -1)}', '${plusDagen(D, 1)}', 'ander', 'groot')`);
  await erbij({ uitvoeren: true });
  assert.deepEqual(alles(`SELECT persoon_id, opgave_status FROM aanwezigheden`), [{ persoon_id: 'groot', opgave_status: 'afwezig' }]);
});

test('een losse training die niet doorgaat, hoort zaalbeheer ook; een vaste niet', async () => {
  const { erbij, doe, sql, alles } = zetKlaar();
  await erbij({ uitvoeren: true });
  const { id } = alles('SELECT id FROM trainingen')[0];
  const r = await doe(trainingWijzigen, 'coach', { id, actie: 'afgelasten', reden: 'ziek', uitvoeren: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.ontvangers.zaalbeheer, ['Zara Zaal']);
  assert.match(r.mails.find((m) => [m.to].flat()[0] === 'zara@x.be').subject, /^Losse training afgelast: U14 A/);
  const terug = await doe(trainingWijzigen, 'coach', { id, actie: 'herstellen', uitvoeren: true });
  assert.ok(terug.aan.includes('zara@x.be'), JSON.stringify(terug.body));
  sql(`UPDATE trainingen SET bron = 'reeks'`);
  const vast = await doe(trainingWijzigen, 'coach', { id, actie: 'afgelasten', uitvoeren: true });
  assert.ok(!vast.aan.includes('zara@x.be'));
});

test('het scherm: enkel Bekijken bij een nieuwe training, en alles ontsmet', async () => {
  const { erbij, sql } = zetKlaar();
  sql(`UPDATE personen SET achternaam = '<b>Z' WHERE id = 'zara'`);
  const html = formulier(voorbeeldTraining({ trainingen: [{ zaal_id: 'A', begin: '18:00', einde: '19:30', datum: D }], zalen: [{ id: 'A', naam: 'Zaal A' }] }), [{ id: 'A', naam: 'Zaal A' }], D, true);
  assert.match(html, /data-bekijk="toevoegen"/);
  assert.doesNotMatch(html, /data-bekijk="(afgelasten|verplaatsen)"/);
  assert.match(html, /value="18:00"/);
  assert.doesNotMatch(html, new RegExp(`value="${D}"`), 'de dag kiest de coach zelf');
  const plan = (await erbij({ uitvoeren: true })).body;
  const beeld = voorbeeld(plan);
  assert.match(beeld, /Komt erbij:/);
  assert.match(beeld, /Toevoegen en verwittigen/);
  assert.match(beeld, /&lt;b&gt;Z/);
  assert.match(uitslag(plan), /^De training staat erbij\./);
  assert.deepEqual(voorbeeldTraining({}), { datum: '', begin: '', einde: '', zaal_id: null, status: 'gepland' });
});

test('migratie-0.83.0.sql geeft het schema van nu, met alle rollen, en een tweede keer verliest niets', () => {
  // Zonder MENTOR, die pas in 0.113.0 kwam (officials-mentor.test.mjs).
  const nieuw = schemaVoor088(lees('schema.sql')).replaceAll("'YOPLUS', 'MENTOR'", "'YOPLUS'");
  const oud = nieuw.replaceAll("'ITADM', 'ZAALADM'", "'ITADM'");
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db; };
  const alles = (db, sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
  const na = maak(oud);
  na._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'B', 'B'); INSERT INTO rollen (id, persoon_id, rol, bron, aangemaakt) VALUES (7, 'baas', 'ITADM', 'club', '2026-01-01')`);
  assert.throws(() => na._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ZAALADM')`), /CHECK/);
  const voor = alles(na, 'SELECT * FROM rollen');
  na._sqlite.exec(lees('migratie-0.83.0.sql'));
  assert.deepEqual(alles(na, 'SELECT * FROM rollen'), voor);
  na._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ZAALADM')`);
  const vorm = (db) => alles(db, `SELECT type, name, sql FROM sqlite_master WHERE tbl_name = 'rollen' ORDER BY name`)
    .map((r) => ({ ...r, sql: r.sql?.replace(/--[^\n]*/g, '').replace(/["\s]+/g, '') }));
  assert.deepEqual(vorm(na), vorm(maak(nieuw)));
  na._sqlite.exec(lees('migratie-0.83.0.sql'));
  assert.equal(alles(na, 'SELECT * FROM rollen').length, 2);
});
