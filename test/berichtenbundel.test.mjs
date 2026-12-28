// Veel berichten in één oproep, en de knop om te herinneren (0.71.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { verwittigBundel, MAX_PUSH } from '../src/lib/verwittigen.js';
import { verstuurWachtrij, alsTijd } from '../src/lib/maildienst.js';
import { herinneren } from '../src/routes/admin/herinneren.js';
import { aanwezigheidTonen } from '../src/routes/admin/aanwezigheid-beheer.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { knop, vraag } from '../public/js/schermen/herinner.js';

const KIND = `${new Date().getUTCFullYear() - 10}-01-01`;
const DAG = plusDagen(brusselDatum(), 3);

function zetKlaar({ modus = 'normaal', gebruikt = 0 } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', 'S', 'Club G14 A', 'U14 A'), ('T2', 'S', 'Club G12 A', 'U12 A');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('coach', 'Cas', 'Coach', 'cas@x.be', '1980-01-01'), ('pv', 'Pia', 'Ploeg', 'pia@x.be', '1980-01-01'), ('ander', 'An', 'Ander', 'an@x.be', '1980-01-01'),
      ('mama', 'Mia', 'Mama', 'mia@x.be', '1980-01-01'), ('kim', 'Kim', 'Kind', NULL, '${KIND}'), ('bo', 'Bo', 'Kind', 'bo@x.be', '${KIND}'),
      ('gus', 'Gus', 'Groot', 'gus@x.be', '1990-01-01'), ('stil', 'Sam', 'Stil', NULL, '1990-01-01');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum, actief) VALUES ('weg', 'Wim', 'Weg', 'wim@x.be', '1980-01-01', 0);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('pv', 'PLOEGV', 'T1', 'S'), ('ander', 'COACH', 'T2', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'S'), ('bo', 'T1', 'S'), ('gus', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim'), ('mama', 'bo');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, locatie_tekst) VALUES (1, 'T1', 'S', '${DAG}', '18:30', '20:00', 'Zaal A');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${DAG}', '14:00', 1, 'Lier');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
    UPDATE instellingen SET waarde = 'test@x.be' WHERE sleutel = 'bericht_omleidadres';
    INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now', '-2 hours'), ${gebruikt});
  `);
  const oproepen = [];
  const met = async (fn, antwoord = () => null) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      if (!String(url).includes('resend')) { oproepen.push('push'); return new Response('', { status: 500 }); }
      const mails = [JSON.parse(o.body)].flat();
      oproepen.push(mails);
      return antwoord(mails) ?? Response.json({ id: 'm' });
    };
    try { return await fn(); } finally { globalThis.fetch = echt; }
  };
  const env = { RESEND_API_KEY: 'x' };
  const bundel = (berichten, opties, antwoord) => met(() => verwittigBundel({ db, env }, berichten, opties), antwoord);
  const roep = async (doe, wie, { body, url = 'https://x' } = {}) => {
    const r = await met(async () => doe({
      db, env, persoon: { id: wie }, rechten: await rechtenVoor(db, wie, 'S'), seizoen: { code: 'S' },
      request: new Request(url, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    }));
    return { status: r.status, body: await r.json() };
  };
  const herinner = (body = {}, wie = 'coach') => roep(herinneren, wie, { body: { soort: 'training', activiteit_id: 1, uitvoeren: true, ...body } });
  const alles = (sql) => s.prepare(sql).all().map((r) => ({ ...r }));
  return { db, s, env, met, bundel, herinner, roep, oproepen, mails: () => oproepen.filter(Array.isArray).flat(), alles };
}
const b = (persoon_id, inhoud = `Voor ${persoon_id}`, extra = {}) => ({ persoon_id, onderwerp: 'O', inhoud, ...extra });

test('elk zijn eigen tekst, en toch één oproep', async () => {
  const z = zetKlaar();
  const uit = await z.bundel([b('kim'), b('bo'), b('gus')], { soort: 'training' });
  assert.deepEqual([uit.verstuurd, uit.niet, z.oproepen.length], [3, 0, 1]);
  // Een andere tekst per kind: dan twee mails voor de mama, elk voor het juiste kind.
  const mia = z.mails().filter((m) => m.to === 'mia@x.be').map((m) => m.text).sort();
  assert.deepEqual(mia, ['Dit bericht is voor Bo Kind.\n\nVoor bo', 'Dit bericht is voor Kim Kind.\n\nVoor kim']);
  assert.deepEqual(z.alles('SELECT persoon_id, inhoud, soort FROM berichten ORDER BY persoon_id'),
    ['bo', 'gus', 'kim'].map((id) => ({ persoon_id: id, inhoud: `Voor ${id}`, soort: 'training' })));
});

test('wie geen adres heeft, staat open in het logboek; wie stopte, enkel op vraag', async () => {
  const z = zetKlaar();
  const uit = await z.bundel([b('stil'), b('gus'), b('weg')]);
  assert.deepEqual([uit.verstuurd, uit.niet, uit.reden], [1, 1, 'geen e-mailadres']);
  assert.deepEqual(z.alles(`SELECT details, afgehandeld FROM logboek WHERE soort = 'fout'`), [{ details: 'stil: O', afgehandeld: 0 }]);
  assert.equal((await z.bundel([b('weg')], { ookVertrokken: true })).verstuurd, 1);
});

test('een slecht adres tussen veel andere: in weinig oproepen gevonden, de rest krijgt zijn mail', async () => {
  const z = zetKlaar();
  const ids = Array.from({ length: 48 }, (_, i) => `x${i}`);
  for (const id of ids) z.s.exec(`INSERT INTO personen (id, voornaam, email, geboortedatum) VALUES ('${id}', '${id}', '${id === 'x30' ? 'slecht' : `${id}@x.be`}', '1990-01-01')`);
  const uit = await z.bundel(ids.map((id) => b(id)), {}, (m) => (m.some((x) => x.to === 'slecht') ? new Response('{}', { status: 422 }) : null));
  assert.deepEqual([uit.verstuurd, uit.niet, uit.reden], [47, 1, 'versturen mislukt']);
  assert.ok(z.oproepen.length <= 13, `${z.oproepen.length} oproepen`);
  assert.equal(z.db._sqlite.prepare('SELECT sum(aantal) AS n FROM mail_teller').get().n, 47, 'wat geweigerd werd, telt niet mee');
  // Alles slecht: het zoeken stopt, ver onder de vijftig oproepen.
  z.oproepen.length = 0;
  await z.bundel(ids.map((id) => b(id)), {}, () => new Response('{}', { status: 422 }));
  assert.ok(z.oproepen.length <= 17, `${z.oproepen.length} oproepen`);
});

test('op de daggrens: elk zijn eigen termijn en opmaak, en te laat is te laat', async () => {
  const z = zetKlaar({ gebruikt: 100 });
  const nu = Date.now(); // één keer: anders valt de test op de grens van twee seconden
  const over = (uren) => alsTijd(new Date(nu + uren * 3600000));
  const uit = await z.bundel([
    b('gus', 'a', { geldigTot: over(5), mailInhoud: async () => 'Aanwezig: https://teamassist.clubassist.org/antwoord.html#j.x' }),
    b('coach', 'c', { geldigTot: over(-1) }),
  ]);
  assert.deepEqual([uit.verstuurd, uit.uitgesteld, uit.niet], [1, 1, 1]);
  const [rij, ...rest] = z.alles('SELECT persoon_id, email, geldig_tot, html FROM mail_wachtrij');
  assert.equal(rest.length, 0);
  assert.deepEqual([rij.persoon_id, rij.email, rij.geldig_tot], ['gus', null, over(5)]);
  assert.match(rij.html, /<a href/);
  assert.match(z.alles(`SELECT details FROM logboek WHERE soort = 'fout'`)[0].details, /cas@x\.be: O — de daggrens/);
  z.s.exec('DELETE FROM mail_teller');
  await z.met(() => verstuurWachtrij({ db: z.db, env: z.env }));
  assert.match(z.mails()[0].html, /<a href/);
});

test('op het testadres: elke verschillende tekst één keer', async () => {
  const z = zetKlaar({ modus: 'omleiden' });
  const uit = await z.bundel([b('kim', 'zelfde'), b('bo', 'zelfde'), b('gus', 'anders'), b('stil', 'zelfde')]);
  assert.deepEqual([uit.omgeleid, uit.verstuurd, uit.niet], [3, 0, 1]);
  assert.deepEqual(z.mails().map((m) => m.to), ['test@x.be', 'test@x.be']);
  assert.ok(z.mails().some((m) => /bedoeld voor 2 ontvanger/.test(m.text)));
  assert.equal(z.alles('SELECT id FROM berichten').length, 0);
  // Ook als die mail moet wachten, gaat ze later naar het testadres.
  const y = zetKlaar({ modus: 'omleiden', gebruikt: 100 });
  await y.bundel([b('gus')]);
  assert.deepEqual(y.alles('SELECT persoon_id, email FROM mail_wachtrij'), [{ persoon_id: null, email: 'test@x.be' }]);
});

test('aangemeld als iemand anders: enkel naar hem', async () => {
  const z = zetKlaar();
  z.env.ALS_PERSOON = 'gus';
  const uit = await z.bundel([b('gus'), b('bo')]);
  assert.deepEqual([uit.verstuurd, z.mails().map((m) => [m.to, m.subject])], [1, [['gus@x.be', '[TEST] O']]]);
});

test('veel toestellen: na een aantal meldingen gaat het per mail', async () => {
  const z = zetKlaar();
  const ids = Array.from({ length: MAX_PUSH + 15 }, (_, i) => `x${i}`);
  for (const id of ids) {
    z.s.exec(`INSERT INTO personen (id, voornaam, email, geboortedatum, kanaal_voorkeur) VALUES ('${id}', '${id}', '${id}@x.be', '1990-01-01', 'push');
      INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth) VALUES ('${id}', 'https://push.x/${id}', 'x', 'x')`);
  }
  const uit = await z.bundel(ids.map((id) => b(id)));
  assert.equal(uit.verstuurd, ids.length);
  assert.equal(z.mails().length, ids.length, 'geen enkele melding lukte, dus iedereen mail');
  assert.equal(z.alles('SELECT sum(mislukt) AS n FROM push_abonnementen')[0].n, MAX_PUSH);
  assert.equal(z.alles(`SELECT id FROM logboek WHERE wat LIKE '%voorkeur push%'`).length, ids.length);
});

test('herinneren: eerst zien wie, dan pas versturen, met knoppen in de mail', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('training', 1, 'T1', 'S', 'gus', 'SPELER', 'aanwezig')`);
  for (const uitvoeren of [undefined, 'ja', 1]) {
    const r = await z.herinner({ uitvoeren });
    assert.deepEqual(r.body, { droogloop: true, namen: ['Bo Kind', 'Kim Kind'], later: false });
  }
  assert.equal(z.oproepen.length, 0);
  const r = await z.herinner();
  assert.deepEqual([r.status, r.body.berichten.verstuurd, z.oproepen.length], [200, 2, 1]);
  assert.deepEqual(z.mails().map((m) => m.to).sort(), ['bo@x.be', 'mia@x.be', 'mia@x.be']);
  for (const m of z.mails()) {
    assert.match(m.text, /antwoord voor [a-z]+ \d+ [a-z]+ om 17:30\nAanwezig: https/, 'de dag voluit: de mail kan moeten wachten');
    assert.match(m.html, /<a href/);
  }
  assert.doesNotMatch(JSON.stringify(z.alles('SELECT * FROM berichten')), /antwoord\.html/);
  assert.match(z.alles(`SELECT details FROM logboek WHERE wie = 'coach'`)[0].details, /Training U14 A.*2 van 2 verwittigd \[training-1\]/);
});

