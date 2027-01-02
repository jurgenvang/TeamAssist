// De welkomstmail (0.53.0): wie krijgt ze, wie niet, en wat staat erin.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { welkomVersturen } from '../src/routes/admin/welkom.js';
import { welkomKandidaten, watJeDoet } from '../src/lib/welkom.js';
import { mededelingPlaatsen } from '../src/routes/admin/mededeling.js';
import { kuisBerichtenOp } from '../src/lib/opkuis.js';
import { ROUTES } from '../src/index.js';
import { planHtml, uitkomstTekst } from '../public/js/schermen/welkom.js';

const S = { code: 'S', naam: 'Seizoen' };

function zetKlaar(modus = 'normaal') {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1), ('OUD', 'Vorig', 0);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('T1', 'S', 'U12 A', 1), ('T2', 'S', 'U14 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('baas', 'Bea', 'Aa', 'bea@x.be'), ('fluit', 'Fien', 'Bb', 'fien@x.be'), ('coach', 'Carl', 'Cc', 'carl@x.be'),
      ('speler', 'Sam', 'Dd', 'sam@x.be'), ('ouder', 'Olga', 'Ee', 'olga@x.be'), ('kind', 'Kim', 'Ff', NULL),
      ('oud', 'Otto', 'Gg', 'otto@x.be'), ('weg', 'Wim', 'Hh', 'wim@x.be'), ('pv', 'Pia', 'Ii', 'pia@x.be');
    UPDATE personen SET actief = 0 WHERE id = 'weg';
    INSERT INTO personen (id, voornaam, achternaam, email, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 'proef@x.be', 1);
    INSERT INTO accounts (sub, persoon_id, email) VALUES ('s1', 'baas', 'bea@x.be');
    UPDATE personen SET taal_gekozen = 1;
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('fluit', 'YO'), ('weg', 'YO'), ('proef', 'YO');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES
      ('coach', 'COACH', 'T1', 'S'), ('pv', 'PLOEGV', 'T2', 'S'), ('oud', 'COACH', 'T1', 'OUD');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('speler', 'T1', 'S'), ('kind', 'T1', 'S'), ('oud', 'T1', 'OUD');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ouder', 'kind');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
    UPDATE instellingen SET waarde = 'Testclub' WHERE sleutel = 'clubnaam';
  `);
  return db;
}

/** Roept de route op en houdt bij wat er naar Resend vertrok. */
async function stuur(db, body, { status = 200, env = {}, resend = 200 } = {}) {
  const mails = [];
  const echt = globalThis.fetch;
  globalThis.fetch = async (url, opties) => {
    const b = JSON.parse(opties.body);
    mails.push(...[].concat(b));
    return new Response('{"data":[]}', { status: resend });
  };
  try {
    const antwoord = await welkomVersturen({
      db, env: { RESEND_API_KEY: 'x', ...env }, persoon: { id: 'baas' }, seizoen: S,
      request: new Request('https://app.example/api/admin/welkom', { method: 'POST', body: JSON.stringify(body) }),
    });
    assert.equal(antwoord.status, status);
    return { ...(await antwoord.json()), mails };
  } finally {
    globalThis.fetch = echt;
  }
}
const bewaard = (db) => db._sqlite.prepare(`SELECT persoon_id, soort, kanaal, onderwerp, kort, inhoud FROM berichten ORDER BY persoon_id`).all();
const namen = (uit) => uit.ontvangers;

test('zonder uitvoeren vertrekt er niets, en zie je wie ze krijgt met de tekst van de eerste', async () => {
  const db = zetKlaar();
  const uit = await stuur(db, { groep: 'iedereen' });
  assert.equal(uit.uitgevoerd, false);
  // Niet: Bea (account), Kim (geen adres), Otto (enkel vorig seizoen), Wim
  // (inactief) en de testpersoon.
  assert.deepEqual(namen(uit), ['Fien Bb', 'Carl Cc', 'Sam Dd', 'Olga Ee', 'Pia Ii']);
  assert.deepEqual([uit.heeft_account, uit.al_verwelkomd, uit.zonder_mail], [1, 0, 1]);
  assert.equal(uit.voorbeeld.voor, 'Fien Bb');
  assert.match(uit.voorbeeld.tekst, /^Hallo Fien,/);
  assert.equal(uit.mails.length, 0);
  assert.equal(bewaard(db).length, 0);
});

test('elke groep bevat wie ze zegt', async () => {
  const db = zetKlaar();
  // Een ander bericht telt niet als welkomstmail.
  db._sqlite.exec(`INSERT INTO berichten (persoon_id, kanaal, onderwerp, soort) VALUES ('fluit', 'mail', 'x', 'nieuws')`);
  const groep = async (body) => namen(await stuur(db, body));
  assert.deepEqual(await groep({ groep: 'officials' }), ['Fien Bb']);
  assert.deepEqual(await groep({ groep: 'begeleiding' }), ['Carl Cc', 'Pia Ii']);
  assert.deepEqual(await groep({ groep: 'ploeg', team_guid: 'T1' }), ['Carl Cc', 'Sam Dd', 'Olga Ee']);
  assert.deepEqual(await groep({ groep: 'ploeg', team_guid: 'T2' }), ['Pia Ii']);
});

test('elke ontvanger krijgt zijn eigen tekst, en niemand krijgt ze twee keer', async () => {
  const db = zetKlaar();
  const uit = await stuur(db, { groep: 'iedereen', uitvoeren: true });
  assert.equal(uit.verstuurd, 5);
  const naar = Object.fromEntries(uit.mails.map((m) => [m.to, m.text]));
  assert.match(naar['olga@x.be'], /Hallo Olga,[\s\S]*Als ouder:[\s\S]*vul dit e-mailadres in: olga@x\.be/);
  assert.doesNotMatch(naar['olga@x.be'], /Als official|Als speler|Als coach/);
  assert.match(naar['sam@x.be'], /Als speler:/);
  assert.match(naar['carl@x.be'], /Als coach of coördinator:/);

  const rijen = bewaard(db);
  assert.equal(rijen.length, 5);
  const sam = rijen.find((r) => r.persoon_id === 'speler');
  assert.deepEqual([sam.soort, sam.kanaal, sam.onderwerp], ['welkom', 'mail', 'Welkom bij TeamAssist']);
  assert.match(sam.kort, /aanmeldt/);
  assert.equal(sam.inhoud, naar['sam@x.be']);

  const nog = await stuur(db, { groep: 'iedereen', uitvoeren: true });
  assert.equal(nog.al_verwelkomd, 5);
  assert.deepEqual([nog.verstuurd, nog.mails.length], [0, 0]);
  // Een lege verzending laat ook geen regel achter.
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'welkomstmail verstuurd'`).get().n, 1);
});

