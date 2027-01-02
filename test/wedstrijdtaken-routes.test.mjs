// De routes rond wedstrijdtaken (T1): tonen, toewijzen, probleem melden.
//
// Het zwaartepunt: toewijzen vraagt team.selectie.beheren op dát team (een
// coach van een andere ploeg kan er niet aan), en een probleem melden kan
// enkel voor je eigen taak — niet voor die van iemand anders.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { bouwRechten } from '../src/lib/rechten.js';
import { ROUTES } from '../src/index.js';
import {
  wedstrijdtakenTonen, wedstrijdtaakToewijzen, wedstrijdtaakProbleemMelden,
  taakKandidaten, wedstrijdtaakOpnemen, wedstrijdtaakTeruggeven,
} from '../src/routes/admin/wedstrijdtaken.js';
import { agenda } from '../src/routes/agenda.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { acties, item, takenHtml } from '../public/js/schermen/agenda.js';
import { metTaken } from '../public/js/schermen/gezin.js';
import { opgaveZetten } from '../src/routes/aanwezigheid-opgave.js';
import { afwezigheidOpgeven } from '../src/routes/afwezigheid.js';
import { werkTakenBij } from '../src/lib/taakaanwezig.js';

const T1 = 'BVBL1125J16  2';
const T2 = 'BVBL1125J18  1';
const seizoen = { code: '2026-27', naam: '2026-2027' };
const env = { RESEND_API_KEY: 'x' };

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES
      ('${T1}', '2026-27', 'J16 B'), ('${T2}', '2026-27', 'J18 A');
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('p-ouder', 'Ida', 'Peeters', 'ida@example.org'),
      ('p-coach', 'Co', 'Ach', 'coach@example.org'),
      ('p-inactief', 'Niet', 'Meer', 'weg@example.org');
    UPDATE personen SET actief = 0 WHERE id = 'p-inactief';
    UPDATE personen SET lid_nr = '90000' || rowid, geboortedatum = '1985-01-01'; -- S130: aangesloten en volwassen
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('p-coach', 'COACH', '${T1}', '2026-27');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander)
         VALUES ('W1', '${T1}', '2026-27', '2026-09-12', '10:30', 1, 'Gastploeg');
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak) VALUES (1, 'klok'), (1, '24seconden'), (1, 'ploegafgevaardigde');
  `);
  return db;
}

const coachRechten = bouwRechten({ rollen: [{ rol: 'COACH', team_guid: T1 }] });
const andereCoachRechten = bouwRechten({ rollen: [{ rol: 'COACH', team_guid: T2 }] });
const vreemdeRechten = bouwRechten();

function verzoek(pad, body) {
  return new Request(`https://x${pad}`, {
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  });
}

function stilleFetch() {
  return async () => new Response('{}', { status: 200 });
}

// --- tonen ------------------------------------------------------------------

test('de routes staan in de routetabel', () => {
  for (const pad of [
    '/api/admin/wedstrijdtaken',
    '/api/admin/wedstrijdtaken/toewijzen',
    '/api/admin/wedstrijdtaken/probleem', '/api/mij/taak/opnemen', '/api/mij/taak/teruggeven',
  ]) {
    assert.ok(ROUTES.find((r) => r.pad === pad), pad);
  }
});