test('herinneren: één keer per dag per activiteit', async () => {
  const z = zetKlaar();
  await z.herinner();
  assert.equal((await z.herinner()).status, 429);
  assert.equal((await z.herinner({ uitvoeren: false })).status, 429, 'ook het voorbeeld: anders belooft het iets');
  assert.equal((await z.herinner({ soort: 'wedstrijd' })).status, 200, 'wedstrijd 1 is niet training 1');
  z.s.exec(`UPDATE logboek SET tijdstip = datetime('now', '-21 hours')`);
  assert.equal((await z.herinner()).status, 200);
  // Kwam er niets aan, dan mag het opnieuw.
  const y = zetKlaar({ modus: 'uit' });
  await y.herinner();
  assert.equal((await y.herinner()).status, 200);
});

test('herinneren: enkel de begeleiding van die ploeg, en enkel als antwoorden nog kan', async () => {
  const z = zetKlaar();
  for (const wie of ['ander', 'gus', 'mama']) assert.equal((await z.herinner({}, wie)).status, 403, wie);
  assert.equal((await z.herinner({ uitvoeren: false }, 'pv')).status, 200, 'ook een ploegverantwoordelijke (0.80.0)');
  assert.equal((await z.herinner({ soort: 'feest' })).status, 400);
  assert.equal((await z.herinner({ activiteit_id: null })).status, 400);
  assert.equal((await z.herinner({ activiteit_id: 9 })).status, 404);
  for (const sql of [
    `UPDATE trainingen SET status = 'afgelast'`,
    `UPDATE trainingen SET datum = '${plusDagen(brusselDatum(), -1)}'`,
    `UPDATE teams SET opgave_toegelaten_training = 0`,
    `UPDATE teams SET opgave_termijn_training_uren = 200`,
  ]) {
    const y = zetKlaar();
    y.s.exec(sql);
    assert.equal((await y.herinner()).status, 409, sql);
    assert.equal(y.oproepen.length, 0);
  }
  for (const sql of [`UPDATE wedstrijden SET bij_bond = 0`, `INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, forfait) VALUES (1, 'G14', 'uit')`]) {
    const y = zetKlaar();
    y.s.exec(sql);
    assert.equal((await y.herinner({ soort: 'wedstrijd' })).status, 409, sql);
  }
});

