// Een coach vult zelf zijn ploeg aan (S115, 0.105.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import worker from '../src/index.js';
import { vrijHtml } from '../public/js/schermen/vrijespelers.js';

const U8 = 'BVBL1125G08  1';
const U8B = 'BVBL1125G08  2';
const LEDEN = 'RelatiesByOrgGuid';
// De vorm van RelatiesByOrgGuid, met verzonnen leden.
const lid = (relGuid, vnaam, naam, gebdat, cat, { orgLMS = 'BVBLSL, 01-07-2026', teams = [] } = {}) => ({
  relGuid, vnaam, naam, gebdat, lidNr: `9${relGuid.slice(4)}`, cat, orgLMS, teams: teams.map((teamGuid) => ({ teamGuid, naam: 'x', info: 'Speler', speelNivo: 1 })),
});
const LIJST = [
  lid('REL-1', 'Noor', 'Peeters', '03-04-2019', 'G08'), lid('REL-2', 'Zoë', 'Van Acker', '03-05-2021', 'G06'),
  lid('REL-3', 'Bas', 'Ouder', '03-04-2017', 'G10'), lid('REL-4', 'Tuur', 'Maes', '03-04-2018', 'G08'),
  lid('REL-5', 'Lotte', 'Bond', '03-04-2018', 'G08', { teams: [U8B] }), lid('REL-6', 'Rik', 'Lidmans', '03-04-2018', 'G08', { orgLMS: 'BVBLAL; 02-08-2022' }),
  lid('REL-7', 'Saar', 'Dubbel', '03-04-2018', 'G08'), lid('REL-8', 'Wim', 'Weg', '03-04-2018', 'G08'),
  lid('REL-9', 'Ali', 'Elders', '03-04-2018', 'G08', { teams: ['BVBL9999G08  1'] }), lid('REL-10', 'Kato', 'Bezet', '03-04-2018', 'G08'),
];

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', 'x', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd) VALUES ('${U8}', '2026-27', 'U8 A', 'G08', 1), ('${U8B}', '2026-27', 'U8 B', 'G08', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'Bea', 'Baas', 'baas@x.be'), ('coach', 'Cas', 'Coach', 'coach@x.be'), ('coach2', 'Co', 'Twee', 'coach2@x.be'),
      ('coord', 'Cor', 'Coord', 'coord@x.be'), ('pv', 'Piet', 'Ploeg', 'pv@x.be');
    INSERT INTO personen (id, voornaam, achternaam, geboortedatum, rel_guid, actief) VALUES ('tuur', 'Tuur', 'Maes', '2018-04-03', NULL, 1), ('saar', 'Saar', 'Dubbel', '2009-01-01', NULL, 1),
      ('wim', 'Wim', 'Weg', NULL, 'REL-8', 0), ('kato', 'Kato', 'Bezet', '2018-04-03', NULL, 1);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES ('kato', '${U8B}', '2026-27', 'club', 0);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('baas', 'ADMIN', NULL, NULL), ('coach', 'COACH', '${U8}', '2026-27'), ('coach2', 'COACH', '${U8B}', '2026-27'), ('pv', 'PLOEGV', '${U8}', '2026-27');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus'`);
  const mails = [];
  const vraag = async (pad, { wie = 'coach', body = null, leden = LIJST } = {}) => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      if (String(url).includes(LEDEN)) return Response.json(leden);
      mails.push(...[JSON.parse(o.body)].flat());
      return Response.json({ id: 'm', data: [] });
    };
    try {
      const r = await worker.fetch(new Request(`https://localhost${pad}`, { method: body ? 'POST' : 'GET', headers: { cookie: koekje(db, `${wie}@x.be`) }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: db, RESEND_API_KEY: 'x' }, {});
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const lijst = (o = {}) => vraag(`/api/admin/leden/vrij?team=${encodeURIComponent(o.team ?? U8)}`, o);
  const voegToe = (leden, o = {}) => vraag('/api/admin/leden/vrij', { ...o, body: { team_guid: o.team ?? U8, leden, uitvoeren: o.uitvoeren ?? true } });
  const ploeg = (guid = U8) => s.prepare(`SELECT p.voornaam || ' ' || ts.bron AS x FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id WHERE ts.team_guid = ? ORDER BY 1`).all(guid).map((r) => r.x);
  const aan = () => mails.splice(0).map((m) => [].concat(m.to)[0]).sort();
  return { s, vraag, lijst, voegToe, ploeg, mails, aan };
}

test('een coach ziet enkel spelers van de juiste leeftijd zonder ploeg, met naam en geboortejaar', async () => {
  const z = zetKlaar();
  const r = await z.lijst();
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, {
    ploeg: 'U8 A', moeilijk: 2, zelf_toegevoegd: [],
    spelers: [{ rel_guid: 'REL-1', naam: 'Noor Peeters', jaar: '2019' }, { rel_guid: 'REL-4', naam: 'Tuur Maes', jaar: '2018' }, { rel_guid: 'REL-2', naam: 'Zoë Van Acker', jaar: '2021' }],
  }, 'geen Lid, niet wie al ergens speelt, en wie niet zeker is enkel als aantal');
  assert.equal((await z.lijst({ leden: null })).status, 502);
});