test('een coach ziet de taakslots van zijn eigen wedstrijd', async () => {
  const db = zetKlaar();
  const res = await wedstrijdtakenTonen({
    db, rechten: coachRechten, seizoen, request: verzoek('/x?wedstrijd_id=1'),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.taken.length, 3);
  assert.deepEqual(body.taken.map((t) => t.taak).sort(), ['24seconden', 'klok', 'ploegafgevaardigde']);
});

test('een onbezet taakslot toont geen naam', async () => {
  const db = zetKlaar();
  const res = await wedstrijdtakenTonen({ db, rechten: coachRechten, seizoen, request: verzoek('/x?wedstrijd_id=1') });
  const body = await res.json();
  assert.ok(body.taken.every((t) => t.persoon_id === null && t.persoon_naam === null));
});

test('een coach van een ander team ziet de taken niet', async () => {
  const db = zetKlaar();
  const res = await wedstrijdtakenTonen({
    db, rechten: andereCoachRechten, seizoen, request: verzoek('/x?wedstrijd_id=1'),
  });
  assert.equal(res.status, 403);
});

test('zonder enige rol: geen toegang', async () => {
  const db = zetKlaar();
  const res = await wedstrijdtakenTonen({ db, rechten: vreemdeRechten, seizoen, request: verzoek('/x?wedstrijd_id=1') });
  assert.equal(res.status, 403);
});

test('een onbestaande wedstrijd geeft 404', async () => {
  const db = zetKlaar();
  const res = await wedstrijdtakenTonen({ db, rechten: coachRechten, seizoen, request: verzoek('/x?wedstrijd_id=999') });
  assert.equal(res.status, 404);
});

// --- toewijzen --------------------------------------------------------------

async function wijsToe(db, body, rechten = coachRechten) {
  const oude = globalThis.fetch;
  globalThis.fetch = stilleFetch();
  try {
    return await wedstrijdtaakToewijzen({
      db, persoon: { id: 'p-coach' }, rechten, seizoen, env, request: verzoek('/x', body),
    });
  } finally {
    globalThis.fetch = oude;
  }
}

test('een coach wijst een clublid toe aan een taak', async () => {
  const db = zetKlaar();
  const res = await wijsToe(db, { wedstrijdtaak_id: 1, persoon_id: 'p-ouder' });
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM wedstrijdtaken WHERE id = 1`).get();
  assert.equal(rij.persoon_id, 'p-ouder');
  assert.equal(rij.toegewezen_door, 'p-coach');
  assert.ok(rij.toegewezen_tijdstip);
});

test('om het even welk actief clublid komt in aanmerking, ook zonder band met dat team', async () => {
  const db = zetKlaar();
  // p-ouder hangt aan geen enkel team — dat mag, zo is het uitgeklaard.
  const res = await wijsToe(db, { wedstrijdtaak_id: 1, persoon_id: 'p-ouder' });
  assert.equal(res.status, 200);
});

test('een inactieve persoon kan niet toegewezen worden', async () => {
  const db = zetKlaar();
  const res = await wijsToe(db, { wedstrijdtaak_id: 1, persoon_id: 'p-inactief' });
  assert.equal(res.status, 400);
  assert.equal(db._sqlite.prepare(`SELECT persoon_id FROM wedstrijdtaken WHERE id = 1`).get().persoon_id, null);
});

test('een coach van een ander team kan niet toewijzen', async () => {
  const db = zetKlaar();
  const res = await wijsToe(db, { wedstrijdtaak_id: 1, persoon_id: 'p-ouder' }, andereCoachRechten);
  assert.equal(res.status, 403);
  assert.equal(db._sqlite.prepare(`SELECT persoon_id FROM wedstrijdtaken WHERE id = 1`).get().persoon_id, null);
});

test('toewijzen aan een onbestaande persoon geeft 404', async () => {
  const db = zetKlaar();
  const res = await wijsToe(db, { wedstrijdtaak_id: 1, persoon_id: 'bestaat-niet' });
  assert.equal(res.status, 404);
});

test('toewijzen aan een onbestaande taak geeft 404', async () => {
  const db = zetKlaar();
  const res = await wijsToe(db, { wedstrijdtaak_id: 999, persoon_id: 'p-ouder' });
  assert.equal(res.status, 404);
});

test('de toegewezen persoon krijgt een bericht', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus'`);
  const mails = [];
  const oude = globalThis.fetch;
  globalThis.fetch = async (url, opties) => {
    if (String(url).includes('resend.com')) mails.push(JSON.parse(opties.body));
    return new Response('{}', { status: 200 });
  };
  try {
    await wedstrijdtaakToewijzen({
      db, persoon: { id: 'p-coach' }, rechten: coachRechten, seizoen, env,
      request: verzoek('/x', { wedstrijdtaak_id: 1, persoon_id: 'p-ouder' }),
    });
  } finally {
    globalThis.fetch = oude;
  }
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'ida@example.org');
  assert.match(mails[0].subject, /Tijdopnemer/);
});

