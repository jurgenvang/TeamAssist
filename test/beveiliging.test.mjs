// De tweede bundel beveiliging (S68, 0.96.0), door de Worker. De woensdaglijst staat in
// woensdaglijst.test.mjs, hulp bij het aanmelden in aanmeldhulp.test.mjs, push in push.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { maakWorker } from '../src/index.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';

const worker = maakWorker();
const jaar = new Date().getFullYear();

function zetKlaar(modus = 'normaal') {
  const db = maakDb();
  const dag = plusDagen(brusselDatum(), 5);
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('T1', 'S', 'U12', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', '1980-01-01'), ('baas2', 'Bo', 'Baas', 'baas2@x.be', '1980-01-01'), ('eva', 'Eva', 'Lid', 'eva@x.be', '1990-01-01'),
      ('ma', 'Ma', 'Kind', 'ma@x.be', '1980-01-01'), ('kind', 'Ki', 'Kind', 'kind@x.be', '${jaar - 12}-01-01'), ('coach', 'Co', 'Ach', 'coach@x.be', '1980-01-01');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ma', 'kind');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('baas2', 'ADMIN'), ('eva', 'YO');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${dag}', '10:30', 1, 'Tegen');
    INSERT INTO wedstrijdtaken (id, wedstrijd_id, taak, persoon_id) VALUES (1, 1, 'klok', 'ma');
    INSERT INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', '${modus}'), ('bericht_omleidadres', 'test@x.be') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;
  `);
  const mails = [];
  const doe = async (wie, pad, body, { ruw = false, koppen = {} } = {}) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => {
      const b = JSON.parse(o.body);
      mails.push(...[b].flat());
      return Response.json(Array.isArray(b) ? { data: b.map((_, i) => ({ id: `m${i}` })) } : { id: 'm' });
    };
    try {
      const r = await worker.fetch(new Request(`https://localhost${pad}`, {
        method: body === undefined ? 'GET' : 'POST', headers: { ...(wie ? { cookie: koekje(db, `${wie}@x.be`) } : {}), ...koppen },
        ...(body === undefined ? {} : { body: ruw ? body : JSON.stringify(body), ...(body instanceof ReadableStream ? { duplex: 'half' } : {}) }),
      }), { DB: db, RESEND_API_KEY: 'x' }, { waitUntil() {} });
      return { status: r.status, body: await r.json().catch(() => null) };
    } finally { globalThis.fetch = echt; }
  };
  const rijen = (sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
  return { db, doe, mails, rijen, naar: (adres) => mails.filter((m) => [m.to].flat().includes(adres)) };
}

test('wijzigt de club een adres, dan hoort het oude adres het', async () => {
  const z = zetKlaar();
  assert.equal((await z.doe('baas', '/api/admin/persoon', { id: 'eva', voornaam: 'Eef' })).status, 200);
  assert.equal(z.mails.length, 0, 'enkel bij een ander adres');
  assert.equal((await z.doe('baas', '/api/admin/persoon', { id: 'eva', email: 'nieuw@x.be' })).status, 200);
  assert.equal(z.naar('eva@x.be').length, 1);
  assert.match(z.naar('eva@x.be')[0].text, /Je meldt je voortaan aan met nieuw@x\.be[\s\S]*Vroeg jij dit niet/);
  z.db._sqlite.exec(`UPDATE personen SET taal = 'en' WHERE id = 'eva'`);
  await z.doe('baas', '/api/admin/persoon', { id: 'eva', email: '' });
  assert.match(z.naar('nieuw@x.be')[0].text, /removed your address/, 'in zijn taal');
  assert.equal((await z.doe('baas', '/api/admin/persoon', { id: 'eva', email: 'baas@x.be' })).status, 409);
  assert.equal(z.mails.length, 2);
});

test('ook een opgeladen ledenbestand verwittigt het oude adres, en enkel dat', async () => {
  const z = zetKlaar();
  const csv = 'id;voornaam;achternaam;email\neva;Eva;Lid;ander@x.be\nma;Mama;Kind;ma@x.be\n';
  assert.equal((await z.doe('baas', '/api/admin/ledenbestand', csv, { ruw: true })).status, 200);
  assert.equal(z.mails.length, 0, 'een droogloop stuurt niets');
  assert.equal((await z.doe('baas', '/api/admin/ledenbestand?uitvoeren=1', csv, { ruw: true })).status, 200);
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]), ['eva@x.be']);
  assert.equal(z.rijen(`SELECT email FROM personen WHERE id = 'eva'`)[0].email, 'ander@x.be');
});

