// Leden van de bond met de hand in een ploeg zetten (S40, 0.90.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { leesAlleLeden, leesRegistratie } from '../src/lib/vbl.js';
import { moduleVanPad } from '../src/lib/modules.js';
import { ledenKandidaten, ledenToewijzen, pastBij } from '../src/routes/admin/ledentoewijzen.js';
import { ledenSync } from '../src/routes/admin/leden.js';
import { kandidatenHtml, voorstelHtml } from '../public/js/schermen/ledentoewijzen.js';

const U8 = 'BVBL1125G08  1';
const U12 = 'BVBL1125G12  3';
// De vorm van RelatiesByOrgGuid (nagekeken op 28 december 2026), met verzonnen leden.
const lid = (relGuid, vnaam, naam, gebdat, cat, orgLMS = 'BVBLSL, 01-07-2026', teams = []) => ({
  relGuid, vnaam, naam, gebdat, lidNr: `9${relGuid.slice(4)}`, cat, orgLMS, teams: teams.map(([teamGuid, info]) => ({ teamGuid, naam: 'x', info, speelNivo: 1 })),
});
const LEDEN = [
  lid('REL-1', 'Noor', 'Peeters', '03-04-2019', 'G08'),
  lid('REL-2', 'Zoë', 'Van Acker', '03-05-2021', 'G06'),
  lid('REL-3', 'Bas', 'Claes', '03-04-2017', 'G10'),
  lid('REL-4', 'Tuur', 'Maes', '03-04-2018', 'G08'),
  lid('REL-5', 'Lotte', 'Wouters', '03-04-2015', 'J12', undefined, [['BVBL1125G12  1', 'Speler']]),
  lid('REL-6', 'Rik', 'Lidmans', '03-04-1980', 'HSE', 'BVBLAL; 02-08-2022'),
  lid('REL-7', 'Saar', 'Dubbel', '03-04-2018', 'G08'),
  lid('REL-8', 'Wim', 'Weg', '03-04-2018', 'G08'),
];
const seizoen = { code: '2026-27' };

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', 'x', 1);
    INSERT INTO personen (id, voornaam, achternaam, geboortedatum) VALUES ('baas', 'B', 'Aas', NULL), ('tuur', 'Tuur', 'Maes', '2018-04-03'), ('saar', 'Saar', 'Dubbel', '2009-01-01');
    INSERT INTO personen (id, voornaam, achternaam, rel_guid, actief) VALUES ('wim', 'Wim', 'Weg', 'REL-8', 0);
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd) VALUES ('${U8}', '2026-27', 'U8 A', 'G08', 1), ('${U12}', '2026-27', 'U12 C', 'G12', 1),
      ('BVBL1125G12  1', '2026-27', 'U12 A', 'G12', 1), ('BVBL1125G08  2', '2026-27', 'U8 B', 'G08', 0);
  `);
  return db;
}

async function met(antwoord, doe) {
  const oud = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(antwoord), { status: 200 });
  try {
    const res = await doe();
    return { status: res.status, body: await res.json() };
  } finally {
    globalThis.fetch = oud;
  }
}
const kijk = (db, vraag, leden = LEDEN) => met(leden, () => ledenKandidaten({ db, seizoen, request: new Request(`https://x/?${new URLSearchParams(vraag)}`) }));
const wijs = (db, body, leden = LEDEN) => met(leden, () => ledenToewijzen({ db, seizoen, persoon: { id: 'baas' }, request: new Request('https://x', { method: 'POST', body: JSON.stringify(body) }) }));
const namen = (uit) => uit.body.leden.map((l) => l.naam);
const inPloeg = (db, guid = U8) => db._sqlite.prepare(`SELECT p.voornaam, ts.bron, ts.bij_bond FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id WHERE team_guid = ? ORDER BY 1`).all(guid).map((r) => ({ ...r }));

test('de registratie: Speler, Lid of R-BAB, met de datum', () => {
  assert.deepEqual(leesRegistratie('BVBLSL, 01-07-2026'), { soort: 'speler', sinds: '2026-07-01' });
  assert.deepEqual(leesRegistratie('BVBLAL; 02-08-2022'), { soort: 'lid', sinds: '2022-08-02' });
  assert.equal(leesRegistratie('BVBLRS, 01-07-2026').soort, 'r-bab');
  assert.deepEqual(leesRegistratie('IETS99, 01-07-2026'), { soort: null, sinds: '2026-07-01' });
  assert.deepEqual(leesRegistratie(null), { soort: null, sinds: null });
  assert.throws(() => leesAlleLeden([]), /leeg/);
});