test('opnieuw toewijzen wist een eerder gemeld probleem', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`
    UPDATE wedstrijdtaken SET persoon_id = 'p-ouder', probleem_gemeld = 1, probleem_reden = 'kan niet'
     WHERE id = 1;
  `);
  await wijsToe(db, { wedstrijdtaak_id: 1, persoon_id: 'p-coach' });
  const rij = db._sqlite.prepare(`SELECT * FROM wedstrijdtaken WHERE id = 1`).get();
  assert.equal(rij.probleem_gemeld, 0);
  assert.equal(rij.probleem_reden, null);
});

// --- probleem melden --------------------------------------------------------

async function meldProbleem(db, body, persoonId) {
  const oude = globalThis.fetch;
  globalThis.fetch = stilleFetch();
  try {
    return await wedstrijdtaakProbleemMelden({
      db, persoon: { id: persoonId }, seizoen, env, request: verzoek('/x', body),
    });
  } finally {
    globalThis.fetch = oude;
  }
}

test('wie is toegewezen, kan een probleem melden', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE wedstrijdtaken SET persoon_id = 'p-ouder' WHERE id = 1`);
  const res = await meldProbleem(db, { wedstrijdtaak_id: 1, reden: 'ik geraak er niet' }, 'p-ouder');
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM wedstrijdtaken WHERE id = 1`).get();
  assert.equal(rij.probleem_gemeld, 1);
  assert.equal(rij.probleem_reden, 'ik geraak er niet');
});

test('een probleem melden bij andermans taak wordt geweigerd', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE wedstrijdtaken SET persoon_id = 'p-ouder' WHERE id = 1`);
  const res = await meldProbleem(db, { wedstrijdtaak_id: 1, reden: 'niet mijn taak' }, 'p-coach');
  assert.equal(res.status, 403);
  assert.equal(db._sqlite.prepare(`SELECT probleem_gemeld FROM wedstrijdtaken WHERE id = 1`).get().probleem_gemeld, 0);
});

test('een probleem melden bij een onbezette taak wordt geweigerd', async () => {
  const db = zetKlaar();
  const res = await meldProbleem(db, { wedstrijdtaak_id: 1, reden: 'zomaar' }, 'p-ouder');
  assert.equal(res.status, 403);
});

test('een probleem zonder reden wordt geweigerd', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE wedstrijdtaken SET persoon_id = 'p-ouder' WHERE id = 1`);
  const res = await meldProbleem(db, { wedstrijdtaak_id: 1 }, 'p-ouder');
  assert.equal(res.status, 400);
});

test('een gemeld probleem komt onafgehandeld in het logboek', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE wedstrijdtaken SET persoon_id = 'p-ouder' WHERE id = 1`);
  await meldProbleem(db, { wedstrijdtaak_id: 1, reden: 'ziek' }, 'p-ouder');
  const regel = db._sqlite.prepare(`SELECT * FROM logboek WHERE wat LIKE 'probleem gemeld%'`).get();
  assert.ok(regel);
  assert.equal(regel.afgehandeld, 0, 'vraagt opvolging van een beheerder');
});

test('een gemeld probleem verwittigt de begeleiding, niet de melder zelf', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`
    UPDATE wedstrijdtaken SET persoon_id = 'p-ouder' WHERE id = 1;
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const mails = [];
  const oude = globalThis.fetch;
  globalThis.fetch = async (url, opties) => {
    if (String(url).includes('resend.com')) mails.push(JSON.parse(opties.body).to);
    return new Response('{}', { status: 200 });
  };
  try {
    await wedstrijdtaakProbleemMelden({
      db, persoon: { id: 'p-ouder' }, seizoen, env,
      request: verzoek('/x', { wedstrijdtaak_id: 1, reden: 'ziek' }),
    });
  } finally {
    globalThis.fetch = oude;
  }
  assert.deepEqual(mails, ['coach@example.org'], 'enkel de coach van dat team');
});

