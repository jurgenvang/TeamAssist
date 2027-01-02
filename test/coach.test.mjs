// Het scherm van de coach (S74), wat hij moet weten (S78), eerlijk verdelen (S79) en een
// selectie wijzigen na het publiceren (S80). Alles van 0.97.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { ledenSync } from '../src/routes/admin/leden.js';
import { teamKoppelen, teamOntkoppelen } from '../src/routes/admin/persoon.js';
import { aanwezigheidTonen, selectiePubliceren, selectieZetten } from '../src/routes/admin/aanwezigheid-beheer.js';
import { taakKandidaten } from '../src/routes/admin/wedstrijdtaken.js';
import { vervoerTonen } from '../src/routes/vervoer.js';
import { activiteitKaart, beurtTekst, kandidaatOpties, selectieVerschil, telTekst } from '../public/js/schermen/aanwezigheid-beheer.js';
import { nietIngevuld, nietIngevuldHtml } from '../public/js/schermen/ploeg.js';
import { vervoerHtml } from '../public/js/schermen/vervoer.js';

const dag = (n) => plusDagen(brusselDatum(), n);
const T1 = 'BVBL1125J16  1';
const T2 = 'BVBL1125G12  1';

/** T1 met drie spelers (rel A, B, C), coach Cas en ploegverantwoordelijke Pia; T2 nog leeg, ook van Cas. */
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd, selectie_aan) VALUES ('${T1}', 'S', 'U16 A', 'J16', 1, 1), ('${T2}', 'S', 'U12 A', 'G12', 1, 0);
    INSERT INTO personen (id, voornaam, achternaam, email, rel_guid) VALUES
      ('baas', 'Bea', 'Baas', 'bea@x.be', NULL), ('cas', 'Cas', 'Coach', 'cas@x.be', NULL), ('pia', 'Pia', 'Ploeg', 'pia@x.be', NULL), ('mia', 'Mia', 'Mama', 'mia@x.be', NULL), ('pol', 'Pol', 'Papa', 'pol@x.be', NULL),
      ('a', 'Ada', 'Een', 'a@x.be', 'A'), ('b', 'Bo', 'Twee', 'b@x.be', 'B'), ('c', 'Cis', 'Drie', 'c@x.be', 'C'), ('d', 'Dré', 'Vier', 'd@x.be', NULL);
    UPDATE personen SET lid_nr = '90000' || rowid; -- S130: wie een taak doet, is aangesloten
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('baas', 'ADMIN', NULL, NULL), ('cas', 'COACH', '${T1}', 'S'), ('cas', 'COACH', '${T2}', 'S'), ('pia', 'PLOEGV', '${T1}', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('a', '${T1}', 'S'), ('b', '${T1}', 'S'), ('c', '${T1}', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'a'), ('pol', 'b');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES
      (1, 'W1', '${T1}', 'S', '${dag(5)}', '10:00', 0, 'Diest'), (2, 'W2', '${T1}', 'S', '${dag(-6)}', '10:00', 0, 'Aarschot'), (3, 'W3', '${T1}', 'S', '${dag(-13)}', '10:00', 0, 'Leuven');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('leden_bron', 'club');
  `);
  const doe = async (fn, wie, { body = null, vraag = '', bond = null } = {}) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u) => Response.json(String(u).includes('resend') ? { id: 'm', data: [] } : bond);
    try {
      const r = await fn({
        db, env: { RESEND_API_KEY: 'x' }, persoon: wie ? { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) } : { id: null }, rechten: await rechtenVoor(db, wie ?? 'baas', 'S'), seizoen: { code: 'S', naam: 'Nu' },
        request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = echt; }
  };
  const berichten = () => { const r = s.prepare('SELECT persoon_id, onderwerp, inhoud FROM berichten ORDER BY id').all().map((x) => ({ ...x })); s.exec('DELETE FROM berichten'); return r; };
  return { db, s, doe, berichten };
}

const lid = (relGuid, vnaam, naam, ...teams) => ({ relGuid, vnaam, naam, gebdat: '01-01-2011', lidNr: null, teams: teams.map((teamGuid) => ({ teamGuid, naam: 'x', info: 'Speler', speelNivo: null })) });
const BOND = [lid('A', 'Ada', 'Een', T1), lid('B', 'Bo', 'Twee', T1), lid('C', 'Cis', 'Drie', T1), lid('Z', 'Zoë', 'Nieuw', T2)];

test('de nachtelijke lijst: coach en ploegverantwoordelijke horen wie erbij kwam en wie wegviel, één keer', async () => {
  const z = zetKlaar();
  const nacht = (bond) => z.doe(ledenSync, null, { vraag: '?uitvoeren=1', bond });
  assert.equal((await nacht(BOND)).status, 200);
  assert.deepEqual(z.berichten(), [], 'U12 A was nog leeg: dan is iedereen nieuw, en dat is geen nieuws');

  const anders = [...BOND.filter((l) => l.relGuid !== 'C'), lid('N', 'Nel', 'Net', T1)];
  assert.equal((await z.doe(ledenSync, null, { bond: anders })).status, 200);
  assert.deepEqual(z.berichten(), [], 'een droogloop zegt niemand iets');

  const uit = await nacht(anders);
  assert.ok(uit.body.ploegen.every((p) => !('anders' in p)), 'hulpvelden gaan niet naar buiten');
  const b = z.berichten();
  assert.deepEqual(b.map((x) => x.persoon_id).sort(), ['cas', 'pia']);
  assert.equal(b[0].onderwerp, 'Je ploeg is gewijzigd: U16 A');
  assert.match(b[0].inhoud, /^Nieuw bij U16 A: Nel Net\.\nNiet meer bij U16 A volgens Basketbal Vlaanderen: Cis Drie\. In de app blijft die naam staan\./);
  await nacht(anders);
  assert.deepEqual(z.berichten(), [], 'de volgende nacht niet nog eens');

  // Terug bij de bond is ook nieuws; in twee ploegen tegelijk is het één bericht.
  await nacht([...BOND, lid('N', 'Nel', 'Net', T1), lid('M', 'Mo', 'Meer', T2)]);
  const weer = z.berichten();
  assert.deepEqual(weer.map((x) => x.persoon_id).sort(), ['cas', 'pia']);
  const cas = weer.find((x) => x.persoon_id === 'cas');
  assert.match(cas.inhoud, /Nieuw bij U16 A: Cis Drie\./);
  assert.match(cas.inhoud, /Nieuw bij U12 A: Mo Meer\./);
  assert.doesNotMatch(weer.find((x) => x.persoon_id === 'pia').inhoud, /U12/);
});

test('met de hand toevoegen en weghalen meldt het ook, niet aan wie het deed, en niet voor een vorig seizoen', async () => {
  const z = zetKlaar();
  await z.doe(teamKoppelen, 'baas', { body: { persoon_id: 'd', team_guid: T1 } });
  assert.deepEqual(z.berichten().map((b) => [b.persoon_id, b.inhoud.split('\n')[0]]).sort(), [['cas', 'Nieuw bij U16 A: Dré Vier.'], ['pia', 'Nieuw bij U16 A: Dré Vier.']]);
  await z.doe(teamKoppelen, 'baas', { body: { persoon_id: 'd', team_guid: T1 } });
  assert.deepEqual(z.berichten(), [], 'stond er al in');
  await z.doe(teamOntkoppelen, 'cas', { body: { persoon_id: 'd', team_guid: T1 } });
  assert.deepEqual(z.berichten().map((b) => [b.persoon_id, b.inhoud.split('\n')[0]]), [['pia', 'Niet meer bij U16 A: Dré Vier.']]);
  z.s.exec(`UPDATE seizoenen SET actief = 0; INSERT INTO seizoenen (code, naam, actief) VALUES ('S2', 'Later', 1)`);
  await z.doe(teamKoppelen, 'baas', { body: { persoon_id: 'd', team_guid: T1 } });
  assert.deepEqual(z.berichten(), []);
});

test('na het publiceren krijgt enkel wie erbij komt of wegvalt bericht', async () => {
  const z = zetKlaar();
  const zet = (id, persoon_ids) => z.doe(selectieZetten, 'cas', { body: { wedstrijd_id: id, persoon_ids } });
  assert.equal((await zet(1, ['a', 'b'])).body.verwittigd, 0);
  assert.deepEqual(z.berichten(), [], 'een klad is van de coach alleen');
  await z.doe(selectiePubliceren, 'cas', { body: { wedstrijd_id: 1 } });
  assert.equal(z.berichten().length, 3);
  const uit = await z.doe(selectiePubliceren, 'cas', { body: { wedstrijd_id: 1 } });
  assert.deepEqual([uit.status, z.berichten()], [200, []], 'twee keer tikken mailt de ploeg geen twee keer');

  assert.equal((await zet(1, ['a', 'c'])).body.verwittigd, 2);
  const b = z.berichten();
  assert.deepEqual(b.map((x) => x.persoon_id).sort(), ['b', 'c'], 'Ada was erbij en blijft erbij');
  assert.match(b.find((x) => x.persoon_id === 'c').inhoud, /^Je staat nu wel op de selectie voor de wedstrijd van \p{L}+ \d+ \p{L}+ om 10:00 tegen Diest\./u);
  assert.match(b.find((x) => x.persoon_id === 'b').inhoud, /^Je staat niet meer op de selectie/);
  assert.equal((await zet(1, ['c', 'a'])).body.verwittigd, 0);
  assert.deepEqual(z.berichten(), []);

  z.s.exec(`UPDATE wedstrijden SET selectie_gepubliceerd = 1 WHERE id = 2`);
  await zet(2, ['a']);
  assert.deepEqual(z.berichten(), [], 'na de wedstrijd is het een rechtzetting');
});

test('bij de selectie staat hoe vaak iemand er al bij was, van wat gepubliceerd is', async () => {
  const z = zetKlaar();
  const lees = async (id = 1) => (await z.doe(aanwezigheidTonen, 'cas', { vraag: `?soort=wedstrijd&activiteit=${id}` })).body.selectie;
  assert.deepEqual([(await lees()).van, (await lees()).keer], [0, {}]);
  z.s.exec(`INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'c'), (2, 'a'), (2, 'b'), (3, 'a');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, selectie_gepubliceerd, status) VALUES (4, 'W4', '${T1}', 'S', '${dag(-20)}', '10:00', 0, 1, 'afgelast'), (5, 'W5', '${T1}', 'S', '${dag(-21)}', '10:00', 0, 1, 'gepland');
    INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (4, 'c');
    UPDATE wedstrijden SET selectie_gepubliceerd = 1 WHERE id IN (1, 2)`);
  const { van, keer } = await lees();
  assert.deepEqual([van, keer], [2, { a: 1, b: 1 }], 'W3 was een klad, W4 ging niet door, W5 had een lege selectie, en deze zelf telt niet');
  assert.equal(beurtTekst('a', { van, keer }), 'al 1 van de 2 keer erbij');
  assert.equal(beurtTekst('c', { van, keer }), 'al 0 van de 2 keer erbij');
  assert.equal(beurtTekst('a', { van: 0 }), '');
});

test('bij een taak: de ouders van de ploeg eerst, wie het minst deed bovenaan', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO wedstrijdtaken (wedstrijd_id, taak, persoon_id) VALUES (1, 'klok', 'pol'), (2, 'klok', 'mia'), (2, 'tablet', 'mia'), (3, 'klok', 'mia'), (3, 'tablet', 'd')`);
  const { kandidaten } = (await z.doe(taakKandidaten, 'cas', { vraag: '?wedstrijd_id=1' })).body;
  assert.deepEqual(kandidaten.slice(0, 2).map((k) => [k.id, k.ouder, k.keer]), [['pol', true, 0], ['mia', true, 2]], 'twee taken op één dag is één keer; deze wedstrijd telt niet');
  assert.deepEqual(kandidaten.slice(2).map((k) => k.ouder), Array(7).fill(false));
  assert.deepEqual(kandidaten.slice(2, 4).map((k) => k.id), ['baas', 'cas'], 'de rest op naam, ook wie al iets deed');
  const html = kandidaatOpties(kandidaten);
  assert.match(html, /^<optgroup label="Ouders van deze ploeg"><option value="pol">Pol Papa<\/option><option value="mia">Mia Mama \(al 2 keer\)<\/option><\/optgroup><optgroup label="Andere leden">/);
  assert.doesNotMatch(kandidaatOpties(kandidaten.slice(2)), /optgroup/);
});

