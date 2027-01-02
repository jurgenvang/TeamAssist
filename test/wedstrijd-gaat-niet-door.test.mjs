// Een wedstrijd die niet doorgaat (S101, 0.103.0): van de kalender van de bond, uitgesteld of forfait.
// Tegen de echte route, met een nagemaakte bond, en tegen de echte Worker voor het scherm.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { maakWorker } from '../src/index.js';
import { wedstrijdenSync } from '../src/routes/admin/wedstrijden.js';
import { officialsSync } from '../src/officials/sync-route.js';
import { tekstToestanden } from '../src/lib/wedstrijdbericht.js';
import { vertaalBericht } from '../src/lib/vertalen.js';
import { kaart, gaatNietDoor, statusRegel } from '../public/js/kaart.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';

const dag = (n) => plusDagen(brusselDatum(), n);
const seizoen = { code: '2026-27', naam: 'S' };
const w = (guid, n, extra = {}) => ({
  guid, tTGUID: 'T1', tTNaam: 'Bears', tUGUID: 'X', tUNaam: `Club ${guid}`, datumString: dag(n).split('-').reverse().join('-'),
  beginTijd: '10.30', accGUID: 'A', accNaam: 'Ter Bank', gespeeld: 'N', uitslag: '', wedOff: [], ...extra,
});
const uit = (guid, n, extra = {}) => w(guid, n, { tTGUID: 'X', tTNaam: `Club ${guid}`, tUGUID: 'T1', tUNaam: 'Bears', accNaam: 'De Komeet', ...extra });
const WEG = { datumString: '', beginTijd: '' };

/** Zes wedstrijden: W1 (over 5 dagen) en U1 (uit, over 6 dagen) waarover het gaat, en vier die gewoon blijven. */
async function zetKlaar({ modus = 'normaal', automatisch = '0' } = {}) {
  const db = maakDb();
  const sql = (q) => db._sqlite.exec(q);
  const rest = [w('R1', 12), w('R2', 19), w('R3', 26), w('R4', 33)];
  const bond = { lijst: [w('W1', 5), uit('U1', 6), ...rest], rest };
  sql(`
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('stille_periodes', '[{"van_dag":"99-01","tot_dag":"99-02"}]'),
      ('bericht_modus', '${modus}'), ('officials_automatisch', '${automatisch}'), ('bericht_omleidadres', 'test@x.be');
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', 'S', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES ('T1', '2026-27', 'Bears G14 A', 'U14 A', 'G14', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('ada', 'Ada', 'A', 'ada@x.be', '1990-01-01'), ('kim', 'Kim', 'K', NULL, '${dag(-4000)}'), ('mama', 'Mia', 'M', 'mama@x.be', '1980-01-01'),
      ('coach', 'Carl', 'C', 'coach@x.be', '1980-01-01'), ('klok', 'Kobe', 'K', 'klok@x.be', '1980-01-01'), ('ref', 'Rik', 'R', 'ref@x.be', '1980-01-01'),
      ('fan', 'Fem', 'F', 'fan@x.be', '1980-01-01'), ('vreemd', 'Vic', 'V', 'vreemd@x.be', '1980-01-01');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('ada', 'T1', '2026-27'), ('kim', 'T1', '2026-27');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', '2026-27');
    INSERT INTO mijnclub_ploegen (persoon_id, team_guid, op_de_hoogte) VALUES ('fan', 'T1', 1);`);
  const metNet = async (antwoord, doe) => {
    const mails = [];
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      if (String(url).includes('resend.com')) {
        mails.push(...[JSON.parse(o.body)].flat().map((m) => ({ ...m, to: [m.to].flat()[0] })));
        return new Response('{"id":"x","data":[]}');
      }
      return new Response(JSON.stringify(antwoord));
    };
    try {
      const r = await (await doe()).json();
      return { r, mails, aan: mails.map((m) => m.to).sort(), van: (a) => mails.find((m) => m.to === a) };
    } finally {
      globalThis.fetch = oud;
    }
  };
  const ctx = { db, persoon: { id: null }, seizoen, env: { RESEND_API_KEY: 'x' } };
  const ronde = (q = '?uitvoeren=1') => metNet(bond.lijst, () => wedstrijdenSync({ ...ctx, request: new Request(`https://localhost/${q}`, { method: 'POST' }) }));
  const rondeOfficials = (lijst) => metNet(lijst, () => officialsSync({ ...ctx, request: new Request('https://localhost/?uitvoeren=1', { method: 'POST' }) }));
  const rij = (q) => { const r = db._sqlite.prepare(q).get(); return r && { ...r }; };
  await ronde();
  const id = (g) => rij(`SELECT id FROM wedstrijden WHERE wedstrijd_guid = '${g}'`).id;
  sql(`
    UPDATE wedstrijdtaken SET persoon_id = 'klok' WHERE wedstrijd_id = ${id('W1')} AND taak = 'klok';
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (${id('W1')}, 'ref');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door) VALUES ('wedstrijd', ${id('W1')}, 'T1', '2026-27', 'ada', 'SPELER', 'aanwezig', 'ada')`);
  const agenda = async (email) => (await (await maakWorker().fetch(new Request('https://localhost/api/mij/agenda', { headers: { cookie: await koekje(db, email) } }), { DB: db }, { waitUntil() {} })).json()).agenda;
  const stand = (g) => rij(`SELECT w.bij_bond, w.status, z.wat, z.forfait_van, z.gemeld FROM wedstrijden w LEFT JOIN wedstrijd_toestand z ON z.wedstrijd_id = w.id WHERE w.wedstrijd_guid = '${g}'`);
  return { db, sql, bond, ronde, rondeOfficials, rij, id, agenda, stand };
}
const rijPeriodes = (k) => k.rij(`SELECT waarde FROM instellingen WHERE sleutel = 'stille_periodes'`).waarde;
const PLOEG = ['ada@x.be', 'coach@x.be', 'fan@x.be', 'klok@x.be', 'mama@x.be'];