// --- kandidaten -------------------------------------------------------------

test('de kandidatenlijst bevat elk actief clublid, ook zonder band met dat team', async () => {
  const db = zetKlaar();
  const res = await taakKandidaten({ db, rechten: coachRechten, seizoen, request: verzoek('/x?wedstrijd_id=1') });
  assert.equal(res.status, 200);
  const body = await res.json();
  const ids = body.kandidaten.map((k) => k.id).sort();
  assert.deepEqual(ids, ['p-coach', 'p-ouder'], 'p-inactief valt weg, p-ouder zit er wel bij');
});

test('de kandidatenlijst geeft geen gevoelige velden mee', async () => {
  const db = zetKlaar();
  const res = await taakKandidaten({ db, rechten: coachRechten, seizoen, request: verzoek('/x?wedstrijd_id=1') });
  const body = await res.json();
  const velden = Object.keys(body.kandidaten[0]).sort();
  assert.deepEqual(velden, ['achternaam', 'id', 'keer', 'niet', 'ouder', 'voornaam'], 'geen e-mail, geboortedatum, lidnummer of rel_guid');
});

test('een coach van een ander team krijgt de kandidatenlijst niet', async () => {
  const db = zetKlaar();
  const res = await taakKandidaten({ db, rechten: andereCoachRechten, seizoen, request: verzoek('/x?wedstrijd_id=1') });
  assert.equal(res.status, 403);
});

test('kandidaten zonder wedstrijd_id geeft 400', async () => {
  const db = zetKlaar();
  const res = await taakKandidaten({ db, rechten: coachRechten, seizoen, request: verzoek('/x') });
  assert.equal(res.status, 400);
});

// --- zelf opnemen (S7, 0.81.0) ------------------------------------------------

const over = (n) => plusDagen(brusselDatum(), n);

function gezinnen() {
  const db = zetKlaar();
  db._sqlite.exec(`
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
    UPDATE wedstrijden SET datum = '${over(10)}' WHERE id = 1;
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('kind', 'Kim', 'Peeters', NULL), ('kind2', 'Kas', 'Peeters', NULL), ('p-ouder2', 'Omar', 'Tweede', 'omar@example.org'), ('p-vreemd', 'Vera', 'Vreemd', 'vera@example.org'), ('kind3', 'K', 'Vreemd', NULL);
    UPDATE personen SET lid_nr = '90000' || rowid, geboortedatum = '1985-01-01' WHERE id LIKE 'p-ouder%';
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('p-ouder', 'kind'), ('p-ouder', 'kind2'), ('p-ouder2', 'kind'), ('p-vreemd', 'kind3');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', '${T1}', '2026-27'), ('kind2', '${T1}', '2026-27'), ('kind3', '${T2}', '2026-27');
  `);
  const mails = [];
  const roep = async (fn, wie, body) => {
    const oude = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      if (String(url).includes('resend.com')) mails.push(...[JSON.parse(o.body)].flat());
      return new Response('{}', { status: 200 });
    };
    try {
      const persoon = db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(wie);
      const res = await fn({ db, env, seizoen, persoon, rechten: await rechtenVoor(db, wie, seizoen.code), request: verzoek('/x', body) });
      return { status: res.status, body: await res.json() };
    } finally {
      globalThis.fetch = oude;
    }
  };
  return {
    db, mails, roep,
    neem: (wie, id = 1) => roep(wedstrijdtaakOpnemen, wie, { wedstrijdtaak_id: id }),
    terug: (wie, id = 1) => roep(wedstrijdtaakTeruggeven, wie, { wedstrijdtaak_id: id }),
    wie: (id = 1) => db._sqlite.prepare('SELECT persoon_id FROM wedstrijdtaken WHERE id = ?').get(id).persoon_id,
    kaarten: async (wie) => (await roep(agenda, wie)).body.agenda.filter((i) => i.soort === 'wedstrijd'),
  };
}

