// De Youth Official Mentor (S128, 0.113.0), door de echte Worker, met de adressen die de schermen gebruiken.
//
// Het zwaartepunt: een mentor telt nergens mee als official, er is er hoogstens één per
// wedstrijd, en zijn bedrag staat apart.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { koekje } from './aanmelden.mjs';
import { maakDb } from './d1.mjs';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { rolKeuzeHtml } from '../public/js/schermen/aanduidingen.js';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const vandaag = brusselDatum();
const DAG = plusDagen(vandaag, 6);
const VORIGE = plusDagen(`${vandaag.slice(0, 7)}-01`, -3); // in de vorige maand
const MAAND = VORIGE.slice(0, 7);

/**
 * W1 en W2 (U12) spelen op hetzelfde uur in een andere zaal, W3 is voorbij. Yo fluit, Mo is mentor,
 * Bo allebei, Kim is een kind met de rol mentor en Ola haar ouder, Bea is Youth Official Admin.
 */
function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, officials) VALUES ('T12', 'S', 'Club G12 A', 'U12 A', 'G12', 1, 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum, tel_gsm) VALUES
      ('yo', 'Yo', 'Fluit', 'yo@x.be', '1999-01-01', '+32470000001'), ('mo', 'Mo', 'Mentor', 'mo@x.be', '1980-01-01', '+32470000002'),
      ('bo', 'Bo', 'Beide', 'bo@x.be', '1985-01-01', NULL), ('kim', 'Kim', 'Kind', NULL, '${Number(vandaag.slice(0, 4)) - 15}-01-01', NULL),
      ('ola', 'Ola', 'Kind', 'ola@x.be', '1980-01-01', NULL), ('bea', 'Bea', 'Baas', 'bea@x.be', '1980-01-01', NULL);
    INSERT INTO rollen (persoon_id, rol) VALUES ('yo', 'YO'), ('mo', 'MENTOR'), ('bo', 'YO'), ('bo', 'MENTOR'), ('kim', 'MENTOR'), ('bea', 'YOADM');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ola', 'kim');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst, vbl_acc_guid) VALUES
      (1, 'W1', 'T12', 'S', '${DAG}', '10:00', 1, 'Tienen', 'Zaal A', 'ZA'), (2, 'W2', 'T12', 'S', '${DAG}', '10:15', 1, 'Diest', 'Zaal B', 'ZB'),
      (3, 'W3', 'T12', 'S', '${VORIGE}', '10:00', 1, 'Aarschot', 'Zaal A', 'ZA');
    INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, scope) VALUES (1, 'G12', 1), (2, 'G12', 1), (3, 'G12', 1);
  `);
  const mails = [];
  const roep = async (wie, pad, body) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => {
      if (o?.body) mails.push(...[JSON.parse(o.body)].flat());
      return Response.json({ data: [], id: 'm' });
    };
    const wacht = [];
    try {
      const kop = { cookie: koekje(db, `${wie}@x.be`) };
      const res = await worker.fetch(
        new Request(`https://teamassist.clubassist.org${pad}`, body ? { method: 'POST', body: JSON.stringify(body), headers: { ...kop, 'content-type': 'application/json', origin: 'https://teamassist.clubassist.org' } } : { headers: kop }),
        { DB: db, RESEND_API_KEY: 'x' }, { waitUntil: (p) => wacht.push(p) });
      await Promise.all(wacht);
      return { ...(await res.json()), status: res.status };
    } finally {
      globalThis.fetch = echt;
    }
  };
  const aan = (wie, id = 1, meer = {}) => roep('bea', '/api/admin/officials/mentor', { wedstrijd_id: id, persoon_id: wie, ...meer });
  return { db, mails, roep, aan, een: (sql) => ({ ...db._sqlite.prepare(sql).get() }) };
}