test('enkel voor de eigen ploeg, en niet voor een ploegafgevaardigde', async () => {
  const z = zetKlaar();
  for (const [wie, team] of [['coach', U8B], ['coach2', U8], ['pv', U8], ['coach', 'bestaat niet']]) {
    assert.equal((await z.lijst({ wie, team })).status, 403, `${wie} ${team}`);
    assert.equal((await z.voegToe(['REL-1'], { wie, team })).status, 403, `${wie} ${team}`);
    assert.equal((await z.vraag('/api/admin/leden/vrij/weg', { wie, body: { team_guid: team, persoon_id: 'kato' } })).status, 403, `${wie} ${team}`);
  }
  // De volledige ledenlijst blijft voor de beheerder, en die ziet het deel van de coach niet.
  assert.equal((await z.vraag(`/api/admin/leden/kandidaten?team=${encodeURIComponent(U8)}`)).status, 403);
  const mag = async (wie) => (await z.vraag(`/api/admin/team-leden?team=${encodeURIComponent(U8)}`, { wie })).body.mag_toevoegen;
  assert.deepEqual([await mag('coach'), await mag('pv'), await mag('baas')], [true, false, false]);
  z.s.exec(`UPDATE teams SET gevolgd = 0`);
  assert.equal((await z.lijst()).status, 409);
});

test('eerst een overzicht, dan meteen in de ploeg, en de coördinator krijgt bericht', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coord', 'COORD', '${U8}', '2026-27')`);
  const plan = await z.voegToe(['REL-1', 'REL-4', 'REL-5'], { uitvoeren: false });
  assert.deepEqual(plan.body, { droogloop: true, ploeg: 'U8 A', erbij: ['Noor Peeters', 'Tuur Maes'], niet: 1 });
  assert.deepEqual([z.ploeg(), z.aan()], [[], []]);
  const uit = await z.voegToe(['REL-1', 'REL-4', 'REL-5', 'REL-3', 'REL-6', 'REL-9', 'REL-10', 'verzonnen']);
  assert.deepEqual(uit.body, { droogloop: false, ploeg: 'U8 A', erbij: ['Noor Peeters', 'Tuur Maes'], niet: 6 });
  assert.deepEqual(z.ploeg(), ['Noor club', 'Tuur club']);
  assert.equal(z.s.prepare(`SELECT rel_guid FROM personen WHERE id = 'tuur'`).get().rel_guid, 'REL-4', 'de gekende persoon, geen tweede fiche');
  assert.match(z.mails[0].text, /Cas Coach zette in U8 A: Noor Peeters, Tuur Maes\./);
  assert.deepEqual(z.aan(), ['coord@x.be']);
  assert.doesNotMatch(JSON.stringify(z.s.prepare(`SELECT details FROM logboek WHERE wat = 'speler zelf in de ploeg gezet'`).all()), /Peeters/);
  // Was er al iemand, dan hoort ook de rest van de begeleiding het, en niemand twee keer.
  await z.voegToe(['REL-2']);
  assert.deepEqual(z.aan(), ['coord@x.be', 'pv@x.be']);
  assert.equal((await z.voegToe([])).status, 400);
  assert.equal((await z.voegToe(Array.from({ length: 31 }, (_, i) => `x${i}`))).status, 400);
});