test('de tekst: de club, het adres van de app, de code, de telefoon en de handleiding', async () => {
  const db = zetKlaar();
  const { tekst } = (await stuur(db, { groep: 'officials', extra: '  TeamAssist vervangt YOAssist.  ' })).voorbeeld;
  assert.match(tekst, /de app van Testclub/);
  assert.match(tekst, /officials\.\n\nTeamAssist vervangt YOAssist\.\n\nWAT JE ER DOET\nAls official:/);
  assert.match(tekst, /Ga naar https:\/\/app\.example en/);
  assert.match(tekst, /Je krijgt een mail met een code\. Typ ze in de app\./);
  assert.match(tekst, /iPhone[\s\S]*Safari[\s\S]*Android[\s\S]*Chrome/);
  assert.match(tekst, /https:\/\/app\.example\/handleiding\.html/);
  await stuur(db, { groep: 'officials', extra: 'x'.repeat(501) }, { status: 400 });
});

test('elke hoedanigheid heeft haar alinea, en een beheerder krijgt er geen dubbele', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`
    INSERT INTO rollen (persoon_id, rol) VALUES ('kind', 'YOPLUS'), ('pv', 'FINADM'), ('coach', 'YOADM'), ('baas', 'YOADM');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'PLOEGV', 'T1', 'S')`);
  const k = Object.fromEntries((await welkomKandidaten(db, { groep: 'iedereen', seizoen: 'S' })).map((x) => [x.id, watJeDoet(x).map((r) => r.split(':')[0])]));
  assert.deepEqual(k.ouder, ['Als ouder', 'Als ouder van een official']);
  assert.deepEqual(k.pv, ['Als ploegverantwoordelijke', 'Voor de vergoedingen']);
  // Coach en ploegverantwoordelijke tegelijk: één alinea over de ploeg.
  assert.deepEqual(k.coach, ['Als coach of coördinator', 'Als Youth Official Admin']);
  assert.deepEqual(k.baas, ['Als beheerder']);
  assert.deepEqual(k.kind, ['Als speler', 'Als official']);
  // Een kind dat niet meer actief is, maakt van iemand geen ouder meer.
  db._sqlite.exec(`UPDATE personen SET actief = 0 WHERE id = 'kind'`);
  const na = await welkomKandidaten(db, { groep: 'iedereen', seizoen: 'S' });
  assert.ok(!na.some((x) => x.id === 'ouder'));
});