test('een mentor geeft op waar hij kan komen; wie enkel fluit niet, en een ouder in de naam van zijn kind', async () => {
  const z = zetKlaar();
  assert.equal((await z.roep('yo', '/api/officials/mentor')).status, 403);
  assert.equal((await z.roep('mo', '/api/officials/wedstrijden')).status, 403, 'en een mentor fluit daarmee niet');
  const lijst = await z.roep('mo', '/api/officials/mentor');
  assert.deepEqual([lijst.status, lijst.wedstrijden.map((w) => w.id)], [200, [1, 2]]);
  assert.equal((await z.roep('mo', '/api/officials/mentor', { wedstrijd_id: 1, status: 'ja' })).status, 200);
  // Fluiten en begeleiden zijn twee aparte antwoorden.
  assert.equal((await z.roep('bo', '/api/officials/beschikbaarheid', { wedstrijd_id: 1, status: 'nee' })).status, 200);
  assert.equal((await z.roep('bo', '/api/officials/mentor', { wedstrijd_id: 1, status: 'ja' })).status, 200);
  assert.deepEqual(z.een(`SELECT (SELECT status FROM officials_beschikbaarheid WHERE persoon_id = 'bo') AS fluit, (SELECT status FROM officials_mentor_beschikbaarheid WHERE persoon_id = 'bo') AS mentor`), { fluit: 'nee', mentor: 'ja' });
  assert.equal((await z.roep('ola', '/api/officials/mentor', { wedstrijd_id: 2, status: 'ja', namens: 'kim' })).status, 200);
  assert.equal((await z.roep('ola', '/api/officials/mentor', { wedstrijd_id: 2, status: 'ja', namens: 'mo' })).status, 403);
  const mij = await z.roep('bo', '/api/mij');
  assert.equal(mij.rechten['officials.begeleiden'], '*');
  assert.match(rolKeuzeHtml(['fluiten', 'mentor'], 'mentor'), /Fluiten[\s\S]*Mentor/);
  assert.equal(rolKeuzeHtml(['mentor'], 'mentor'), '', 'wie maar één ding doet, kiest niet');
});

test('hoogstens één mentor, niet wie zelf fluit, en een botsing of een nee enkel na bevestigen', async () => {
  const z = zetKlaar();
  assert.equal((await z.roep('mo', '/api/admin/officials/mentor', { wedstrijd_id: 1, persoon_id: 'mo' })).status, 403);
  assert.match((await z.aan('yo')).fout, /geen Youth Official Mentor/);
  await z.roep('mo', '/api/officials/mentor', { wedstrijd_id: 1, status: 'nee' });
  assert.match((await z.aan('mo')).fout, /niet beschikbaar; bevestig/);
  const ja = await z.aan('mo', 1, { forceer: true });
  assert.deepEqual([ja.status, ja.verwittigd], [200, true]);
  assert.match(z.mails.at(-1).subject, /Mentor: U12 A — Tienen/);
  assert.match(z.mails.at(-1).text, /begeleidt als mentor[\s\S]*Zaal A/);
  assert.match((await z.aan('bo')).fout, /al een mentor/);
  // Op hetzelfde uur elders: een botsing, in de twee richtingen.
  assert.match((await z.aan('mo', 2)).fout, /staat al op .*als mentor.*bevestig/);
  assert.equal((await z.roep('bea', '/api/admin/officials/aanduiden', { wedstrijd_id: 1, persoon_id: 'yo' })).status, 200);
  await z.roep('bea', '/api/admin/officials/mentor/vrijgeven', { wedstrijd_id: 1 });
  assert.match(z.mails.at(-1).subject, /^Niet meer mentor/);
  await z.roep('bea', '/api/admin/officials/aanduiden', { wedstrijd_id: 1, persoon_id: 'bo', forceer: true });
  assert.match((await z.aan('bo', 1, { forceer: true })).fout, /fluit deze wedstrijd zelf/);
});

test('een mentor neemt geen plaats van een official in, en de official ziet wie hem begeleidt', async () => {
  const z = zetKlaar();
  await z.roep('mo', '/api/officials/mentor', { wedstrijd_id: 1, status: 'ja' });
  const voor = (await z.roep('bea', `/api/admin/officials/overzicht?maand=${DAG.slice(0, 7)}`)).wedstrijden.find((w) => w.id === 1);
  assert.deepEqual(voor.kan_begeleiden.map((p) => p.id), ['mo']);
  await z.aan('mo');
  await z.roep('bea', '/api/admin/officials/aanduiden', { wedstrijd_id: 1, persoon_id: 'yo' });
  const na = (await z.roep('bea', `/api/admin/officials/overzicht?maand=${DAG.slice(0, 7)}`)).wedstrijden.find((w) => w.id === 1);
  assert.equal(na.nodig, voor.nodig, 'hoeveel er fluiten, verandert niet door een mentor');
  assert.equal(na.mentor.naam, 'Mo Mentor');
  assert.deepEqual(na.toegewezen.map((p) => p.id), ['yo']);
  const yo = (await z.roep('yo', '/api/officials/wedstrijden')).wedstrijden;
  assert.deepEqual([yo.find((w) => w.id === 1).mentor.naam, yo.find((w) => w.id === 1).mentor.gsm], ['Mo Mentor', '+32470000002']);
  // Wie er niet staat, ziet de naam maar niet het nummer.
  assert.equal((await z.roep('bo', '/api/officials/wedstrijden')).wedstrijden.find((w) => w.id === 1).mentor.gsm, null);
  const agenda = (await z.roep('mo', '/api/mij/agenda')).agenda.filter((i) => i.soort === 'fluiten');
  assert.deepEqual(agenda.map((i) => [i.id, i.mentor]), [[1, true]]);
});