test('van de kalender van de bond: spelers, ouders, begeleiding, wie een taak heeft en wie de ploeg volgt', async () => {
  const k = await zetKlaar();
  k.bond.lijst = k.bond.lijst.filter((x) => x.guid !== 'W1');
  const { aan, van } = await k.ronde();
  assert.deepEqual(aan, PLOEG, 'de official krijgt het van YOAssist, een vreemde niets');
  assert.match(van('ada@x.be').subject, /^Gaat niet door: U14 A tegen Club W1, .* om 10:30$/);
  assert.match(van('ada@x.be').text, /10:30, Ter Bank\nBasketbal Vlaanderen haalde deze wedstrijd van de kalender\./);
  assert.match(van('mama@x.be').subject, /^Voor Kim: Gaat niet door/);
  assert.match(van('klok@x.be').text, /Je taak bij deze wedstrijd vervalt/);
  assert.doesNotMatch(van('ada@x.be').text, /taak|official/);
  assert.match(van('fan@x.be').text, /U14 A – Club W1 \(.*\) staat niet meer op de kalender/);
  assert.deepEqual(k.stand('W1'), { bij_bond: 0, status: 'gepland', wat: 'weg', forfait_van: null, gemeld: 1 });
  assert.equal(k.rij(`SELECT activiteit AS a FROM berichten WHERE persoon_id = 'ada' ORDER BY id DESC LIMIT 1`).a, null, 'geen knop naar een kaart die er niet meer is');
  assert.match(k.rij(`SELECT details FROM logboek WHERE wat = 'gaat niet door: W1'`).details, /niet meer op de kalender van de bond — 4 verwittigd/);
  assert.equal((await k.ronde()).aan.length, 0, 'de volgende ronde meldt niets meer');
  const agenda = await k.agenda('klok@x.be');
  assert.equal(agenda.filter((a) => a.soort === 'taak').length, 0, 'ook de taak staat er niet meer');
});

test('forfait, thuis en op verplaatsing: wie het gaf, één keer, en overal te zien', async () => {
  const k = await zetKlaar();
  k.bond.lijst = [w('W1', 5, { uitslag: ' 20-  0  BFOR' }), uit('U1', 6, { uitslag: ' 20-  0  BFOR' }), ...k.bond.rest];
  const { aan, van } = await k.ronde();
  assert.deepEqual(aan, PLOEG);
  assert.equal(van('ada@x.be').subject, '2 wedstrijden: gaan niet door of zijn uitgesteld');
  assert.match(van('ada@x.be').text, /Gaat niet door \(forfait\): U14 A tegen Club W1,.*\nEr is forfait gegeven door Club W1\./);
  assert.match(van('ada@x.be').text, /Club U1,.*\nEr is forfait gegeven door U14 A\./);
  assert.match(van('klok@x.be').subject, /^Gaat niet door \(forfait\): U14 A tegen Club W1/, 'enkel zijn wedstrijd');
  assert.equal(k.rij(`SELECT activiteit AS a FROM berichten WHERE persoon_id = 'klok' ORDER BY id DESC LIMIT 1`).a, `wedstrijd:${k.id('W1')}`);
  assert.deepEqual(k.stand('U1'), { bij_bond: 1, status: 'gepland', wat: 'forfait', forfait_van: 'uit', gemeld: 1 });
  assert.equal((await k.ronde()).aan.length, 0);
  // De officials kennen geen uitwedstrijden: het scherm haalt het uit wedstrijd_toestand.
  const [u1] = (await k.agenda('ada@x.be')).filter((a) => a.id === k.id('U1'));
  assert.deepEqual([u1.forfait, u1.antwoord_kan], ['uit', false]);
  assert.equal(gaatNietDoor(u1), true);
  const taak = (await k.agenda('klok@x.be')).find((a) => a.soort === 'taak');
  assert.equal(taak.forfait, 'uit', 'ook bij de taak');
});

