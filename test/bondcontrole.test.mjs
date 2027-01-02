// De dagelijkse controle van wat de bond teruggeeft (0.73.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { OPROEPEN, controleerBond, isNieuws, vergelijkVorm, vreemdeWaarden } from '../src/lib/bondcontrole.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';

const W = { guid: 'W1', tTGUID: 'a', tTNaam: 'A', tUGUID: 'b', tUNaam: 'B', datumString: '01-11-2026', beginTijd: '10.30', accNaam: 'Zaal', accGUID: 'z', gespeeld: 'N', uitslag: '', wedOff: null, pouleNaam: 'P', wedID: '1' };
const GOED = () => ({
  OrgDetailByGuid: [{ naam: 'Club', website: 'x', teams: [{ guid: 'BVBL1125J14  1', naam: 'U14' }] }],
  RelatiesByOrgGuid: [{ relGuid: 'r', lidNr: '1', naam: 'Geheimenaam', vnaam: 'Kim', gebdat: '01-02-2015', cat: 'J12', orgLMS: 'BVBLSL, 01-07-2026', teams: [{ teamGuid: 't', info: 'Speler' }] }],
  OrgList: [{ guid: 'BVBL1125', naam: 'Club', plaats: 'Hier' }],
  TeamMatchesByGuid: [{ ...W }], OrgMatchesByGuid: [{ ...W }], TeamDetailByGuid: null,
});
const PAGINA = `var SA_FIELDS = {"AttributeFields":[{"ID":"signInName"},{"ID":"password"}]};
var SETTINGS = {"csrf":"c","transId":"t","api":"a","hosts":{"tenant":"/h.be/B2C","policy":"p"}};`;

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('BVBL1125G08  1', 'S', 'U8', 0), ('BVBL1125J14  1', 'S', 'U14', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'Bea', 'Baas', 'baas@x.be'), ('co', 'Co', 'Ach', 'co@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('co', 'YO');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const antwoord = GOED();
  const staat = { antwoord, pagina: PAGINA, site: 'var sboAccountToken = "Geheimesleutel"', stuk: new Set(), urls: [] };
  const fetcher = async (url, o) => {
    staat.urls.push(String(url));
    if (String(url).includes('b2clogin')) return new Response(staat.pagina);
    if (String(url).endsWith('/Home/Login')) return new Response(staat.site);
    if (String(url).endsWith('/DwfVgngByWedGuid')) { (staat.verslagen ??= []).push(JSON.parse(o.body).WedGUID); return new Response(JSON.stringify(staat.verslag)); }
    const naam = OPROEPEN.find((o) => String(url).includes(`/${o.naam}?`)).naam;
    if (staat.stuk.has(naam)) throw new TypeError('geen net');
    const a = staat.antwoord[naam];
    return a instanceof Response ? a.clone() : new Response(JSON.stringify(a));
  };
  const mails = [];
  const ronde = async () => {
    mails.length = 0;
    const oud = globalThis.fetch;
    globalThis.fetch = async (_u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
    try { return await controleerBond({ db, env: { RESEND_API_KEY: 'x' }, persoon: { id: null }, seizoen: { code: 'S' } }, fetcher); } finally { globalThis.fetch = oud; }
  };
  const rij = (o) => s.prepare('SELECT * FROM bond_controles WHERE oproep = ?').get(o);
  return { db, s, staat, ronde, mails, rij };
}

test('elke dag één keer, overdag, en nooit in een uur waarin de bond al veel oproepen vraagt', () => {
  const uren = [...Array(24).keys()].filter((u) => takenVoorUur(u, 3).includes('bondcontrole'));
  assert.deepEqual(uren, [10]);
  assert.ok(!takenVoorUur(10, 3).includes('bond'));
});

test('alles in orde: geen bericht, en enkel namen van velden bewaard', async () => {
  const { s, staat, ronde, mails, rij } = zetKlaar();
  const uit = await ronde();
  assert.equal(uit.wacht, '7 van 8 in orde; stuk: TeamDetailByGuid');
  assert.equal(mails.length, 0, 'van TeamDetailByGuid is het geweten');
  assert.equal(staat.urls.length, 8);
  assert.ok(staat.urls.some((u) => u.endsWith('TeamMatchesByGuid?teamguid=BVBL1125J14%20%201')), 'een gevolgde ploeg eerst');
  assert.deepEqual(JSON.parse(rij('RelatiesByOrgGuid').vorm), ['cat', 'gebdat', 'lidNr', 'naam', 'orgLMS', 'relGuid', 'teams', 'teams.info', 'teams.teamGuid', 'vnaam']);
  assert.ok(!JSON.stringify(s.prepare('SELECT * FROM bond_controles').all()).includes('Geheimenaam'));
  await ronde();
  assert.equal(mails.length, 0);
});

test('een nodig veld verdwijnt: één bericht aan de beheerders, en één als het terug is', async () => {
  const { s, staat, ronde, mails } = zetKlaar();
  await ronde();
  delete staat.antwoord.RelatiesByOrgGuid[0].gebdat;
  await ronde();
  assert.deepEqual(mails.flatMap((m) => m.to), ['baas@x.be']);
  assert.match(JSON.stringify(mails[0]), /RelatiesByOrgGuid \(spelers en staf ophalen\).*verdwenen en nodig: gebdat/);
  assert.ok(!JSON.stringify(mails).includes('Geheimenaam'));
  assert.equal(s.prepare(`SELECT afgehandeld FROM logboek WHERE wat = 'wijziging bij Basketbal Vlaanderen'`).get().afgehandeld, 0);
  await ronde();
  assert.equal(mails.length, 0, 'niet elke dag opnieuw');
  // Er komt nog iets bij: dat is wel nieuws.
  delete staat.antwoord.RelatiesByOrgGuid[0].lidNr;
  await ronde();
  assert.equal(mails.length, 1);
  staat.antwoord = GOED();
  await ronde();
  assert.match(JSON.stringify(mails), /werkt weer zoals voorheen/);
  await ronde();
  assert.equal(mails.length, 0);
});

test('ook de allereerste keer valt een ontbrekend veld op', async () => {
  const { staat, ronde, mails } = zetKlaar();
  delete staat.antwoord.OrgMatchesByGuid[0].pouleNaam;
  await ronde();
  assert.match(JSON.stringify(mails), /OrgMatchesByGuid.*pouleNaam/);
});

test('null of een andere pagina is een wijziging; geen antwoord pas de tweede dag', async () => {
  const { staat, ronde, mails, rij } = zetKlaar();
  await ronde();
  staat.antwoord.TeamMatchesByGuid = null;
  staat.antwoord.OrgMatchesByGuid = new Response('Geheimenaam');
  staat.pagina = '<html>Geheimenaam</html>';
  staat.antwoord.OrgDetailByGuid = new Response('Geheimenaam', { status: 404 });
  await ronde();
  const tekst = JSON.stringify(mails);
  assert.match(tekst, /TeamMatchesByGuid.*null/);
  assert.match(tekst, /Aanmeldpagina.*ziet er anders uit/);
  assert.match(tekst, /OrgMatchesByGuid.*geen bruikbaar antwoord meer/);
  assert.match(tekst, /OrgDetailByGuid.*status 404/);
  assert.ok(!tekst.includes('Geheimenaam'));
  staat.antwoord = GOED();
  staat.pagina = PAGINA;
  await ronde();

  staat.stuk.add('OrgMatchesByGuid');
  await ronde();
  assert.equal(mails.length, 0);
  assert.equal(rij('OrgMatchesByGuid').stand, 'onbereikbaar');
  await ronde();
  assert.match(JSON.stringify(mails), /antwoordt al 2 dagen niet/);
  await ronde();
  assert.equal(mails.length, 0);
  staat.stuk.clear();
  await ronde();
  assert.match(JSON.stringify(mails), /werkt weer/);
  // Eén slechte dag: ook het herstel is dan geen nieuws.
  staat.stuk.add('OrgMatchesByGuid');
  await ronde();
  staat.stuk.clear();
  await ronde();
  assert.equal(mails.length, 0);
});

test('TeamDetailByGuid: stuk is geen nieuws, terug open wel', async () => {
  const { staat, ronde, mails } = zetKlaar();
  await ronde();
  staat.antwoord.TeamDetailByGuid = [{ naam: 'x' }];
  await ronde();
  assert.match(JSON.stringify(mails), /TeamDetailByGuid.*werkt weer/);
});

test('een veld erbij of een ongebruikt veld weg: één keer melden, en verder', async () => {
  const { s, staat, ronde, mails } = zetKlaar();
  await ronde();
  staat.antwoord.OrgDetailByGuid[0].kleur = 'x';
  delete staat.antwoord.OrgDetailByGuid[0].website;
  await ronde();
  assert.match(JSON.stringify(mails), /verdwenen, niet gebruikt: website; nieuw: kleur/);
  assert.match(JSON.stringify(mails), /Je hoeft niets te doen/);
  assert.equal(s.prepare(`SELECT afgehandeld FROM logboek WHERE wat = 'wijziging bij Basketbal Vlaanderen'`).get().afgehandeld, 1);
  await ronde();
  assert.equal(mails.length, 0);
});

test('een lege lijst zegt niets over de velden erin', () => {
  const vroeger = ['a', 'teams', 'teams.guid'];
  assert.deepEqual(vergelijkVorm(['a', 'teams'], vroeger, ['teams.guid']), { stuk: [], weg: [], nieuw: [], vorm: vroeger });
  assert.deepEqual(vergelijkVorm([], vroeger, ['a']).stuk, []);
  // Voor het eerst iets in een lijst die altijd leeg was: geen wijziging.
  assert.deepEqual(vergelijkVorm(['a', 'b', 'b.c'], ['a', 'b'], []).nieuw, []);
  assert.deepEqual(vergelijkVorm(['a', 'b', 'b.c', 'b.d'], ['a', 'b', 'b.c'], []).nieuw, ['b.d']);
  assert.deepEqual(vergelijkVorm(['a'], ['a', 'x'], ['x']).vorm, ['a', 'x'], 'een nodig veld blijft verwacht');
});

test('een andere schrijfwijze valt op, een enkele rare waarde niet', () => {
  const w = OPROEPEN.find((o) => o.naam === 'OrgMatchesByGuid').waarden;
  assert.deepEqual(vreemdeWaarden([W, W, { ...W, datumString: '?' }], w), []);
  assert.deepEqual(vreemdeWaarden([W, { ...W, datumString: '?' }, { ...W, datumString: 'x' }], w), ['datumString']);
  assert.deepEqual(vreemdeWaarden([{ gespeeld: 'J', beginTijd: '' }], w), ['gespeeld']);
});

test('isNieuws: hetzelfde probleem één keer', () => {
  const nu = { stand: 'stuk', melding: 'x', dagen: 0 };
  assert.equal(isNieuws(null, nu), true);
  assert.equal(isNieuws({ gemeld: 1, stand: 'stuk', melding: 'x' }, nu), false);
  assert.equal(isNieuws({ gemeld: 1, stand: 'onbereikbaar', melding: 'x' }, nu), true);
  assert.equal(isNieuws(null, nu, true), false);
  assert.equal(isNieuws(null, { stand: 'ok' }), false);
});

test('de planner voert het uit en houdt het bij', async () => {
  const { db, s } = zetKlaar();
  const oud = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('geen net'); };
  try { await voerGeplandeTakenUit(['bondcontrole'], db, {}); } finally { globalThis.fetch = oud; }
  const run = s.prepare(`SELECT status, melding FROM taak_runs WHERE taak = 'bondcontrole'`).get();
  assert.equal(run.status, 'ok');
  assert.match(run.melding, /^0 van 8 in orde; onbereikbaar/);
});