test('welke categorie bij welke ploeg past', () => {
  assert.ok(pastBij('G08', 'G08') && pastBij('G08', 'G06') && pastBij('G12', 'J12') && pastBij('G12', 'M12') && pastBij('HSE', 'HSE') && pastBij('M14', 'M14'));
  assert.ok(!pastBij('G08', 'G10') && !pastBij('G10', 'G08') && !pastBij('HSE', 'DSE') && !pastBij('M14', 'J14') && !pastBij('ROL', 'HSE'));
});

test('de lijst: wie qua leeftijd past, en anderen op naam, ook zonder accenten', async () => {
  const db = zetKlaar();
  assert.deepEqual(namen(await kijk(db, { team: U8 })), ['Noor Peeters', 'Saar Dubbel', 'Tuur Maes', 'Wim Weg', 'Zoë Van Acker']);
  assert.deepEqual(namen(await kijk(db, { team: U8, zoek: 'claes' })), ['Bas Claes']);
  assert.deepEqual(namen(await kijk(db, { team: U8, zoek: 'acker zoe' })), ['Zoë Van Acker']);
  assert.equal((await kijk(db, { team: U8, zoek: 'a' })).status, 400);
  const [lotte] = (await kijk(db, { team: U12 })).body.leden;
  assert.deepEqual([lotte.ploegen, lotte.jaar, lotte.al, lotte.registratie.soort], [['U12 A'], '2015', false, 'speler']);
  assert.equal((await kijk(db, { team: 'bestaat niet' })).status, 404);
  assert.equal((await kijk(db, { team: U8 }, null)).status, 502);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM personen`).get().n, 4, 'kijken bewaart niemand');
});

test('toewijzen: eerst een voorstel, dan de spelers, en nooit een dubbele persoon', async () => {
  const db = zetKlaar();
  const leden = ['REL-1', 'REL-4', 'REL-7', 'REL-8', 'REL-weg'];
  const plan = await wijs(db, { team_guid: U8, leden });
  assert.equal(plan.body.droogloop, true);
  assert.deepEqual(inPloeg(db), []);
  const uit = (await wijs(db, { team_guid: U8, leden, uitvoeren: true })).body;
  assert.deepEqual([uit.nieuw, uit.gekend, uit.twijfel.map((t) => t.naam), uit.inactief, uit.weg], [['Noor Peeters'], ['Tuur Maes'], ['Saar Dubbel'], ['Wim Weg'], 1]);
  assert.deepEqual(inPloeg(db), [{ voornaam: 'Noor', bron: 'club', bij_bond: 0 }, { voornaam: 'Tuur', bron: 'club', bij_bond: 0 }]);
  const noor = db._sqlite.prepare(`SELECT rel_guid, lid_nr, geboortedatum FROM personen WHERE voornaam = 'Noor'`).get();
  assert.deepEqual({ ...noor }, { rel_guid: 'REL-1', lid_nr: '91', geboortedatum: '2019-04-03' });
  assert.equal(db._sqlite.prepare(`SELECT rel_guid FROM personen WHERE id = 'tuur'`).get().rel_guid, 'REL-4');
  // Een tweede keer doet niets meer, en in de lijst staat ze als al toegevoegd.
  assert.deepEqual((await wijs(db, { team_guid: U8, leden: ['REL-1'], uitvoeren: true })).body.al, ['Noor Peeters']);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM personen WHERE voornaam = 'Noor'`).get().n, 1);
  const lijst = (await kijk(db, { team: U8 })).body;
  assert.equal(lijst.leden.find((l) => l.rel_guid === 'REL-1').al, true);
  assert.deepEqual(lijst.zelf_toegevoegd.map((p) => p.naam), ['Noor Peeters', 'Tuur Maes']);
  assert.doesNotMatch(JSON.stringify(db._sqlite.prepare(`SELECT details FROM logboek`).all()), /Peeters/);
});