test('de datum is weg bij de bond: uitgesteld, en met een nieuwe datum hoort iedereen het opnieuw', async () => {
  const k = await zetKlaar();
  k.bond.lijst = [w('W1', 5, WEG), uit('U1', 6), ...k.bond.rest];
  let r = await k.ronde();
  assert.deepEqual(r.aan, PLOEG);
  assert.match(r.van('ada@x.be').subject, /^Uitgesteld: U14 A tegen Club W1, /);
  assert.match(r.van('ada@x.be').text, /Een nieuwe datum is er nog niet: je krijgt bericht zodra/);
  assert.deepEqual(k.stand('W1'), { bij_bond: 1, status: 'afgelast', wat: 'uitgesteld', forfait_van: null, gemeld: 1 });
  const [kaartje] = (await k.agenda('ada@x.be')).filter((a) => a.id === k.id('W1'));
  assert.match(statusRegel(kaartje), /uitgesteld, nieuwe datum nog niet gekend/);
  assert.equal(kaartje.antwoord_kan, false);
  assert.equal((await k.ronde()).aan.length, 0);
  // Het hele jaar een stille periode, en ver weg: wie een nieuwe datum beloofd kreeg, krijgt ze toch.
  k.sql(`UPDATE instellingen SET waarde = '[{"van_dag":"01-01","tot_dag":"12-31"}]' WHERE sleutel = 'stille_periodes'`);
  k.sql(`UPDATE wedstrijden SET datum = '${dag(40)}' WHERE wedstrijd_guid = 'W1'`);
  k.bond.lijst = [w('W1', 60), uit('U1', 6), ...k.bond.rest];
  r = await k.ronde();
  assert.match(r.van('ada@x.be').subject, /^Wedstrijd verplaatst/);
  assert.equal(r.mails.filter((m) => m.to === 'ada@x.be').length, 1, 'niet ook nog eens dat ze toch doorgaat');
  assert.deepEqual(k.stand('W1'), { bij_bond: 1, status: 'gepland', wat: null, forfait_van: null, gemeld: null });
});

test('toch weer op de kalender: wie hoorde dat ze niet doorging, hoort ook dat', async () => {
  const k = await zetKlaar();
  const alles = k.bond.lijst;
  for (const [hoe, lijst] of [['weg', alles.filter((x) => x.guid !== 'W1')], ['uitgesteld', [w('W1', 5, WEG), ...alles.slice(1)]], ['forfait', [w('W1', 5, { uitslag: '  0- 20  AFOR' }), ...alles.slice(1)]]]) {
    k.bond.lijst = lijst;
    assert.deepEqual((await k.ronde()).aan, PLOEG, hoe);
    k.bond.lijst = alles;
    const { aan, van } = await k.ronde();
    assert.deepEqual(aan, PLOEG, hoe);
    assert.match(van('ada@x.be').subject, /^Gaat toch door: U14 A tegen Club W1/);
    assert.match(van('ada@x.be').text, /Kijk na of je antwoord nog klopt: https:/);
    assert.match(van('klok@x.be').text, /Je taak bij deze wedstrijd telt dus opnieuw/);
    assert.deepEqual(k.stand('W1'), { bij_bond: 1, status: 'gepland', wat: null, forfait_van: null, gemeld: null }, hoe);
  }
});