test('zonder coördinator krijgt de beheerder het bericht', async () => {
  const z = zetKlaar();
  await z.voegToe(['REL-1']);
  assert.deepEqual(z.aan(), ['baas@x.be']);
});

test('niemand krijgt twee berichten, en wie het zelf deed geen', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coord', 'COORD', '${U8}', '2026-27'), ('coord', 'PLOEGV', '${U8}', '2026-27'), ('coach', 'COORD', '${U8}', '2026-27')`);
  await z.voegToe(['REL-1']);
  assert.deepEqual(z.aan(), ['coord@x.be'], 'de eerste keer enkel de coördinator');
  await z.voegToe(['REL-2']);
  assert.deepEqual(z.aan(), ['coord@x.be', 'pv@x.be'], 'ook ploegverantwoordelijke: één bericht');
});

test('zette iemand de speler net zelf in de app, dan zegt de app dat je opnieuw moet kijken', async () => {
  const z = zetKlaar();
  z.s.exec(`CREATE TRIGGER net BEFORE INSERT ON personen BEGIN SELECT RAISE(ABORT, 'UNIQUE constraint failed: personen.rel_guid'); END`);
  const r = await z.voegToe(['REL-1']);
  assert.deepEqual([r.status, z.ploeg(), z.aan()], [409, [], []]);
});

test('kiezen twee coaches dezelfde speler, dan krijgt één ploeg hem', async () => {
  const z = zetKlaar();
  await z.voegToe(['REL-4'], { wie: 'coach2', team: U8B });
  assert.deepEqual((await z.voegToe(['REL-4'])).body.erbij, []);
  // Op hetzelfde moment: na het nakijken, voor het bewaren. De databank zelf houdt het tegen.
  const na = zetKlaar();
  na.s.exec(`CREATE TRIGGER tegelijk AFTER UPDATE OF rel_guid ON personen WHEN new.id = 'tuur' BEGIN
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES ('tuur', '${U8B}', '2026-27', 'club', 0); END`);
  const r = await na.voegToe(['REL-4']);
  assert.deepEqual([r.status, r.body.erbij, r.body.niet, na.ploeg(), na.aan()], [200, [], 1, [], []]);
});

test('weghalen kan enkel wie met de hand toegevoegd werd', async () => {
  const z = zetKlaar();
  await z.voegToe(['REL-1', 'REL-4']);
  z.s.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('bond', 'Bo', 'Bond'); INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES ('bond', '${U8}', '2026-27', 'vbl', 1)`);
  assert.deepEqual((await z.lijst()).body.zelf_toegevoegd.map((p) => p.naam), ['Noor Peeters', 'Tuur Maes']);
  z.aan();
  const weg = (persoon_id) => z.vraag('/api/admin/leden/vrij/weg', { body: { team_guid: U8, persoon_id } });
  assert.equal((await weg('bond')).status, 400);
  assert.equal((await weg('kato')).status, 404, 'zit in een andere ploeg');
  assert.equal((await weg('tuur')).status, 200);
  assert.deepEqual(z.ploeg(), ['Bo vbl', 'Noor club']);
  assert.deepEqual(z.aan(), ['baas@x.be', 'pv@x.be']);
  assert.ok((await z.lijst()).body.spelers.some((p) => p.naam === 'Tuur Maes'), 'en hij is weer vrij');
});

test('het scherm: aanvinken, weghalen, en niemand', () => {
  const html = vrijHtml({ spelers: [{ rel_guid: 'R"1', naam: '<b>Noor', jaar: '2019' }], moeilijk: 2, zelf_toegevoegd: [{ id: 'p1', naam: 'Tuur' }] });
  assert.match(html, /value="R&quot;1"[^]*&lt;b&gt;Noor[^]*2019[^]*Toevoegen aan mijn ploeg[^]*Nog 2 spelers kan enkel een beheerder[^]*data-vrijweg="p1"/);
  const leeg = vrijHtml({ spelers: [], moeilijk: 0, zelf_toegevoegd: [] });
  assert.match(leeg, /niemand van deze leeftijd/);
  assert.doesNotMatch(leeg, /<button|beheerder toevoegen/);
});