test('het wedstrijdverloop: enkel van een echte reeks bij de senioren, zonder namen te bewaren', async () => {
  const { s, staat, ronde, mails, rij } = zetKlaar();
  s.exec(`
    INSERT INTO teams (guid, seizoen, naam) VALUES ('BVBL1125HSE  1', 'S', 'Heren');
    INSERT INTO standen (poule_guid, seizoen, rijen) VALUES ('REEKS', 'S', '[]'), ('JEUGD', 'S', '[]');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, uitslag) VALUES
      ('REEKSAB', 'BVBL1125HSE  1', 'S', '2026-10-01', '20:00', 1, '80-70'), ('REEKSAC', 'BVBL1125HSE  1', 'S', '2026-10-08', '20:00', 1, NULL),
      ('OEFENAB', 'BVBL1125HSE  1', 'S', '2026-10-09', '20:00', 1, '60-70'), ('JEUGDAB', 'BVBL1125J14  1', 'S', '2026-10-09', '10:00', 1, '60-70');`);
  const regel = { GebType: 10, GebStatus: 10, Index: 1, Periode: 1, Minuut: 1, TofU: 'T', RelGUID: 'Geheimenaam', RugNr: '7', Text: '2 (2-0)' };
  staat.verslag = { userList: 'Geheimenaam', GebNis: [regel] };
  assert.equal((await ronde()).wacht, '8 van 9 in orde; stuk: TeamDetailByGuid');
  assert.deepEqual(staat.verslagen, ['REEKSAB']);
  assert.ok(!JSON.stringify(s.prepare('SELECT * FROM bond_controles').all()).match(/Geheime/));
  staat.verslag = { GebNis: [{ ...regel, RugNr: undefined }] };
  await ronde();
  assert.match(JSON.stringify(mails), /DwfVgngByWedGuid \(het wedstrijdverloop\).*GebNis.RugNr/);
  staat.verslag = null;
  staat.site = '<html>';
  await ronde();
  assert.match(JSON.stringify(mails), /DwfVgngByWedGuid.*null/);
  assert.match(JSON.stringify(mails), /Site van de bond.*ziet er anders uit/);
  assert.equal(rij('Site van de bond').stand, 'stuk');
});