test('bij het vervoer ziet de begeleiding wie al reed, een ouder niet', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO vervoer_autos (wedstrijd_id, persoon_id, plaatsen) VALUES (1, 'pol', 3), (2, 'mia', 3), (3, 'mia', 3), (3, 'pol', 3)`);
  const lees = async (wie) => (await z.doe(vervoerTonen, wie, { vraag: '?wedstrijd=1' })).body;
  const coach = await lees('cas');
  assert.deepEqual(coach.reed, [{ naam: 'Mia Mama', keer: 2 }, { naam: 'Pol Papa', keer: 1 }]);
  assert.match(vervoerHtml(coach), /<b>Reden dit seizoen al:<\/b> Mia Mama \(2 keer\), Pol Papa \(1 keer\)/);
  assert.equal((await lees('mia')).reed, null);
});

test('een voorbije training waar niemand iets aantikte, krijgt een teken', () => {
  const nu = new Date('2026-12-10T21:00:00');
  const t = (id, datum, rest = {}) => ({ id, datum, begin: '19:00', einde: '20:30', status: 'gepland', ...rest });
  const p = {
    mag: { vaststellen: true }, spelers: 8, antwoorden: [{ soort: 'training', id: 2, ja: 3, nee: 1, vast: 4 }, { soort: 'training', id: 1, ja: 5, nee: 0, vast: 0 }, { soort: 'wedstrijd', id: 4, vast: 3 }],
    trainingen: [t(1, '2026-12-08'), t(2, '2026-12-09'), t(3, '2026-12-07', { status: 'afgelast' }), t(4, '2026-12-10'), t(5, '2026-12-10', { einde: '21:30' }), t(6, '2026-12-11')],
  };
  assert.deepEqual(nietIngevuld(p, nu).map((x) => x.id), [1, 4], 'met enkel antwoorden is er nog niets vastgesteld; wat bezig is of nog komt, telt niet');
  assert.deepEqual(nietIngevuld({ ...p, mag: {} }, nu), [], 'wie niets kan aantikken, krijgt geen vraag');
  assert.deepEqual(nietIngevuld({ ...p, spelers: 0 }, nu), []);
  assert.match(nietIngevuldHtml(nietIngevuld(p, nu)), /data-aanwezigheid="training" data-id="1">training van/);
  assert.equal(nietIngevuldHtml([]), '');
});

test('op de kaart staat één knop, de rest achter Meer; boven twaalf spelers volgt een waarschuwing', () => {
  const a = { id: 7, datum: '2026-12-10', begin: '19:00', status: 'gepland', naam_kort: 'U16 A' };
  const alles = activiteitKaart('training', a, { wijzigen: true, nota: true });
  assert.match(alles, /Aanwezigheid →<\/button><details class="kaartmeer"><summary>Meer<\/summary>.*Afgelasten of verplaatsen.*Nota toevoegen.*<\/details>/s);
  assert.doesNotMatch(activiteitKaart('training', a), /Meer/);
  assert.equal(telTekst(1), '1 speler gekozen.');
  assert.equal(telTekst(12), '12 spelers gekozen.');
  assert.match(telTekst(13), /^13 spelers gekozen\. Op het wedstrijdblad van de bond mogen er hoogstens 12\.$/);
  assert.deepEqual(selectieVerschil(['a', 'b'], ['b', 'c']), { bij: ['c'], weg: ['a'] });
});
