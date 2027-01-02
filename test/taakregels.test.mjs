// Wie mag een taak bij een wedstrijd doen? (S130, 0.113.0) De regel zelf, en door de echte Worker.

import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { koekje } from './aanmelden.mjs';
import { maakDb } from './d1.mjs';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { AANSLUITEN_STANDAARD, taakRegel } from '../src/lib/taakregels.js';
import { kandidaatOpties } from '../public/js/schermen/aanwezigheid-beheer.js';

const DAG = plusDagen(brusselDatum(), 6);
const jaren = (n, dag = DAG) => `${Number(dag.slice(0, 4)) - n}${dag.slice(4)}`;

test('de regel: een lidnummer voor elke taak, en voor de ploegafgevaardigde ook de eigen club en 18 jaar', () => {
  const niet = (p, taak = 'klok') => taakRegel({ lid_nr: '123', geboortedatum: '1980-01-01', ...p }, taak, '2027-03-10').niet;
  for (const taak of ['klok', '24seconden', 'tablet', 'ploegafgevaardigde']) {
    assert.equal(niet({}, taak), null, taak);
    for (const leeg of [null, undefined, '', '  ']) assert.equal(niet({ lid_nr: leeg }, taak), 'lidnummer', taak);
  }
  // Lid bij een andere club: goed voor de tafel, niet als afgevaardigde.
  assert.deepEqual([niet({ lid_club: 'BBC Voorbeeld' }), niet({ lid_club: 'BBC Voorbeeld' }, 'ploegafgevaardigde')], [null, 'andereclub']);
  // 18 op de dag van de wedstrijd, niet vandaag.
  assert.deepEqual(['2009-03-10', '2009-03-11'].map((g) => niet({ geboortedatum: g }, 'ploegafgevaardigde')), [null, 'jong']);
  assert.equal(niet({ geboortedatum: '2015-01-01' }), null, 'aan de tafel is er geen leeftijd');
  assert.equal(niet({ geboortedatum: '2015-01-01', lid_nr: null }, 'ploegafgevaardigde'), 'jong', 'een lidnummer helpt hem niet');
  assert.deepEqual(taakRegel({ lid_nr: '1', geboortedatum: null }, 'ploegafgevaardigde', DAG), { niet: null, zonderDatum: true });
  assert.equal(taakRegel({ lid_nr: '1', geboortedatum: null }, 'klok', DAG).zonderDatum, false);
});

/** Kind speelt bij T1. Wie voor hem zorgt: Oli aangesloten, Zoe zonder nummer, Dan zonder geboortedatum, Jip wordt 18 de dag na de wedstrijd. Cas is de coach. */
function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club G14 A', 'U14 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, lid_nr, geboortedatum) VALUES
      ('cas', 'Cas', 'Coach', 'cas@x.be', '900001', '1980-01-01'), ('kind', 'Kim', 'Kind', NULL, '900002', '${jaren(13)}'), ('oli', 'Oli', 'Ouder', 'oli@x.be', '900003', '1980-01-01'),
      ('zoe', 'Zoe', 'Zonder', 'zoe@x.be', NULL, '1980-01-01'), ('dan', 'Dan', 'Datum', 'dan@x.be', '900004', NULL), ('jip', 'Jip', 'Jong', 'jip@x.be', '900005', '${jaren(18, plusDagen(DAG, 1))}');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('cas', 'COACH', 'T1', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('oli', 'kind'), ('zoe', 'kind'), ('dan', 'kind'), ('jip', 'kind');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${DAG}', '10:00', 1, 'Diest');
    INSERT INTO wedstrijdtaken (id, wedstrijd_id, taak) VALUES (1, 1, 'klok'), (2, 1, 'ploegafgevaardigde');
  `);
  const roep = async (wie, pad, body) => {
    const kop = { cookie: koekje(db, `${wie}@x.be`) };
    const res = await worker.fetch(
      new Request(`https://teamassist.clubassist.org${pad}`, body ? { method: 'POST', body: JSON.stringify(body), headers: { ...kop, 'content-type': 'application/json', origin: 'https://teamassist.clubassist.org' } } : { headers: kop }),
      { DB: db }, { waitUntil() {} });
    return { ...(await res.json()), status: res.status };
  };
  const wie = (id) => db._sqlite.prepare(`SELECT persoon_id FROM wedstrijdtaken WHERE id = ?`).get(id).persoon_id;
  return { db, roep, wie, neem: (p, id) => roep(p, '/api/mij/taak/opnemen', { wedstrijdtaak_id: id }) };
}

test('zelf opnemen: zonder lidnummer de weg naar aansluiten, zonder geboortedatum een melding, te jong een weigering', async () => {
  const z = zetKlaar();
  const nee = await z.neem('zoe', 1);
  assert.deepEqual([nee.status, nee.reden, nee.aansluiten, z.wie(1)], [409, 'lidnummer', AANSLUITEN_STANDAARD, null]);
  assert.match(nee.fout, /aangesloten zijn bij Basketbal Vlaanderen/);
  z.db._sqlite.exec(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('aansluiten_adres', 'https://club.example/lid-worden')`);
  assert.equal((await z.neem('zoe', 1)).aansluiten, 'https://club.example/lid-worden', 'elke club kiest haar eigen pagina');
  const jong = await z.neem('jip', 2);
  assert.deepEqual([jong.status, jong.reden, jong.aansluiten, z.wie(2)], [409, 'jong', undefined, null]);
  const zonder = await z.neem('dan', 2);
  assert.deepEqual([zonder.status, z.wie(2)], [200, 'dan']);
  assert.match(zonder.let_op, /minstens 18 jaar/);
  const goed = await z.neem('oli', 1);
  assert.deepEqual([goed.status, goed.let_op, z.wie(1)], [200, null, 'oli']);
});

test('de coach: dezelfde regel, de reden in de lijst, en wie de taak al had blijft staan', async () => {
  const z = zetKlaar();
  const wijs = (p, id) => z.roep('cas', '/api/admin/wedstrijdtaken/toewijzen', { wedstrijdtaak_id: id, persoon_id: p });
  assert.deepEqual([(await wijs('zoe', 1)).status, (await wijs('jip', 2)).status, z.wie(1)], [409, 409, null]);
  assert.match((await wijs('dan', 2)).let_op, /geen geboortedatum/);
  const lijst = await z.roep('cas', '/api/admin/wedstrijdtaken/kandidaten?wedstrijd_id=1');
  const zoe = lijst.kandidaten.find((p) => p.id === 'zoe');
  assert.deepEqual(zoe.niet, { tafel: 'lidnummer', ploegafgevaardigde: 'lidnummer' });
  assert.ok(!/90000|lid_nr|geboortedatum/.test(JSON.stringify(lijst)), 'het nummer en de datum zelf gaan niet mee');
  assert.match(kandidaatOpties(lijst.kandidaten, 'klok'), /<option value="zoe" disabled>Zoe Zonder \(/);
  assert.doesNotMatch(kandidaatOpties(lijst.kandidaten, 'klok'), /value="jip" disabled/);
  assert.match(kandidaatOpties(lijst.kandidaten, 'ploegafgevaardigde'), /value="jip" disabled/);
  // Van voor de regel er was.
  z.db._sqlite.exec(`UPDATE wedstrijdtaken SET persoon_id = 'zoe' WHERE id = 1`);
  const taken = (await z.roep('cas', '/api/admin/wedstrijdtaken?wedstrijd_id=1')).taken;
  assert.deepEqual([taken[0].persoon_id, /geen lidnummer/.test(taken[0].let_op)], ['zoe', true]);
});