test('mislukt het versturen, dan telt niemand als verwelkomd', async () => {
  const db = zetKlaar();
  const uit = await stuur(db, { groep: 'iedereen', uitvoeren: true }, { resend: 500 });
  assert.deepEqual([uit.verstuurd, uit.mislukt], [0, 5]);
  assert.equal(namen(await stuur(db, { groep: 'iedereen' })).length, 5);
});

test('een proefverzending (omleiden) telt niet mee, en toont de tekst van één ontvanger', async () => {
  const db = zetKlaar('omleiden');
  db._sqlite.exec(`UPDATE instellingen SET waarde = 'test@x.be' WHERE sleutel = 'bericht_omleidadres'`);
  const uit = await stuur(db, { groep: 'iedereen', uitvoeren: true });
  assert.equal(uit.omgeleid, true);
  assert.deepEqual(uit.mails.map((m) => m.to), ['test@x.be']);
  assert.match(uit.mails[0].text, /bedoeld voor 5 ontvanger[\s\S]*Hallo Fien,/);
  assert.equal(namen(await stuur(db, { groep: 'iedereen' })).length, 5);
  // Is er niemand meer, dan vertrekt er ook geen 'bedoeld voor 0'.
  db._sqlite.exec(`DELETE FROM rollen WHERE persoon_id = 'fluit'`);
  assert.equal((await stuur(db, { groep: 'officials', uitvoeren: true })).mails.length, 0);
});

test('in de modus uit vertrekt er niets, en het logboek houdt enkel het onderwerp', async () => {
  const db = zetKlaar('uit');
  const uit = await stuur(db, { groep: 'officials', uitvoeren: true });
  assert.deepEqual([uit.reden, uit.mails.length], ['modus uit', 0]);
  const r = db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'bericht niet verstuurd (modus uit)'`).get();
  assert.match(r.details, /^\d+ ontvangers: \S/);
  assert.doesNotMatch(r.details, /Hallo|Fien/);
});

test('één persoon: ook opnieuw of met een account, maar het scherm weet het', async () => {
  const db = zetKlaar();
  const eerste = await stuur(db, { persoon_id: 'speler', uitvoeren: true });
  assert.deepEqual(eerste.mails.map((m) => m.to), ['sam@x.be']);
  const plan = await stuur(db, { persoon_id: 'speler' });
  assert.ok(plan.verwelkomd_op);
  assert.equal(plan.account, false);
  assert.equal((await stuur(db, { persoon_id: 'speler', uitvoeren: true })).verstuurd, 1);
  assert.equal((await stuur(db, { persoon_id: 'baas' })).account, true);
});

test('wat niet kan, wordt geweigerd met een reden', async () => {
  const db = zetKlaar();
  assert.match((await stuur(db, { persoon_id: 'kind' }, { status: 409 })).fout, /geen e-mailadres/);
  assert.match((await stuur(db, { persoon_id: 'weg' }, { status: 409 })).fout, /te verwijderen/);
  assert.match((await stuur(db, { persoon_id: 'proef' }, { status: 409 })).fout, /testpersoon/);
  await stuur(db, { persoon_id: 'bestaatniet' }, { status: 404 });
  await stuur(db, {}, { status: 400 });
  await stuur(db, { groep: 'ploeg' }, { status: 400 });
  await stuur(db, { groep: 'ploeg', team_guid: 'T9' }, { status: 400 });
});

test('het logboek zegt wie ze kreeg, ook na honderd ontvangers en in één query per batch', async () => {
  const db = zetKlaar();
  const s = db._sqlite;
  for (let i = 0; i < 230; i += 1) {
    s.exec(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('x${i}', 'Nr', '${String(i).padStart(3, '0')}', 'x${i}@x.be');
            INSERT INTO rollen (persoon_id, rol) VALUES ('x${i}', 'YO')`);
  }
  s.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('mail_daggrens', '1000')`);
  let queries = 0;
  const geteld = { ...db, prepare: (q) => { queries += 1; return db.prepare(q); } };
  const uit = await stuur(geteld, { groep: 'officials', uitvoeren: true });
  assert.equal(uit.verstuurd, 231);
  assert.equal(new Set(uit.mails.map((m) => m.to)).size, 231);
  assert.equal(bewaard(db).length, 231);
  assert.ok(queries < 25, `${queries} queries`);
  const log = s.prepare(`SELECT * FROM logboek WHERE wat = 'welkomstmail verstuurd'`).get();
  assert.equal(log.wie, 'baas');
  assert.match(log.details, /^231 verstuurd, 0 later, 0 mislukt — Nr 000, .* en nog 211$/);
});

test('een mededeling geeft iedereen nog altijd dezelfde tekst, bewaard zoals ze vertrok', async () => {
  const db = zetKlaar();
  const echt = globalThis.fetch;
  let mails;
  globalThis.fetch = async (u, o) => { mails = JSON.parse(o.body); return new Response('{}'); };
  try {
    await mededelingPlaatsen({
      db, env: {}, persoon: { id: 'baas' }, seizoen: S,
      request: new Request('https://x', { method: 'POST', body: JSON.stringify({ tekst: 'Clubfeest', geldig_tot: new Date(Date.now() + 9e7).toISOString(), uitvoeren: true }) }),
    });
  } finally { globalThis.fetch = echt; }
  assert.deepEqual(mails.map((m) => m.text), ['Clubfeest']);
  assert.deepEqual(bewaard(db).map((r) => [r.persoon_id, r.soort, r.inhoud]), [['baas', 'nieuws', 'Clubfeest']]);
});

test('de opkuis laat de welkomstmail staan: dat is het bewijs dat iemand ze kreeg', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO berichten (persoon_id, kanaal, onderwerp, soort, verzonden) VALUES
    ('fluit', 'mail', 'w', 'welkom', datetime('now', '-300 days')), ('fluit', 'mail', 'n', 'nieuws', datetime('now', '-300 days')),
    ('fluit', 'mail', 'z', NULL, datetime('now', '-300 days'))`);
  assert.equal(await kuisBerichtenOp(db), 2);
  assert.equal((await stuur(db, { groep: 'officials' })).al_verwelkomd, 1);
  // Een bericht dat enkel een test was, telt niet.
  db._sqlite.exec(`UPDATE berichten SET is_test = 1`);
  assert.equal((await stuur(db, { groep: 'officials' })).al_verwelkomd, 0);
});