test('herinneren: met een gepubliceerde selectie enkel wie erbij is', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE teams SET selectie_aan = 1; INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'gus')`);
  assert.equal((await z.herinner({ soort: 'wedstrijd', uitvoeren: false })).body.namen.length, 3, 'nog een klad');
  z.s.exec(`UPDATE wedstrijden SET selectie_gepubliceerd = 1`);
  assert.deepEqual((await z.herinner({ soort: 'wedstrijd', uitvoeren: false })).body.namen, ['Gus Groot']);
});

test('het scherm van de coach weet hoeveel er nog moeten antwoorden, ook bij een ploegverantwoordelijke', async () => {
  const z = zetKlaar();
  const toon = async (wie) => (await z.roep(aanwezigheidTonen, wie, { url: 'https://x/?soort=training&activiteit=1' })).body.herinneren;
  assert.deepEqual([await toon('coach'), await toon('pv')], [3, 3]);
  z.s.exec(`UPDATE trainingen SET status = 'afgelast'`);
  assert.equal(await toon('coach'), 0);
  assert.match(knop(1), /1 speler antwoordde nog niet/);
  assert.match(knop(3), /3 spelers antwoordden nog niet/);
  assert.doesNotMatch(vraag({ namen: ['<img>'], later: true }), /<img>/);
  assert.match(vraag({ namen: ['A'], later: true }), /later/);
  assert.doesNotMatch(vraag({ namen: ['A'], later: false }), /later/);
});