test('een ouder neemt een vrije taak op, één per wedstrijd, en niemand komt ertussen', async () => {
  const z = gezinnen();
  assert.deepEqual([(await z.neem('p-ouder')).status, z.wie()], [200, 'p-ouder']);
  const tweede = await z.neem('p-ouder2');
  assert.deepEqual([tweede.status, z.wie()], [409, 'p-ouder']);
  assert.match(tweede.body.fout, /iemand anders/);
  assert.match((await z.neem('p-ouder', 2)).body.fout, /al een taak/);
  assert.equal(z.wie(2), null);
  assert.equal((await z.neem('p-ouder2', 2)).status, 200);
  assert.equal(z.mails.length, 0, 'wie zelf opneemt, hoeft geen mail');
});

test('opnemen: niet voor een ouder van een andere ploeg, een speler, een voorbije of afgelaste wedstrijd', async () => {
  const z = gezinnen();
  for (const wie of ['p-vreemd', 'kind', 'p-coach']) assert.equal((await z.neem(wie)).status, 403, wie);
  assert.equal((await z.neem('p-ouder', 99)).status, 404);
  z.db._sqlite.exec(`UPDATE wedstrijden SET datum = '${over(-1)}'`);
  assert.equal((await z.neem('p-ouder')).status, 409);
  z.db._sqlite.exec(`UPDATE wedstrijden SET datum = '${over(3)}', bij_bond = 0`);
  assert.equal((await z.neem('p-ouder')).status, 409);
  z.db._sqlite.exec(`UPDATE wedstrijden SET bij_bond = 1, status = 'afgelast'`);
  assert.equal((await z.neem('p-ouder')).status, 409);
  assert.equal(z.wie(), null);
});

test('teruggeven: enkel wat je zelf opnam, tot twee dagen vooraf', async () => {
  const z = gezinnen();
  await z.neem('p-ouder');
  assert.equal((await z.terug('p-ouder2')).status, 403);
  z.db._sqlite.exec(`UPDATE wedstrijden SET datum = '${over(1)}'`);
  assert.equal((await z.terug('p-ouder')).status, 409);
  z.db._sqlite.exec(`UPDATE wedstrijden SET datum = '${over(2)}'`);
  assert.deepEqual([(await z.terug('p-ouder')).status, z.wie()], [200, null]);
  await z.roep(wedstrijdtaakToewijzen, 'p-coach', { wedstrijdtaak_id: 1, persoon_id: 'p-ouder' });
  assert.equal((await z.terug('p-ouder')).status, 409, 'aangeduid door de coach: dan een probleem melden');
});

test('de begeleiding vervangt of maakt vrij, en wie de taak had krijgt bericht', async () => {
  const z = gezinnen();
  await z.neem('p-ouder');
  const zet = (persoon_id) => z.roep(wedstrijdtaakToewijzen, 'p-coach', { wedstrijdtaak_id: 1, persoon_id });
  await zet('p-ouder2');
  assert.deepEqual(z.mails.map((m) => [m.to, m.subject.split(' — ')[0]]).sort(), [['ida@example.org', 'Taak vervallen'], ['omar@example.org', 'Taak toegewezen']]);
  await zet('p-ouder2');
  assert.equal(z.mails.length, 2, 'dezelfde persoon: geen tweede bericht');
  assert.deepEqual([(await zet(null)).status, z.wie(), z.mails.at(-1).to], [200, null, 'omar@example.org']);
  assert.equal((await z.roep(wedstrijdtaakToewijzen, 'p-coach', { wedstrijdtaak_id: 1 })).status, 400, 'een vergeten veld maakt niets vrij');
});