test('een andere reden om niet door te gaan is geen nieuws; van uitgesteld naar geschrapt wel', async () => {
  const k = await zetKlaar();
  const zonder = k.bond.lijst.filter((x) => x.guid !== 'W1');
  const met = (extra) => [w('W1', 5, extra), ...zonder];
  const reeks = async (...stappen) => {
    const uit = [];
    for (const lijst of stappen) { k.bond.lijst = lijst; uit.push((await k.ronde()).aan.length); }
    return uit;
  };
  assert.deepEqual(await reeks(met({ uitslag: ' 20-  0  BFOR' }), zonder, met({ uitslag: ' 20-  0  BFOR' })), [5, 0, 0]);
  assert.deepEqual(await reeks(met({}), met(WEG), zonder), [5, 5, 5]);
  assert.deepEqual(await reeks(met({})), [5], 'en na dat alles weet nog altijd iedereen dat ze toch doorgaat');
});

test('opnieuw aangemaakt onder een andere code: zelfde moment geen bericht, een ander moment met het nieuwe erbij', async () => {
  const k = await zetKlaar();
  const zonder = k.bond.lijst.filter((x) => x.guid !== 'W1');
  k.bond.lijst = [w('N1', 5, { tUNaam: 'Club W1' }), ...zonder];
  assert.deepEqual((await k.ronde()).aan, []);
  assert.equal(k.stand('W1').bij_bond, 0);
  k.bond.lijst = [w('N2', 8, { tUNaam: 'Club W1' }), w('ANDER', 9), ...zonder];
  const { van } = await k.ronde();
  assert.match(van('ada@x.be').text, new RegExp(`Er staat wel een andere op tegen dezelfde ploeg: .*${Number(dag(8).slice(8))} .*10:30, Ter Bank\\.`));
});

test('geen bericht over wat voorbij is, bij een storing, in een droogloop of ver vooruit in een stille periode', async () => {
  const k = await zetKlaar();
  const alles = k.bond.lijst;
  k.bond.lijst = [w('W1', 5, WEG), uit('U1', 6, WEG), w('R1', 12, WEG), ...k.bond.rest.slice(1)];
  const storing = await k.ronde();
  assert.deepEqual(storing.aan, []);
  assert.match(storing.r.ploegen[0].melding, /ontbrak de datum/);
  assert.equal(k.stand('W1').status, 'gepland');
  k.bond.lijst = alles.slice(1);
  assert.deepEqual((await k.ronde('')).aan, []);
  assert.equal(k.stand('W1').bij_bond, 1, 'een droogloop verandert niets');
  const periodes = rijPeriodes(k);
  k.sql(`UPDATE instellingen SET waarde = '[{"van_dag":"01-01","tot_dag":"12-31"}]' WHERE sleutel = 'stille_periodes'`);
  k.bond.lijst = alles.slice(0, -1);
  assert.deepEqual((await k.ronde()).aan, [], 'over 33 dagen, in een stille periode');
  assert.deepEqual([k.stand('R4').bij_bond, k.stand('R4').gemeld], [0, 0]);
  k.sql(`UPDATE instellingen SET waarde = '${periodes}' WHERE sleutel = 'stille_periodes'`);
  k.sql(`UPDATE wedstrijden SET datum = '${dag(-3)}', wijzigingshash = replace(wijzigingshash, '${dag(5)}', '${dag(-3)}') WHERE wedstrijd_guid = 'W1'`);
  k.bond.lijst = [w('W1', -3, { uitslag: ' 20-  0  BFOR' }), ...alles.slice(1, -1)];
  assert.deepEqual((await k.ronde()).aan, [], 'een forfait achteraf');
  assert.equal(k.stand('W1').forfait_van, 'uit');
  // De bond geeft plots nog de helft: een storing, geen zes afgelaste wedstrijden.
  k.bond.lijst = alles.slice(3, 5);
  assert.deepEqual((await k.ronde()).aan, []);
  assert.equal(k.stand('U1').bij_bond, 1);
});

test('forfait en meteen ook een ander uur: één bericht. Weg van voor deze versie en nu terug: stil weer zichtbaar', async () => {
  const k = await zetKlaar();
  k.bond.lijst = [w('W1', 5, { uitslag: ' 20-  0  BFOR', beginTijd: '12.00' }), ...k.bond.lijst.slice(1)];
  const { mails } = await k.ronde();
  assert.deepEqual(mails.filter((m) => m.to === 'ada@x.be').map((m) => m.subject.split(':')[0]), ['Gaat niet door (forfait)']);
  k.sql(`UPDATE wedstrijden SET bij_bond = 0 WHERE wedstrijd_guid = 'R1'`);
  assert.deepEqual((await k.ronde()).aan, []);
  assert.equal(k.stand('R1').bij_bond, 1);
});