test('de vergoeding: één bedrag per wedstrijd, in een eigen regel naast wie floot', async () => {
  const z = zetKlaar();
  await z.roep('bea', '/api/admin/officials/aanduiden', { wedstrijd_id: 3, persoon_id: 'yo', forceer: true });
  assert.equal((await z.aan('mo', 3)).verwittigd, false, 'voorbij: een rechtzetting zonder bericht');
  const zonder = await z.roep('bea', `/api/admin/officials/facturatie/voorbeeld?maand=${MAAND}`);
  assert.equal(zonder.mentors_zonder_bedrag, 1, 'nul euro valt op voor het afsluiten');
  z.db._sqlite.exec(`UPDATE officials_categorieen SET tarief_cent = 1200 WHERE code = 'MENTOR'; UPDATE officials_categorieen SET tarief_cent = 2000 WHERE code = 'G12'`);
  const beeld = await z.roep('bea', `/api/admin/officials/facturatie/voorbeeld?maand=${MAAND}`);
  const per = JSON.stringify(beeld);
  assert.match(per, /Mo Mentor/);
  assert.match(per, /1200/);
  const dicht = await z.roep('bea', '/api/admin/officials/facturatie/afsluiten', { maand: MAAND });
  assert.equal(dicht.status, 200);
  const regels = z.db._sqlite.prepare(`SELECT persoon_id, cat_code, aantal, bedrag_cent FROM officials_vergoeding_regels ORDER BY persoon_id`).all().map((r) => ({ ...r }));
  assert.deepEqual(regels, [{ persoon_id: 'mo', cat_code: 'MENTOR', aantal: 1, bedrag_cent: 1200 }, { persoon_id: 'yo', cat_code: 'G12', aantal: 1, bedrag_cent: 2000 }]);
  assert.deepEqual([z.een(`SELECT COUNT(*) AS n FROM officials_mentor_verwerkt`).n, z.een(`SELECT COUNT(*) AS n FROM officials_vergoeding_verwerkt`).n], [1, 1]);
});

test('migratie-0.113.0.sql: alle rollen blijven, MENTOR kan erbij, en de vorige versie leest gewoon verder', () => {
  const nieuw = lees('schema.sql');
  const oud = nieuw.replaceAll("'YOPLUS', 'MENTOR'", "'YOPLUS'");
  const vorm = (db) => db._sqlite.prepare(`SELECT name, sql FROM sqlite_master WHERE tbl_name = 'rollen' OR tbl_name LIKE 'officials_mentor%' ORDER BY name`).all()
    .map((r) => [r.name, r.sql?.replace(/--[^\n]*/g, '').replace(/IFNOTEXISTS|["\s]+/gi, '')]);
  const db = maakDb({ metSchema: false });
  db._sqlite.exec(oud);
  db._sqlite.exec(`DROP TABLE officials_mentors; DROP TABLE officials_mentor_beschikbaarheid; DROP TABLE officials_mentor_verwerkt; DELETE FROM officials_categorieen WHERE code = 'MENTOR';
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('a', 'A', 'A');
    INSERT INTO rollen (id, persoon_id, rol, team_guid, seizoen, bron, aangemaakt, functie) VALUES (7, 'a', 'COACH', 'T', 'S', 'vbl', '2026-01-01', 'hoofd'), (9, 'a', 'YOPLUS', NULL, NULL, 'club', '2026-01-02', NULL)`);
  const rollen = () => db._sqlite.prepare('SELECT * FROM rollen ORDER BY id').all().map((r) => ({ ...r }));
  const voor = rollen();
  assert.throws(() => db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('a', 'MENTOR')`), /CHECK/);
  db._sqlite.exec(lees('migratie-0.113.0.sql'));
  assert.deepEqual(rollen(), voor);
  const vers = maakDb({ metSchema: false });
  vers._sqlite.exec(nieuw);
  assert.deepEqual(vorm(db), vorm(vers));
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('a', 'MENTOR')`);
  db._sqlite.exec(lees('migratie-0.113.0.sql'));
  assert.equal(rollen().length, 3, 'een tweede keer verliest niets');
  assert.equal(db._sqlite.prepare(`SELECT COUNT(*) AS n FROM officials_categorieen WHERE code = 'MENTOR'`).get().n, 1);
});