test('krijgt iemand een rol waarmee hij iets beheert, dan weet elke beheerder het', async () => {
  const z = zetKlaar();
  for (const rol of ['ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'ADMIN']) {
    z.mails.length = 0;
    assert.equal((await z.doe('baas', '/api/admin/persoon/rol-koppelen', { persoon_id: 'ma', rol })).status, 200, rol);
    for (const b of ['baas@x.be', 'baas2@x.be']) assert.match(z.naar(b)[0]?.text ?? '', new RegExp(`Bea Baas gaf Ma Kind de rol ${rol}\\.`), `${rol} ${b}`);
    z.mails.length = 0;
    await z.doe('baas', '/api/admin/persoon/rol-koppelen', { persoon_id: 'ma', rol });
    assert.equal(z.mails.length, 0, 'had hij ze al, dan niet');
  }
  await z.doe('baas', '/api/admin/persoon/rol-koppelen', { persoon_id: 'ma', rol: 'YOPLUS' });
  assert.equal(z.mails.length, 0, 'een official beheert niets');
});

test('een te groot verzoek wordt geweigerd, met en zonder opgegeven grootte', async () => {
  const z = zetKlaar();
  assert.equal((await z.doe('eva', '/api/mij/meldingen', '{}', { ruw: true, koppen: { 'content-length': '5000001' } })).status, 413);
  assert.equal((await z.doe('eva', '/api/mij/meldingen', `{"tekst":"${'x'.repeat(5_000_000)}"}`, { ruw: true })).status, 413);
  assert.equal((await z.doe(null, '/api/aanmeldhulp', { email: 'a@x.be', naam: 'x'.repeat(200_000) })).status, 413);
  assert.equal((await z.doe(null, '/api/aanmeldhulp', { email: 'a@x.be', naam: 'Jan' })).status, 200);
  // Van wie niet aangemeld is, lezen we niets.
  let gelezen = 0;
  const stroom = new ReadableStream({ pull(c) { gelezen += 1; c.enqueue(new Uint8Array(1000)); } }, { highWaterMark: 0 });
  assert.equal((await z.doe(null, '/api/mij/meldingen', stroom, { ruw: true })).status, 401);
  assert.equal(gelezen, 0);
});

test('één lid kan geen reeks berichten uitlokken', async () => {
  const z = zetKlaar();
  // Het meelezen van de ouders uit en weer aan.
  const vraag = () => z.doe('kind', '/api/meelezen', { aan: false });
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await vraag()).body.toestemming_gevraagd, 1);
    assert.equal((await z.doe('kind', '/api/meelezen', { aan: true })).status, 200);
  }
  assert.equal((await vraag()).status, 429);
  assert.equal(z.naar('ma@x.be').length, 3);
  // Een probleem bij een taak, en bij een aanduiding.
  z.db._sqlite.exec(`INSERT INTO officials_wedstrijd (wedstrijd_id) VALUES (1) ON CONFLICT DO NOTHING; INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id, status) VALUES (1, 'eva', 'toegewezen')`);
  for (const [wie, pad, body] of [
    ['ma', '/api/mij/taak/probleem', { wedstrijdtaak_id: 1, reden: 'ziek' }],
    ['eva', '/api/officials/probleem', { wedstrijd_id: 1, bericht: 'ziek' }],
  ]) {
    const p = wie === 'ma' ? '/api/admin/wedstrijdtaken/probleem' : pad;
    for (let i = 0; i < 5; i += 1) assert.equal((await z.doe(wie, p, body)).status, 200, p);
    assert.equal((await z.doe(wie, p, body)).status, 429, p);
  }
});

test('wie van de wachtlijst schuift, krijgt dat hoogstens drie keer per dag te horen', async () => {
  const z = zetKlaar();
  const dag = plusDagen(brusselDatum(), 9);
  z.db._sqlite.exec(`
    INSERT INTO activiteiten (id, seizoen, naam, datum, begin, doelgroep, antwoord, plaatsen, inschrijven_tot, gemaakt_door) VALUES (1, 'S', 'Kamp', '${dag}', '10:00', 'iedereen', 1, 1, '${dag}', 'baas');
    INSERT INTO activiteit_antwoorden (activiteit_id, persoon_id, komt, door, tijdstip) VALUES (1, 'eva', 1, 'eva', '2020-01-01 10:00:00.000'), (1, 'ma', 1, 'ma', '2020-01-02 10:00:00.000');`);
  for (let i = 0; i < 5; i += 1) {
    for (const status of ['afwezig', 'aanwezig']) assert.equal((await z.doe('eva', '/api/aanwezigheid/opgave', { soort: 'activiteit', activiteit_id: 1, status })).status, 200);
    // De plaats terug bij Eva: zo schuift Ma telkens opnieuw.
    z.db._sqlite.exec(`UPDATE activiteit_antwoorden SET tijdstip = '2020-01-01 10:00:00.000' WHERE persoon_id = 'eva'`);
  }
  assert.equal(z.naar('ma@x.be').length, 3);
});

test('gaan de berichten naar niemand, dan houdt het logboek de tekst en het adres niet bij', async () => {
  const z = zetKlaar('uit');
  await z.doe('ma', '/api/admin/wedstrijdtaken/probleem', { wedstrijdtaak_id: 1, reden: 'geheime reden' });
  await z.doe('baas', '/api/admin/persoon', { id: 'eva', email: 'nieuw@x.be' });
  const regels = z.rijen(`SELECT details FROM logboek WHERE wat = 'bericht niet verstuurd (modus uit)'`);
  assert.equal(regels.length, 2);
  assert.doesNotMatch(JSON.stringify(regels), /@|geheime/);
});