test('Mijn agenda vraagt het aan een ouder, bij elk kind (hij kan op één kind filteren), en niet meer als hij al een taak heeft', async () => {
  const z = gezinnen();
  const namen = (l) => l.map((i) => i.vrije_taken.map((t) => t.naam));
  const vrij = ['Tijdopnemer', '24 seconden', 'Ploegafgevaardigde'];
  assert.deepEqual(namen(await z.kaarten('p-ouder')), [vrij, vrij]);
  assert.deepEqual(namen(await z.kaarten('kind')), [[]]);
  await z.neem('p-ouder');
  assert.deepEqual(namen(await z.kaarten('p-ouder')), [[], []]);
  assert.deepEqual(namen(await z.kaarten('p-ouder2')), [['24 seconden', 'Ploegafgevaardigde']]);
  const taak = (await z.roep(agenda, 'p-ouder')).body.agenda.find((i) => i.soort === 'taak');
  assert.deepEqual([taak.teruggeven, taak.voor.ik], [true, true]);
  assert.match(acties(taak), /Teruggeven/);
  assert.doesNotMatch(acties({ ...taak, teruggeven: false }), /Teruggeven/);
  assert.match(takenHtml({ vrije_taken: [{ id: 3, naam: '<b>' }] }), /data-taak-neem="3".*&lt;b&gt;/s);
  assert.equal(takenHtml({ vrije_taken: [{ id: 3, naam: 'x' }], status: 'afgelast' }), '');
});

test('wie een taak opnam, ziet heel de ploeg bij de wedstrijd, en niemand anders (0.98.5)', async () => {
  const z = gezinnen();
  const klaar = async (wie) => (await z.kaarten(wie)).map((i) => i.geregelde_taken);
  assert.deepEqual(await klaar('p-ouder2'), [[]]);
  await z.neem('p-ouder');
  const naam = z.db._sqlite.prepare("SELECT voornaam || ' ' || achternaam AS n FROM personen WHERE id = 'p-ouder'").get().n;
  const ander = [{ wie: naam, naam: 'Tijdopnemer' }];
  assert.deepEqual(await klaar('p-ouder2'), [ander]);
  assert.deepEqual(await klaar('kind'), [ander], 'een speler ook');
  const mijn = [{ ik: true, naam: 'Tijdopnemer' }, { vrij: true, naam: '24 seconden' }, { vrij: true, naam: 'Ploegafgevaardigde' }];
  assert.deepEqual(await klaar('p-ouder'), [mijn, mijn], 'wat nog vrij is, blijft zichtbaar (0.98.6)');
  assert.ok(!JSON.stringify(await z.kaarten('p-vreemd')).includes(naam), 'een andere ploeg niet');
  assert.ok(!/@|gsm|telefoon/.test(JSON.stringify(await klaar('p-ouder2'))), 'enkel de naam');
  // Een probleem gemeld: dan is het niet geregeld.
  z.db._sqlite.exec("UPDATE wedstrijdtaken SET probleem_gemeld = 1, probleem_reden = 'ziek' WHERE id = 1");
  assert.deepEqual(await klaar('p-ouder2'), [[]]);
  z.db._sqlite.exec("UPDATE wedstrijdtaken SET probleem_gemeld = 0, probleem_reden = NULL WHERE id = 1; UPDATE personen SET actief = 0 WHERE id = 'p-ouder'");
  assert.deepEqual(await klaar('p-ouder2'), [[]]);

  const html = takenHtml({ geregelde_taken: [{ wie: '<An>', naam: 'Tijdopnemer' }, { ik: true, naam: '24 seconden' }] });
  assert.match(html, /^<div class="taakvakken"><span class="taakvak" title="Tijdopnemer"><svg.*?<span class="alleen-voorlezen">Tijdopnemer: <\/span><b translate="no">&lt;An&gt;<\/b><\/span>/);
  assert.match(html, /<span class="taakvak ik" title="24 seconden"><svg.*?24 seconden: <\/span><b>Jij<\/b><\/span>/);
  assert.doesNotMatch(html, /Tik erop|nog niemand/);
  // Wie er ook iets doet: de volgorde blijft, en het vervoer staat in dezelfde rij (0.99.3).
  const rij = takenHtml({ vrije_taken: [{ id: 1, naam: 'Tijdopnemer' }], geregelde_taken: [{ wie: 'An', naam: '24 seconden' }, { vrij: true, naam: 'Ploegafgevaardigde' }] }, '<i>auto</i>');
  assert.match(rij, /Tik erop.*<button[^>]*data-naam="Tijdopnemer".*nog niemand.*title="24 seconden".*class="taakvak leeg".*Ploegafgevaardigde.*<i>auto<\/i><\/div>$/s);
  assert.equal(takenHtml({ status: 'afgelast', geregelde_taken: [{ wie: 'An', naam: 'Tijdopnemer' }] }), '');
  assert.equal(takenHtml({ vrije_taken: [], geregelde_taken: [] }), '');
});