test('lukt het versturen niet, dan staat het er toch', async () => {
  const k = await zetKlaar({ modus: 'uit' });
  k.bond.lijst = k.bond.lijst.filter((x) => x.guid !== 'W1');
  assert.deepEqual((await k.ronde()).aan, []);
  assert.equal(k.stand('W1').bij_bond, 0);
});

test('officials: na de overstap ook bericht als de wedstrijd weg is, bij een forfait niet twee keer', async () => {
  const k = await zetKlaar({ automatisch: '1' });
  const zonder = k.bond.lijst.filter((x) => x.guid !== 'W1');
  const alles = k.bond.lijst;
  k.bond.lijst = zonder;
  assert.match((await k.ronde()).van('ref@x.be').text, /Je hoeft niet te komen als official/);
  k.bond.lijst = alles;
  assert.match((await k.ronde()).van('ref@x.be').text, /Je aanduiding als official telt dus opnieuw/);
  k.bond.lijst = [w('W1', 5, { uitslag: ' 20-  0  BFOR' }), ...zonder];
  const { aan } = await k.ronde();
  assert.deepEqual(aan, PLOEG, 'dat bericht komt van officials/forfait.js');
});

test('een ploeg die enkel voor de officials opgehaald wordt: weg en terug', async () => {
  const k = await zetKlaar({ automatisch: '1' });
  k.sql(`UPDATE teams SET gevolgd = 0, officials = 1; INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('club_guid', 'BVBL1')`);
  k.db._sqlite.exec(`UPDATE wedstrijden SET wedstrijd_guid = 'BVBL2627' || wedstrijd_guid`);
  const alles = ['W1', 'R1', 'R2', 'R3', 'R4'].map((g, i) => w(`BVBL2627${g}`, 5 + (i && i * 7), { tUNaam: `Club ${g}` }));
  await k.rondeOfficials(alles);
  assert.deepEqual((await k.rondeOfficials(alles)).aan, []);
  const weg = await k.rondeOfficials(alles.slice(1));
  assert.match(weg.van('ref@x.be').subject, /^Gaat niet door: U14 A tegen Club W1/);
  assert.equal(k.stand('BVBL2627W1').bij_bond, 0);
  assert.match((await k.rondeOfficials(alles)).van('ref@x.be').subject, /^Gaat toch door/);
  assert.equal(k.stand('BVBL2627W1').bij_bond, 1, 'tot 0.102.0 bleef ze verborgen');
  await k.rondeOfficials(alles.slice(1));
  const anders = await k.rondeOfficials([{ ...alles[0], beginTijd: '12.00' }, ...alles.slice(1)]);
  assert.deepEqual(anders.mails.filter((m) => m.to === 'ref@x.be').map((m) => m.subject.split(':')[0]), ['Ander uur'], 'terug met een ander uur: één bericht');
  k.sql(`UPDATE instellingen SET waarde = '0' WHERE sleutel = 'officials_automatisch'`);
  assert.deepEqual((await k.rondeOfficials(alles.slice(1))).aan, [], 'YOAssist verwittigt nog');
});

test('het bericht staat ook volledig in het Frans', () => {
  const basis = { id: 1, datum: dag(5), begin: '10:30', thuis: true, tegenstander: 'Lier', locatie_tekst: 'Ter Bank', ploeg: { naam: 'U14 A' }, antwoorden: true };
  for (const extra of [{ wat: 'weg', vervangen: { ...basis, datum: dag(8) } }, { wat: 'uitgesteld' }, { wat: 'forfait', wie: 'beide' }, { wat: null }]) {
    const t = tekstToestanden([{ w: { ...basis, ...extra }, als: new Set(['speler', 'taak', 'official']) }], 'https://localhost');
    const fr = `${vertaalBericht(t.onderwerp, 'fr')}\n${vertaalBericht(t.inhoud, 'fr')}`;
    assert.doesNotMatch(fr, /\b(niet|wedstrijd|tegen|Gaat|Er|taak|om)\b/, fr);
  }
  assert.match(tekstToestanden([{ w: { ...basis, wat: 'forfait', wie: 'beide' }, als: new Set() }], '').inhoud, /door beide ploegen/);
});

test('op de kaart: een training is afgelast, een wedstrijd is uitgesteld', () => {
  assert.match(statusRegel({ status: 'afgelast' }), />afgelast</);
  assert.match(statusRegel({ status: 'afgelast', tegenstander: null }), />uitgesteld, nieuwe datum/);
  assert.match(kaart({ soort: 'wedstrijd', datum: dag(1), ploeg: 'U14 A', tegenstander: 'Lier', forfait: 'uit' }), /forfait-label/);
});