test('een instelling met een adres wordt nagekeken', async () => {
  const z = zetKlaar();
  z.db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('ma', 'ITADM')`);
  const zet = async (wie, sleutel, waarde) => (await z.doe(wie, '/api/admin/instellingen', { sleutel, waarde })).status;
  for (const [sleutel, wie, goed, fout] of [
    ['bericht_omleidadres', 'baas', ['test@x.be', ''], ['test', 'a@x.be, b@x.be', 'Naam <a@x.be>']],
    ['mail_afzender', 'ma', ['Club Voorbeeld <club@x.be>', 'club@x.be', ''], ['Club Voorbeeld', 'Club club@x.be', 'Club <club>', 'A <a@x.be>, B <b@x.be>', 'Club\nBcc: x <a@x.be>']],
    ['clublogo_url', 'baas', ['https://x.be/logo.png', ''], ['http://x.be/logo.png', 'javascript:alert(1)', 'logo.png', 'data:image/png;base64,AA']],
  ]) {
    for (const w of goed) assert.equal(await zet(wie, sleutel, w), 200, `${sleutel} ${w}`);
    for (const w of fout) assert.equal(await zet(wie, sleutel, w), 400, `${sleutel} ${w}`);
  }
});

test('de lidkaart verdwijnt als de bond je uit de ploeg haalt', async () => {
  const z = zetKlaar();
  z.db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('lidkaart_tonen', '1')`);
  const stand = async () => [(await z.doe('kind', '/api/mij/lidkaart')).body.kaarten.length, (await z.doe('kind', '/api/mij')).body.lidkaart];
  assert.deepEqual(await stand(), [1, true]);
  z.db._sqlite.exec(`UPDATE team_spelers SET bij_bond = 0`);
  assert.deepEqual(await stand(), [0, false]);
  z.db._sqlite.exec(`UPDATE team_spelers SET bron = 'club'`);
  assert.deepEqual(await stand(), [1, true], 'wie de club zelf toevoegde, wel');
});

test('een agendalink kan uit', async () => {
  const z = zetKlaar();
  for (const [wie, pad] of [['ma', '/api/mij/agendalink'], ['eva', '/api/officials/agenda']]) {
    const { pad: link } = (await z.doe(wie, pad, {})).body;
    assert.equal((await z.doe(null, link)).status, 200);
    assert.deepEqual((await z.doe(wie, pad, { uit: true })).body, { uit: true });
    assert.equal((await z.doe(null, link)).status, 404);
    assert.notEqual((await z.doe(wie, pad, {})).body.pad, link, 'de oude komt niet terug');
  }
});

test('de fiche geeft enkel wat ze toont', async () => {
  const { persoon } = (await zetKlaar().doe('baas', '/api/admin/persoon?id=eva')).body;
  assert.deepEqual(Object.keys(persoon).sort(), ['achternaam', 'actief', 'bus', 'email', 'geboortedatum', 'gemeente', 'id', 'lid_club', 'lid_club_bewezen_op', 'lid_club_zelf_op', 'lid_nr', 'naam_vbl', 'nummer', 'postcode', 'straat', 'taal', 'tel_gsm', 'tel_vast', 'voornaam']);
});

test('een selectie die niet te bewaren is, laat de vorige staan', async () => {
  const z = zetKlaar();
  z.db._sqlite.exec(`INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'kind'); CREATE TRIGGER stuk BEFORE INSERT ON wedstrijdselecties BEGIN SELECT RAISE(ABORT, 'stuk'); END;`);
  assert.equal((await z.doe('coach', '/api/admin/selectie', { wedstrijd_id: 1, persoon_ids: ['kind'] })).status, 500);
  assert.equal(z.rijen('SELECT * FROM wedstrijdselecties').length, 1);
});

// Vanaf dit bestand, niet vanaf de map waarin je start: GitHub draait de tests vanuit test/.
const TOP = new URL('..', import.meta.url).pathname;

test('vandaag is de Belgische dag, niet die van Londen', () => {
  const alle = (map) => readdirSync(map, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? alle(`${map}/${d.name}`) : [`${map}/${d.name}`]));
  const fout = alle(`${TOP}src`).filter((f) => /(?:new Date\(\)|\bnu)\.toISOString\(\)\.slice\(0, 10\)/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(fout, [], 'gebruik brusselDatum() uit klok.js');
});

test('de hulpstukken van GitHub staan vast op één versie', () => {
  for (const f of readdirSync(`${TOP}.github/workflows`)) {
    for (const [regel, versie] of readFileSync(`${TOP}.github/workflows/${f}`, 'utf8').matchAll(/uses: [^@\s]+@(\S+)/g)) assert.match(versie, /^[0-9a-f]{40}$/, `${f}: ${regel}`);
  }
});