test('enkel wie personen beheert, en niet terwijl hij als iemand anders werkt', async () => {
  const route = ROUTES.find((r) => r.pad === '/api/admin/welkom');
  assert.deepEqual([route.methode, route.recht, route.enkelZelf], ['POST', 'personen.beheren', true]);
});

test('het scherm: aantallen, waarom iemand niet, en geen HTML uit een naam', () => {
  const leeg = { ontvangers: [], heeft_account: 2, al_verwelkomd: 1, zonder_mail: 0, voorbeeld: null };
  assert.match(planHtml(leeg), /Niemand in deze groep[\s\S]*Niet: 2 met een account, 1 die ze al kreeg\./);
  const vol = planHtml({ ...leeg, ontvangers: ['<i>A</i>', 'B'], voorbeeld: { voor: '<i>A</i>', tekst: 'Hallo <b>' } });
  assert.match(vol, /2 personen krijgen/);
  assert.doesNotMatch(vol, /<i>|Hallo <b>/);
  const een = planHtml({ ...leeg, heeft_account: 0, al_verwelkomd: 0, ontvangers: ['A'], account: true, verwelkomd_op: 'x' });
  assert.match(een, /meldde zich al eens aan[\s\S]*Je stuurt ze nu opnieuw[\s\S]*A krijgt/);
  assert.doesNotMatch(een, /Niet:/);
});

test('het scherm zegt eerlijk wat er vertrok', () => {
  assert.deepEqual(uitkomstTekst({ verstuurd: 3, mislukt: 0 }), { tekst: 'Verstuurd naar 3 personen.', fout: false });
  assert.match(uitkomstTekst({ verstuurd: 0, mislukt: 0, reden: 'modus uit' }).tekst, /niets verstuurd/);
  assert.match(uitkomstTekst({ verstuurd: 0, mislukt: 0, reden: 'geen omleidadres' }).tekst, /niets verstuurd/);
  assert.match(uitkomstTekst({ verstuurd: 0, mislukt: 0, omgeleid: true }).tekst, /testadres/);
  // Wat op het scherm staat, noemt geen sleutel uit de databank (0.60.0).
  for (const reden of ['modus uit', 'geen omleidadres']) assert.doesNotMatch(uitkomstTekst({ verstuurd: 0, mislukt: 0, reden }).tekst, /bericht_modus|omleid/);
  const deels = uitkomstTekst({ verstuurd: 100, mislukt: 31 });
  assert.equal(deels.fout, true);
  assert.match(deels.tekst, /31 mislukt/);
  assert.match(uitkomstTekst({ verstuurd: 0, mislukt: 0 }).tekst, /niemand meer/);
});