test('de nachtelijke ophaling laat een zelf toegevoegde speler staan', async () => {
  const db = zetKlaar();
  await wijs(db, { team_guid: U8, leden: ['REL-1'], uitvoeren: true });
  const bond = [...LEDEN, lid('REL-9', 'Fien', 'Nieuw', '01-01-2018', 'G08', undefined, [[U8, 'Speler']])];
  await met(bond, () => ledenSync({ db, seizoen, persoon: { id: 'baas' }, request: new Request('https://x/?uitvoeren=1', { method: 'POST' }) }));
  assert.deepEqual(inPloeg(db).map((r) => [r.voornaam, r.bron]), [['Fien', 'vbl'], ['Noor', 'club']]);
});

test('een Lid wordt nooit speler, wel ploegverantwoordelijke', async () => {
  const db = zetKlaar();
  const [rik] = (await kijk(db, { team: U8, zoek: 'lidmans' })).body.leden;
  assert.equal(rik.mag, false);
  const nee = await wijs(db, { team_guid: U8, leden: ['REL-6'], uitvoeren: true });
  assert.deepEqual([nee.body.geen_speler, inPloeg(db)], [['Rik Lidmans'], []]);
  assert.deepEqual(namen(await kijk(db, { team: U8, als: 'PLOEGV' })), [], 'geen lijst op leeftijd');
  assert.equal((await kijk(db, { team: U8, als: 'PLOEGV', zoek: 'lidmans' })).body.leden[0].mag, true);
  await wijs(db, { team_guid: U8, leden: ['REL-6'], als: 'PLOEGV', uitvoeren: true });
  assert.deepEqual({ ...db._sqlite.prepare(`SELECT rol, team_guid, bron FROM rollen`).get() }, { rol: 'PLOEGV', team_guid: U8, bron: 'club' });
  assert.deepEqual(inPloeg(db), []);
  assert.equal((await kijk(db, { team: U8, als: 'PLOEGV', zoek: 'lidmans' })).body.leden[0].al, true);
  assert.equal((await wijs(db, { team_guid: U8, leden: ['REL-6'], als: 'ADMIN' })).status, 400);
});

test('wat niet kan, en wie het mag', async () => {
  const db = zetKlaar();
  assert.equal((await wijs(db, { team_guid: U8, leden: [] })).status, 400);
  assert.equal((await wijs(db, { team_guid: U8, leden: Array.from({ length: 61 }, (_, i) => `x${i}`) })).status, 400);
  assert.equal((await wijs(db, { team_guid: 'BVBL1125G08  2', leden: ['REL-1'] })).status, 409, 'een ploeg die de app niet volgt');
  for (const pad of ['/api/admin/leden/kandidaten', '/api/admin/leden/toewijzen']) {
    assert.equal(ROUTES.find((r) => r.pad === pad).recht, 'leden.beheren');
    assert.equal(moduleVanPad(pad), 'leden');
  }
});

test('het scherm: per groep, een Lid niet aan te vinken, en namen veilig', async () => {
  const db = zetKlaar();
  await wijs(db, { team_guid: U8, leden: ['REL-1'], uitvoeren: true });
  const html = kandidatenHtml((await kijk(db, { team: U8 })).body);
  assert.match(html, /Nog zonder ploeg \(4\)/);
  assert.match(html, /Al in deze ploeg \(1\)/);
  assert.match(html, /Speler sinds 1\/7\/2026/);
  assert.match(html, /data-weg="[^"]+" data-naam="Noor Peeters"/);
  const lidHtml = kandidatenHtml((await kijk(db, { team: U8, zoek: 'lidmans' })).body, 'lidmans');
  assert.match(lidHtml, /value="REL-6" disabled/);
  assert.doesNotMatch(lidHtml, /data-doe="bekijk"/);
  assert.match(kandidatenHtml((await kijk(db, { team: U12 })).body), /nu in U12 A/);
  const plan = { ploeg: 'U8 A', als: 'SPELER', droogloop: true, nieuw: ['<b>x'], gekend: [], al: [], twijfel: [], inactief: [], geen_speler: [], weg: 0 };
  assert.match(voorstelHtml(plan), /1 speler in U8 A zetten/);
  assert.doesNotMatch(voorstelHtml(plan), /<b>x/);
  assert.doesNotMatch(voorstelHtml({ ...plan, nieuw: [] }), /data-doe="uitvoeren"/);
});
