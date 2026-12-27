// Een bericht van de coach aan zijn eigen ploeg (0.70.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { ploegBericht, PER_DAG, TEKST_MAX, ONDERWERP_MAX } from '../src/routes/admin/ploegbericht.js';
import { verwittigPloeg } from '../src/lib/verwittigen.js';
import { verstuurWachtrij } from '../src/lib/maildienst.js';
import { formulier, voorbeeld, uitslag } from '../public/js/schermen/ploeg-bericht.js';

const S = 'S';
const KIND = `${new Date().getUTCFullYear() - 10}-01-01`;

/** T1: Kim en Bo (kinderen van Mia; Kim zonder adres), Gus (volwassen), Sam (geen adres). */
function zetKlaar({ modus = 'normaal', gebruikt = 0 } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1), ('oud', 'Vroeger', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', 'S', 'Club G14 A', 'U14 A'), ('T2', 'S', 'Club G12 A', 'U12 A'), ('T1', 'oud', 'Club G14 A', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('coach', 'Cas', 'Coach', 'cas@x.be', '1980-01-01'), ('hulp', 'Hans', 'Hulp', 'hans@x.be', '1980-01-01'), ('pv', 'Pia', 'Ploeg', 'pia@x.be', '1980-01-01'),
      ('ander', 'An', 'Ander', 'an@x.be', '1980-01-01'), ('baas', 'Bea', 'Baas', 'bea@x.be', '1980-01-01'), ('mama', 'Mia', 'Mama', 'mia@x.be', '1980-01-01'),
      ('kim', 'Kim', 'Kind', NULL, '${KIND}'), ('bo', 'Bo', 'Kind', 'bo@x.be', '${KIND}'), ('groot', 'Gus', 'Groot', 'gus@x.be', '1990-01-01'), ('stil', 'Sam', 'Stil', NULL, '1990-01-01');
    INSERT INTO personen (id, voornaam, achternaam, email, actief) VALUES ('weg', 'Wim', 'Weg', 'wim@x.be', 0);
    INSERT INTO personen (id, voornaam, achternaam, email, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 'proef@x.be', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('hulp', 'COORD', 'T1', 'S'), ('pv', 'PLOEGV', 'T1', 'S'),
      ('ander', 'COACH', 'T2', 'S'), ('ander', 'COACH', 'T1', 'oud'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'S'), ('bo', 'T1', 'S'), ('groot', 'T1', 'S'), ('stil', 'T1', 'S'), ('weg', 'T1', 'S'), ('proef', 'T1', 'S'), ('groot', 'T1', 'oud');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim'), ('mama', 'bo');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
    UPDATE instellingen SET waarde = 'test@x.be' WHERE sleutel = 'bericht_omleidadres';
    INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now', '-2 hours'), ${gebruikt});
  `);
  const oproepen = [];
  const met = async (fn, antwoord = () => null) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      const mails = [JSON.parse(o.body)].flat();
      oproepen.push(mails);
      return antwoord(mails) ?? Response.json({ id: 'm' });
    };
    try { return await fn(); } finally { globalThis.fetch = echt; }
  };
  const stuur = (over = {}, wie = 'coach', { seizoen = S, antwoord } = {}) =>
    met(async () => {
      const r = await ploegBericht({
        db, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) },
        rechten: await rechtenVoor(db, wie, seizoen), seizoen: { code: seizoen },
        request: new Request('https://x', { method: 'POST', body: JSON.stringify({ team: 'T1', groep: 'iedereen', onderwerp: 'Truitjes', tekst: 'Breng je truitje mee.', uitvoeren: true, ...over }) }),
      });
      return { status: r.status, body: await r.json() };
    }, antwoord);
  const alles = (sql) => s.prepare(sql).all().map((r) => ({ ...r }));
  return { db, s, met, stuur, oproepen, mails: () => oproepen.flat(), alles };
}
const status = (n) => () => new Response('{"name":"x"}', { status: n });

test('de droogloop toont wie het krijgt en hoe het eruitziet, en verstuurt niets', async () => {
  const z = zetKlaar();
  for (const uitvoeren of [undefined, 'ja', 1]) {
    const r = await z.stuur({ uitvoeren });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.droogloop, true);
    assert.deepEqual(r.body.ontvangers, { spelers: ['Bo Kind', 'Gus Groot', 'Kim Kind', 'Sam Stil'], begeleiding: ['Hans Hulp', 'Pia Ploeg'], ouders: 1, onbereikbaar: ['Sam Stil'] });
    assert.equal(r.body.bericht.onderwerp, 'U14 A: Truitjes');
    assert.match(r.body.bericht.inhoud, /^Breng je truitje mee\.\n\nCas Coach\n\n.*komt niet aan\.$/s);
    assert.equal(r.body.later, false);
  }
  assert.equal(z.oproepen.length, 0);
  assert.equal(z.alles('SELECT id FROM logboek').length + z.alles('SELECT id FROM berichten').length, 0);
});

test('versturen: alles in één oproep, een ouder van twee kinderen krijgt één mail', async () => {
  const z = zetKlaar();
  const r = await z.stuur();
  assert.deepEqual(r.body.berichten, { verstuurd: 5, uitgesteld: 0, niet: 1, namen: ['Sam Stil'], reden: 'geen e-mailadres' });
  assert.equal(z.oproepen.length, 1);
  assert.deepEqual(z.mails().map((m) => m.to).sort(), ['bo@x.be', 'gus@x.be', 'hans@x.be', 'mia@x.be', 'pia@x.be']);
  const mia = z.mails().find((m) => m.to === 'mia@x.be');
  assert.equal(mia.subject, 'Voor Bo en Kim: U14 A: Truitjes');
  assert.match(mia.text, /^Dit bericht is voor Bo Kind en Kim Kind\.\n\nBreng je truitje mee\./);
  assert.equal(z.mails().find((m) => m.to === 'gus@x.be').subject, 'U14 A: Truitjes');
  // Eén rij per persoon van de ploeg. De coach leest na wat hij stuurde, al gelezen.
  const rijen = z.alles('SELECT persoon_id, onderwerp, gelezen_op IS NOT NULL AS gelezen, soort FROM berichten ORDER BY persoon_id');
  assert.deepEqual(rijen.map((x) => x.persoon_id), ['bo', 'coach', 'groot', 'hulp', 'kim', 'pv']);
  assert.deepEqual(rijen[1], { persoon_id: 'coach', onderwerp: 'Verstuurd: U14 A: Truitjes', gelezen: 1, soort: 'ploeg' });
  assert.equal(rijen[0].gelezen, 0);
  const log = z.alles(`SELECT wie, details FROM logboek WHERE wat = 'bericht aan een ploeg'`);
  assert.deepEqual(log, [{ wie: 'coach', details: 'U14 A, iedereen: 5 van 6 verwittigd [T1]' }]);
  assert.doesNotMatch(JSON.stringify(z.alles('SELECT * FROM logboek')), /truitje/i, 'de tekst hoort niet in het logboek');
});

test('enkel de spelers, of enkel de begeleiding', async () => {
  const z = zetKlaar();
  await z.stuur({ groep: 'spelers' });
  assert.deepEqual(z.mails().map((m) => m.to).sort(), ['bo@x.be', 'gus@x.be', 'mia@x.be']);
  z.oproepen.length = 0;
  const r = await z.stuur({ groep: 'begeleiding' });
  assert.deepEqual(z.mails().map((m) => m.to).sort(), ['hans@x.be', 'pia@x.be'], 'geen ouders bij een bericht aan de begeleiding');
  assert.equal(r.body.ontvangers.ouders, 0);
});

test('enkel de coach, de coördinator en de beheerder, voor hun ploeg van dit seizoen', async () => {
  const z = zetKlaar();
  for (const wie of ['pv', 'groot', 'mama', 'ander']) assert.equal((await z.stuur({}, wie)).status, 403, wie);
  assert.equal((await z.stuur({}, 'ander', { seizoen: 'oud' })).status, 404, 'een coach van vorig jaar');
  assert.equal((await z.stuur({ team: 'T9' }, 'baas')).status, 404);
  assert.equal(z.oproepen.length, 0);
  for (const wie of ['hulp', 'baas']) assert.equal((await z.stuur({}, wie)).status, 200, wie);
  assert.match(z.mails()[0].text, /Hans Hulp/, 'de naam komt van wie aangemeld is');
});

test('wat er niet klopt, wordt geweigerd', async () => {
  const z = zetKlaar();
  for (const over of [{ team: '' }, { groep: 'ouders' }, { groep: 'toString' }, { onderwerp: ' ' }, { onderwerp: 'x'.repeat(ONDERWERP_MAX + 1) }, { tekst: '' }, { tekst: 'x'.repeat(TEKST_MAX + 1) }]) {
    assert.equal((await z.stuur(over)).status, 400, JSON.stringify(over).slice(0, 40));
  }
  assert.equal((await z.stuur({ team: 'T2', uitvoeren: false }, 'ander')).status, 400, 'een ploeg zonder iemand');
  assert.equal(z.oproepen.length, 0);
  await z.stuur({ onderwerp: 'Een\nBcc: x@y.be' });
  assert.equal(z.mails()[0].subject.includes('\n'), false);
});

test('hoogstens vijf per ploeg per dag', async () => {
  const z = zetKlaar();
  for (let i = 0; i < PER_DAG; i += 1) assert.equal((await z.stuur({}, i % 2 ? 'hulp' : 'coach')).status, 200);
  const n = z.oproepen.length;
  assert.equal((await z.stuur()).status, 429);
  assert.equal(z.oproepen.length, n);
  z.s.exec(`INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('groot', 'T2', 'S')`);
  assert.equal((await z.stuur({ team: 'T2' }, 'ander')).status, 200, 'een andere ploeg telt apart');
  z.s.exec(`UPDATE logboek SET tijdstip = datetime('now', '-25 hours')`);
  assert.equal((await z.stuur()).status, 200);
});

test('op de daggrens wacht de rest, met elk zijn eigen onderwerp; dringend gaat voor', async () => {
  const z = zetKlaar({ gebruikt: 58 });
  assert.equal((await z.stuur({ uitvoeren: false })).body.later, true);
  assert.equal((await z.stuur({ uitvoeren: false, dringend: true })).body.later, false);
  const r = await z.stuur();
  assert.equal(z.mails().length, 2);
  assert.deepEqual([r.body.berichten.verstuurd, r.body.berichten.niet], [5, 1]);
  assert.ok(r.body.berichten.uitgesteld >= 3);
  assert.equal(z.alles('SELECT persoon_id FROM berichten').length, 7, 'ook de beheerder hoort van de daggrens');
  z.s.exec('DELETE FROM mail_teller');
  z.oproepen.length = 0;
  await z.met(() => verstuurWachtrij({ db: z.db, env: { RESEND_API_KEY: 'x' } }));
  assert.equal(z.mails().length, 3);
  assert.equal(z.mails().find((m) => m.to === 'mia@x.be').subject, 'Voor Bo en Kim: U14 A: Truitjes');

  const y = zetKlaar({ gebruikt: 60 });
  assert.equal((await y.stuur({ dringend: true })).body.berichten.uitgesteld, 0);
  assert.equal(y.mails().length, 5);
  const x = zetKlaar({ gebruikt: 90 });
  await x.stuur({ dringend: true });
  assert.deepEqual(x.alles('SELECT DISTINCT dringend FROM mail_wachtrij'), [{ dringend: 1 }]);
});

test('één slecht adres houdt de ploeg niet tegen; een storing staat in het logboek', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE personen SET email = 'slecht' WHERE id = 'groot'`);
  const r = await z.stuur({}, 'coach', { antwoord: (m) => (m.some((x) => x.to === 'slecht') ? status(422)() : null) });
  assert.deepEqual(r.body.berichten, { verstuurd: 4, uitgesteld: 0, niet: 2, namen: ['Gus Groot', 'Sam Stil'], reden: 'versturen mislukt' });
  assert.equal(z.alles(`SELECT id FROM berichten WHERE persoon_id = 'groot'`).length, 0);

  const y = zetKlaar();
  const s = await y.stuur({}, 'coach', { antwoord: status(500) });
  assert.deepEqual([s.body.berichten.verstuurd, s.body.berichten.niet], [0, 6]);
  assert.equal(y.oproepen.length, 1, 'niet nog eens per persoon');
  assert.equal(y.alles(`SELECT afgehandeld FROM logboek WHERE soort = 'fout'`)[0].afgehandeld, 0);
});