/** p-ouder zit ook zelf in de ploeg, zoals een coach of een lid dat aan de ploeg hangt. */
function metLid() {
  const z = gezinnen();
  z.db._sqlite.exec(`INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('p-ouder', '${T1}', '2026-27')`);
  z.stand = () => z.db._sqlite.prepare("SELECT opgave_status AS s, opgave_reden AS r FROM aanwezigheden WHERE soort = 'wedstrijd' AND persoon_id = 'p-ouder'").get() ?? { s: null, r: null };
  z.zeg = (status, reden) => z.roep(opgaveZetten, 'p-ouder', { soort: 'wedstrijd', activiteit_id: 1, status, reden });
  z.duid = (persoon_id, id = 1) => z.roep(wedstrijdtaakToewijzen, 'p-coach', { wedstrijdtaak_id: id, persoon_id });
  return z;
}

test('wie een taak doet, is aanwezig, en afzeggen gaat via de taak (0.98.6)', async () => {
  const z = metLid();
  await z.zeg('afwezig', 'ziek');
  assert.equal(z.stand().s, 'afwezig');
  await z.neem('p-ouder');
  assert.deepEqual({ ...z.stand() }, { s: 'aanwezig', r: null });
  const nee = await z.zeg('afwezig', 'ziek');
  assert.deepEqual([nee.status, z.stand().s], [409, 'aanwezig']);
  assert.match(nee.body.fout, /Tijdopnemer/);
  // Een kind heeft geen taak: dat zegt zelf wat het wil.
  assert.equal((await z.roep(opgaveZetten, 'p-ouder', { soort: 'wedstrijd', activiteit_id: 1, persoon_id: 'kind', status: 'afwezig', reden: 'ziek' })).status, 200);
  // Een vakantie zegt de taak niet af.
  const weg = await z.roep(afwezigheidOpgeven, 'p-ouder', { van: over(9), tot: over(11), reden: 'ander', toelichting: 'reis', uitvoeren: true });
  assert.deepEqual([weg.status, weg.body.wedstrijden, weg.body.ook_nog.taken, z.stand().s], [200, 0, 1, 'aanwezig']);

  const kaart = (await z.kaarten('p-ouder')).find((i) => i.voor.ik);
  assert.deepEqual([kaart.doet_taak, kaart.opgave_status], [true, 'aanwezig']);
  assert.doesNotMatch(acties(kaart, { kort: true }), /<button/, 'geen vraag meer');
  // Zodra de taak weg is, staat de vraag weer open.
  await z.terug('p-ouder');
  assert.equal(z.stand().s, null);
});

test('een eigen antwoord blijft als de taak weggaat, en na een probleem mag je afzeggen (0.98.6)', async () => {
  const z = metLid();
  await z.zeg('aanwezig');
  z.db._sqlite.exec("UPDATE aanwezigheden SET opgave_tijdstip = '2026-01-01 10:00:00'");
  await z.neem('p-ouder');
  await z.terug('p-ouder');
  assert.equal(z.stand().s, 'aanwezig');
  await z.duid('p-ouder');
  await z.roep(wedstrijdtaakProbleemMelden, 'p-ouder', { wedstrijdtaak_id: 1, reden: 'ziek' });
  assert.equal((await z.zeg('afwezig', 'ziek')).status, 200);
  assert.equal((await z.kaarten('p-ouder')).find((i) => i.voor.ik).opgave_status, 'afwezig');
});