test('testadres en uit: niets naar de leden, en het antwoord zegt dat', async () => {
  const z = zetKlaar({ modus: 'omleiden' });
  const r = await z.stuur();
  assert.deepEqual([r.body.berichten.omgeleid, r.body.berichten.niet], [5, 1]);
  assert.deepEqual(z.mails().map((m) => m.to), ['test@x.be']);
  assert.equal(z.alles('SELECT id FROM berichten').length, 0);
  assert.match(uitslag(r.body), /testadres/);
  const y = zetKlaar({ modus: 'uit' });
  const u = await y.stuur();
  assert.equal(y.oproepen.length, 0);
  assert.deepEqual([u.body.berichten.verstuurd, u.body.berichten.reden], [0, 'modus uit']);
  assert.match(uitslag(u.body), /niets vertrokken/);
});

test('een coach die zelf ouder is, krijgt geen kopie voor zijn kind', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('coach', 'kim'), ('hulp', 'kim')`);
  const r = await z.stuur();
  assert.equal(z.mails().some((m) => m.to === 'cas@x.be'), false);
  assert.equal(z.mails().filter((m) => m.to === 'hans@x.be').length, 1, 'wie zelf bij de ploeg hoort, krijgt het één keer');
  assert.equal(r.body.berichten.verstuurd, 5);
  assert.equal(r.body.ontvangers.ouders, 2, 'Mia en Hans, niet de coach zelf');
});

test('verwittigPloeg slaat zelf over wie inactief is of een testpersoon', async () => {
  const z = zetKlaar();
  const uit = await z.met(() => verwittigPloeg({ db: z.db, env: { RESEND_API_KEY: 'x' } }, ['groot', 'weg', 'proef'], { onderwerp: 'O', inhoud: 'I' }));
  assert.deepEqual([uit.verstuurd, uit.niet], [1, 0]);
  assert.deepEqual(z.mails().map((m) => m.to), ['gus@x.be']);
});

test('wie push koos zonder toestel, krijgt mail', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE personen SET kanaal_voorkeur = 'push' WHERE id = 'groot'`);
  await z.stuur();
  assert.ok(z.mails().some((m) => m.to === 'gus@x.be'));
});

test('het scherm: niets uit een veld wordt opmaak', () => {
  const v = '<img src=x>"';
  assert.doesNotMatch(formulier({ onderwerp: v, tekst: v }), /<img/);
  const p = { ontvangers: { spelers: [v], begeleiding: [], ouders: 2, onbereikbaar: [v] }, bericht: { onderwerp: v, inhoud: v }, later: true, dringend: false };
  assert.doesNotMatch(voorbeeld(p), /<img/);
  assert.match(voorbeeld(p), /1 speler, 2 ouders die meelezen/);
  assert.match(voorbeeld(p), /Dit is dringend/);
  assert.doesNotMatch(voorbeeld({ ...p, dringend: true }), /vink/);
  assert.doesNotMatch(voorbeeld({ ...p, later: false }), /later/);
  assert.equal(uitslag({ berichten: { verstuurd: 5, uitgesteld: 1, niet: 1, namen: ['Sam Stil'], reden: 'geen e-mailadres' } }),
    '5 personen zijn verwittigd. Bij 1 persoon vertrekt een mail later, want de daggrens is bereikt. 1 persoon kreeg geen bericht (geen e-mailadres): Sam Stil.');
});