test('de begeleiding geeft niemand twee taken bij één wedstrijd (0.98.6)', async () => {
  const z = metLid();
  assert.equal((await z.duid('p-ouder')).status, 200);
  const twee = await z.duid('p-ouder', 2);
  assert.deepEqual([twee.status, z.wie(1), z.wie(2)], [409, 'p-ouder', null]);
  assert.match(twee.body.fout, /al een andere taak/);
  assert.equal((await z.duid('p-ouder')).status, 200, 'dezelfde taak opnieuw bewaren mag');
  await z.duid('p-ouder2', 2);
  assert.equal((await z.duid('p-ouder', 2)).status, 409);
  assert.deepEqual([z.wie(2), z.stand().s], ['p-ouder2', 'aanwezig']);
  await z.duid('p-ouder2', 1);
  assert.equal(z.wie(1), 'p-ouder', 'p-ouder2 heeft al taak 2');
  await z.duid(null, 1);
  assert.equal(z.stand().s, null, 'vrijgemaakt: de vraag staat weer open');
});

test('dezelfde wedstrijd staat er één keer, met de taak en haar knoppen erop (0.98.6)', async () => {
  const z = metLid();
  await z.neem('p-ouder');
  const alles = (await z.roep(agenda, 'p-ouder')).body.agenda;
  assert.equal(alles.filter((i) => i.soort === 'taak').length, 1);
  const samen = metTaken(alles);
  assert.equal(samen.filter((i) => i.soort === 'taak').length, 0);
  const html = item(samen.find((i) => i.voor.ik), true);
  assert.match(html, /taakvak ik" title="Tijdopnemer"/);
  assert.match(html, /data-taak-terug="1"/);
  assert.match(html, /Probleem melden/);
  assert.match(html, /24 <\/span>seconden<\/span> <span class="stand">nog niemand/);
  assert.equal(html.split('title="Tijdopnemer"').length, 2, 'één keer');
  // Zonder de wedstrijd ernaast (gefilterd, of een andere ploeg) blijft het een eigen kaart.
  assert.equal(metTaken(alles.filter((i) => i.soort === 'taak')).length, 1);
});

test('na elke ophaling kloppen de taken: thuis tijd en 24 seconden, uit de aantekenaar (0.98.6)', async () => {
  const z = metLid();
  z.db._sqlite.exec("UPDATE teams SET categorie = 'J16', gevolgd = 1");
  const taken = () => z.db._sqlite.prepare('SELECT taak FROM wedstrijdtaken WHERE wedstrijd_id = 1 ORDER BY id').all().map((r) => r.taak);
  const werk = () => werkTakenBij(z.db, '2026-27', [T1], brusselDatum());
  assert.deepEqual(await werk(), { erbij: 0, weg: 0, aanwezig: 0 });
  // Een taak die ontbreekt, komt erbij.
  z.db._sqlite.exec("DELETE FROM wedstrijdtaken WHERE taak = '24seconden'");
  await werk();
  assert.deepEqual(taken().sort(), ['24seconden', 'klok', 'ploegafgevaardigde']);
  // Opgenomen voor 0.98.6: dan staat er nog geen antwoord.
  z.db._sqlite.exec("UPDATE wedstrijdtaken SET persoon_id = 'p-ouder', toegewezen_door = 'p-ouder', toegewezen_tijdstip = datetime('now') WHERE taak = 'klok'");
  assert.equal((await werk()).aanwezig, 1);
  assert.equal(z.stand().s, 'aanwezig');
  // Thuis wordt uit: wat niemand doet, maakt plaats; wie al iets deed, blijft staan.
  z.db._sqlite.exec('UPDATE wedstrijden SET thuis = 0');
  assert.deepEqual(await werk(), { erbij: 1, weg: 1, aanwezig: 0 });
  assert.deepEqual(taken().sort(), ['klok', 'ploegafgevaardigde', 'tablet']);
  // Wat voorbij is, blijft wat het was.
  z.db._sqlite.exec(`UPDATE wedstrijden SET thuis = 1, datum = '${over(-3)}'`);
  assert.deepEqual(await werk(), { erbij: 0, weg: 0, aanwezig: 0 });
});
