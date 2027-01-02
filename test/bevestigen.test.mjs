// Een e-mailadres of gsm-nummer laten bevestigen, en de eerste berichten in drie talen (S104, 0.108.0).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import worker from '../src/index.js';
import { koekje } from './aanmelden.mjs';
import { verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { overzichtHtml, signalen, uitslagTekst } from '../public/js/schermen/persoon.js';
import { bevestigplanHtml, kaartHtml } from '../public/js/schermen/personen.js';
import { PUNTEN } from '../public/js/schermen/aandacht.js';

const APP = 'https://teamassist.clubassist.org';

function zetKlaar({ modus = 'normaal', sms = false } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'S', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', NULL), ('tom', 'Tom', 'Een', 'tom@x.be', '+32 470 11 11 11'), ('fay', 'Fay', 'Frans', 'fay@x.be', '016 11 22 33'),
      ('geen', 'Gil', 'Geen', NULL, '+32 470 22 22 22'), ('ouder', 'Olga', 'Ouder', 'olga@x.be', NULL);
    INSERT INTO personen (id, voornaam, achternaam, email, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 'proef@x.be', 1);
    UPDATE personen SET taal = 'fr', taal_gekozen = 1 WHERE id = 'fay';
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ouder', 'tom');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('tom', 'T1', 'S');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
    INSERT INTO instellingen (sleutel, waarde) VALUES ('bericht_omleidadres', 'test@x.be') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;
    INSERT INTO instellingen (sleutel, waarde) VALUES ('clubnaam', 'BC Test') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;
    ${sms ? `INSERT INTO instellingen (sleutel, waarde) VALUES ('sms_dienst', 'spryng');` : ''}
  `);
  const env = { DB: db, RESEND_API_KEY: 'x', SMS_SLEUTEL: 'k' };
  const mails = [];
  const stand = { resend: 200 };
  const vraag = async (pad, body = null, wie = 'baas') => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      const b = JSON.parse(o.body);
      if (stand.resend === 200) mails.push(...[].concat(b));
      return new Response('{"data":[]}', { status: stand.resend });
    };
    try {
      const r = await worker.fetch(new Request(`${APP}${pad}`, {
        method: body ? 'POST' : 'GET', headers: wie ? { cookie: koekje(db, `${wie}@x.be`) } : {}, ...(body ? { body: JSON.stringify(body) } : {}),
      }), env, {});
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const link = (naar) => mails.findLast((m) => [m.to].flat()[0] === naar).text.match(/bevestig\.html#(\w+)/)[1];
  const rij = (id, soort = 'email') => { const r = s.prepare('SELECT waarde, stand, link_hash, gevraagd_door FROM contactbewijzen WHERE persoon_id = ? AND soort = ?').get(id, soort); return r && { ...r }; };
  const persoon = (id) => ({ ...s.prepare('SELECT * FROM personen WHERE id = ?').get(id) });
  const fiche = async (id) => (await vraag(`/api/admin/persoon?id=${id}`)).body;
  const een = (id, soort = 'email') => vraag('/api/admin/bevestiging', { soort, persoon_id: id, uitvoeren: true });
  return { db, s, env, mails, stand, vraag, link, rij, persoon, fiche, een };
}

test('één persoon vragen: een mail naar dat adres alleen, en een tik op ja bevestigt het', async () => {
  const z = zetKlaar();
  const uit = await z.een('tom');
  assert.deepEqual([uit.status, uit.body.ontvangers, uit.body.verstuurd], [200, ['Tom Een'], 1]);
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]), ['tom@x.be'], 'geen kopie naar de ouder: met de link kan je antwoorden');
  const [m] = z.mails;
  assert.ok(m.text.includes('BC Test') && m.text.includes('Hallo Tom') && !m.text.includes('Een'), 'enkel de voornaam');
  assert.equal(z.s.prepare('SELECT count(*) AS n FROM berichten').get().n, 0, 'de link staat ook niet in Mijn berichten');
  const link = z.link('tom@x.be');
  assert.ok(!JSON.stringify([z.rij('tom'), z.s.prepare('SELECT * FROM logboek').all(), z.s.prepare('SELECT * FROM mail_wachtrij').all()]).includes(link));
  assert.deepEqual([z.rij('tom').stand, z.rij('tom').gevraagd_door], ['gevraagd', 'baas']);
  assert.equal((await z.fiche('tom')).bevestigd.email.stand, 'gevraagd');

  const bekijk = await z.vraag('/api/bevestig/bekijken', { link }, null);
  assert.deepEqual(bekijk.body, { voornaam: 'Tom', club: 'BC Test', taal: null, proef: false });
  assert.equal(z.rij('tom').stand, 'gevraagd', 'bekijken is nog geen antwoord');
  assert.equal((await z.vraag('/api/bevestig', { link, antwoord: 'misschien' }, null)).status, 400);
  assert.equal((await z.vraag('/api/bevestig', { link, antwoord: 'ja' }, null)).status, 200);
  assert.deepEqual([z.rij('tom').stand, z.rij('tom').link_hash], ['ja', null]);
  assert.equal(z.s.prepare(`SELECT count(*) AS n FROM sessies WHERE persoon_id = 'tom'`).get().n, 0, 'de link meldt niemand aan');
  for (const antwoord of ['ja', 'nee']) assert.equal((await z.vraag('/api/bevestig', { link, antwoord }, null)).status, 404, 'één keer');
  assert.equal(z.persoon('tom').email, 'tom@x.be');
});

test('dit ben ik niet: er gaat niets meer naartoe, het opent niets meer, en de beheerder ziet het', async () => {
  const z = zetKlaar();
  await z.een('tom');
  koekje(z.db, 'tom@x.be');
  z.s.exec(`INSERT INTO passkeys (id, persoon_id, email, sleutel, alg) VALUES ('k', 'tom', 'tom@x.be', 'x', -7)`);
  assert.equal((await z.vraag('/api/bevestig', { link: z.link('tom@x.be'), antwoord: 'nee' }, null)).status, 200);
  assert.equal(z.persoon('tom').email, null);
  for (const tabel of ['sessies', 'passkeys']) assert.equal(z.s.prepare(`SELECT count(*) AS n FROM ${tabel} WHERE persoon_id = 'tom'`).get().n, 0, tabel);
  const fiche = await z.fiche('tom');
  assert.equal(fiche.geweigerd.email, 'tom@x.be');
  assert.match(signalen(fiche)[0], /tom@x\.be.*dit ben ik niet/);
  assert.match(overzichtHtml(fiche), /<s>tom@x\.be<\/s>.*niet van deze persoon/);
  const punt = (await z.vraag('/api/admin/aandacht')).body.punten.find((p) => p.code === 'verkeerdadres');
  assert.equal(punt.aantal ?? punt.n, 1);
  assert.match(PUNTEN.verkeerdadres.tekst(1), /^1 e-mailadres/);
  const lijst = (await z.vraag('/api/admin/personen?mist=nietvanhem')).body.personen;
  assert.deepEqual(lijst.map((p) => p.id), ['tom']);
  assert.match(kaartHtml(lijst[0]), /niet van deze persoon/);
  z.mails.length = 0;
  await z.vraag('/api/aanmeldlink', { email: 'tom@x.be' }, null);
  assert.equal(z.mails.length, 0, 'aanmelden met dat adres kan niet meer');

  // Een bestand zet het niet stil terug; een beheerder op de fiche wel.
  const { pasPersoonAan, GEWEIGERD } = await import('../src/lib/persoonwijzigen.js');
  assert.deepEqual(await pasPersoonAan(z.db, 'tom', { email: 'Tom@x.be' }, { uitBestand: true }), { fout: GEWEIGERD });
  assert.equal((await z.vraag('/api/admin/persoon', { id: 'tom', email: 'tom@x.be' })).status, 200);
  assert.deepEqual([z.rij('tom'), (await z.fiche('tom')).geweigerd], [undefined, null]);
});

test('een geweigerd adres kan ook gewoon van de fiche weg', async () => {
  const z = zetKlaar();
  await z.een('tom');
  await z.vraag('/api/bevestig', { link: z.link('tom@x.be'), antwoord: 'nee' }, null);
  assert.equal((await z.vraag('/api/admin/bevestiging/wissen', { persoon_id: 'tom' })).status, 200);
  assert.equal((await z.fiche('tom')).geweigerd, null);
  assert.equal((await z.vraag('/api/admin/bevestiging/wissen', { persoon_id: 'tom' })).status, 404);
});

test('de enige Club Admin kan zichzelf zo niet buitensluiten', async () => {
  const z = zetKlaar();
  assert.match((await z.een('baas')).body.niet[0].reden, /enige Club Admin/);
  // Toch een link, want er waren er twee toen hij vertrok.
  z.s.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('tom', 'ADMIN')`);
  await z.een('tom');
  z.s.exec(`DELETE FROM rollen WHERE persoon_id = 'baas'`);
  assert.equal((await z.vraag('/api/bevestig', { link: z.link('tom@x.be'), antwoord: 'nee' }, null)).status, 409);
  assert.equal(z.persoon('tom').email, 'tom@x.be');
});

test('een link werkt zeven dagen, en enkel voor het adres waar hij naartoe ging', async () => {
  const z = zetKlaar();
  await z.een('tom');
  const link = z.link('tom@x.be');
  z.s.exec(`UPDATE contactbewijzen SET geldig_tot = datetime('now', '-1 minute')`);
  assert.equal((await z.vraag('/api/bevestig', { link, antwoord: 'ja' }, null)).status, 404, 'te oud');
  z.s.exec(`UPDATE contactbewijzen SET geldig_tot = datetime('now', '+1 day'); UPDATE personen SET email = 'nieuw@x.be' WHERE id = 'tom'`);
  assert.equal((await z.vraag('/api/bevestig', { link, antwoord: 'nee' }, null)).status, 404, 'een ander adres');
  assert.equal(z.persoon('tom').email, 'nieuw@x.be');
  assert.equal((await z.fiche('tom')).bevestigd.email, null);
  for (const l of [undefined, '', 'x', 'x'.repeat(300), { a: 1 }]) assert.equal((await z.vraag('/api/bevestig/bekijken', { link: l }, null)).status, 404);
});

test('een groep: eerst het overzicht met wie niet en waarom, en niemand twee keer in een week', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand) VALUES ('ouder', 'email', 'olga@x.be', 'ja')`);
  const groep = (body = {}) => z.vraag('/api/admin/bevestiging', { soort: 'email', ...body });
  const plan = (await groep()).body;
  assert.deepEqual([plan.uitgevoerd, plan.ontvangers, z.mails.length], [false, ['Tom Een', 'Fay Frans'], 0], 'niet wie bevestigd is, niet de testpersoon, niet de enige beheerder');
  assert.deepEqual((await groep({ ploeg: 'T1' })).body.ontvangers, ['Tom Een']);
  assert.deepEqual((await groep({ zoek: 'frans' })).body.ontvangers, ['Fay Frans']);
  assert.equal((await groep({ zoek: 'f' })).status, 400);
  const uit = (await groep({ uitvoeren: true })).body;
  assert.deepEqual([uit.verstuurd, uit.mislukt, z.mails.length], [2, 0, 2]);
  const nog = (await groep()).body;
  assert.deepEqual([nog.ontvangers, nog.al_gevraagd], [[], 2]);
  assert.match(bevestigplanHtml(nog), /2 personen kregen/);
  assert.match(uitslagTekst(uit), /^Gevraagd aan 2 personen\.$/);
  assert.equal((await z.vraag('/api/admin/bevestiging', { soort: 'email' }, 'tom')).status, 403, 'enkel wie personen beheert');
});

test('wat niet vertrekt, telt niet als gevraagd; naar het testadres gaat er één die niets bewaart', async () => {
  const z = zetKlaar();
  z.stand.resend = 500;
  const mis = (await z.een('tom')).body;
  assert.deepEqual([mis.verstuurd, mis.mislukt, z.rij('tom')], [0, 1, undefined]);

  const t = zetKlaar({ modus: 'omleiden' });
  const uit = (await t.vraag('/api/admin/bevestiging', { soort: 'email', uitvoeren: true })).body;
  assert.equal(uit.omgeleid, true);
  assert.deepEqual(t.mails.map((m) => [m.to].flat()[0]), ['test@x.be']);
  assert.deepEqual([t.rij('tom'), t.link('test@x.be')], [undefined, 'proef']);
  const proef = { link: 'proef' };
  assert.equal((await t.vraag('/api/bevestig/bekijken', proef, null)).body.proef, true);
  assert.equal((await t.vraag('/api/bevestig', { ...proef, antwoord: 'nee' }, null)).body.proef, true);
  assert.equal(t.s.prepare('SELECT count(*) AS n FROM contactbewijzen').get().n, 0);

  const stil = zetKlaar({ modus: 'uit' });
  assert.equal((await stil.een('tom')).body.reden, 'modus uit');
  assert.deepEqual([stil.mails.length, stil.rij('tom')], [0, undefined]);
  // Een vraag die eerder wel vertrok, blijft geldig.
  stil.s.exec(`INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand, link_hash, geldig_tot) VALUES ('tom', 'email', 'tom@x.be', 'gevraagd', 'oud', datetime('now', '+1 day'))`);
  await stil.een('tom');
  assert.equal(stil.rij('tom')?.link_hash, 'oud');
});

test('een gsm-nummer: de vraag gaat als bericht, en zonder sms-dienst kan het niet', async () => {
  const uit = zetKlaar();
  assert.equal((await uit.een('tom', 'gsm')).status, 400);
  const z = zetKlaar({ sms: true });
  const plan = (await z.vraag('/api/admin/bevestiging', { soort: 'gsm' })).body;
  assert.deepEqual([plan.ontvangers, plan.cent], [['Tom Een'], 7]);
  assert.deepEqual(plan.niet, [{ naam: 'Fay Frans', reden: 'dat nummer is geen gsm' }, { naam: 'Gil Geen', reden: 'heeft geen e-mailadres, en krijgt de vraag dus niet' }]);
  assert.match(bevestigplanHtml(plan), /ongeveer 0,07 euro/);
  assert.equal((await z.een('tom', 'gsm')).body.verstuurd, 1);
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]), ['tom@x.be'], 'niet naar de ouder');
  assert.match(z.mails[0].text, /\+32 470 11 11 11[\s\S]*Bevestigen/);
  assert.deepEqual([z.rij('tom', 'gsm').waarde, z.rij('tom', 'gsm').stand], ['+32470111111', 'gevraagd']);
  assert.equal((await z.fiche('tom')).bevestigd.gsm.stand, 'gevraagd');
});

test('de eerste berichten in drie talen, tot de taal gekend is', async () => {
  const z = zetKlaar({ sms: true });
  const drie = (m) => /Français plus bas/.test(m.text) && /— Français —[\s\S]*— English —/.test(m.text) && (!m.html || (m.html.includes('lang="fr"') && m.html.includes('lang="en"')));
  const naar = (adres) => z.mails.findLast((m) => [m.to].flat()[0] === adres);
  const stuur = async (wat) => {
    z.mails.length = 0;
    z.s.exec(`UPDATE personen SET laatste_aanmeldlink = NULL; DELETE FROM contactbewijzen; DELETE FROM berichten`);
    for (const [id, adres] of [['tom', 'tom@x.be'], ['fay', 'fay@x.be']]) {
      if (wat === 'code') await z.vraag('/api/aanmeldlink', { email: adres }, null);
      if (wat === 'welkom') await z.vraag('/api/admin/welkom', { persoon_id: id, uitvoeren: true });
      if (wat === 'email') await z.een(id);
      if (wat === 'gsm') { z.s.exec(`UPDATE personen SET tel_gsm = '+32 470 33 33 33' WHERE id = 'fay'`); await z.een(id, 'gsm'); }
    }
  };
  const knop = { code: ['Aanmelden', 'Se connecter', 'Sign in'], email: ['Bevestigen', 'Confirmer', 'Confirm'] };
  for (const wat of ['code', 'welkom', 'email', 'gsm']) {
    await stuur(wat);
    const [tom, fay] = [naar('tom@x.be'), naar('fay@x.be')];
    assert.ok(tom && fay, `${wat}: beide kregen een mail`);
    assert.ok(drie(tom), `${wat}: drie talen`);
    assert.ok(!drie(fay) && !/Français plus bas/.test(fay.text), `${wat}: wie Frans koos, krijgt enkel Frans`);
    for (const k of knop[wat] ?? []) assert.ok(tom.html.includes(`>${k}</a>`), `${wat}: knop ${k}`);
  }
  await stuur('code');
  const t = naar('tom@x.be');
  assert.match(t.subject, /^\d{6} · code TeamAssist$/);
  assert.equal(t.text.match(/^\d{6}$/gm).length, 1, 'de code staat er één keer');
  // De taal kiezen mag de persoon zelf, of een beheerder.
  await z.vraag('/api/admin/persoon', { id: 'tom', taal: 'nl' });
  assert.equal((await z.fiche('tom')).taal_gekend, true);
  await stuur('code');
  assert.ok(!drie(naar('tom@x.be')));
  await z.vraag('/api/admin/persoon', { id: 'tom', taal: '' });
  assert.deepEqual([(await z.fiche('tom')).taal_gekend, z.persoon('tom').taal], [false, 'nl']);
  await z.vraag('/api/mij/voorkeuren', { taal: 'en' }, 'tom');
  assert.deepEqual([z.persoon('tom').taal_gekozen, z.persoon('tom').taal], [1, 'en']);
  // Een gewoon bericht blijft in één taal.
  z.mails.length = 0;
  await z.vraag('/api/admin/ploeg/bericht', { team_guid: 'T1', groep: 'spelers', onderwerp: 'Dag', tekst: 'Tot straks', uitvoeren: true });
  for (const m of z.mails) assert.ok(!drie(m));
});

test('wie zich met zijn adres aanmeldt, bewees het daarmee; wie al een account had, ook', async () => {
  const z = zetKlaar();
  const gevraagd = await z.vraag('/api/aanmeldlink', { email: 'tom@x.be' }, null);
  const code = z.mails[0].text.match(/^\d{6}$/m)[0];
  await z.vraag('/api/sessie/start', { code, pogingen: [gevraagd.body.poging] }, null);
  assert.equal(z.rij('tom').stand, 'ja');
  const sql = readFileSync(new URL('../migratie-0.108.0.sql', import.meta.url), 'utf8').match(/INSERT OR IGNORE[\s\S]*?;/)[0];
  z.s.exec(`INSERT INTO accounts (sub, persoon_id, email) VALUES ('f', 'fay', 'FAY@x.be'), ('o', 'ouder', 'oud@x.be')`);
  z.s.exec(sql);
  assert.deepEqual([z.rij('fay')?.stand, z.rij('ouder')], ['ja', undefined], 'enkel met het adres van nu');
});

test('je eigen adres bevestigen bij Mijn gegevens wijzigt niets, en je blijft overal aangemeld', async () => {
  const z = zetKlaar();
  koekje(z.db, 'tom@x.be', { toestel: 'ander' });
  const uit = await z.vraag('/api/mij/email/code', { email: 'tom@x.be' }, 'tom');
  assert.equal(uit.status, 200);
  const code = z.mails[0].text.match(/^\d{6}$/m)[0];
  z.mails.length = 0;
  assert.equal((await z.vraag('/api/mij/email', { code, pogingen: [uit.body.poging] }, 'tom')).status, 200);
  assert.deepEqual([z.rij('tom').stand, z.mails.length, z.s.prepare(`SELECT count(*) AS n FROM sessies WHERE persoon_id = 'tom'`).get().n], ['ja', 0, 2]);
  assert.equal((await z.vraag('/api/mij/email/code', { email: 'tom@x.be' }, 'tom')).status, 400);
});

test('wie vertrekt, neemt dit mee; en wie het vroeg, houdt niets tegen', async () => {
  const z = zetKlaar();
  await z.een('tom');
  z.s.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('ouder', 'ADMIN'); UPDATE contactbewijzen SET gevraagd_door = 'fay';
    INSERT INTO gsmcodes (gsm, doel, persoon_id, poging_hash, code_hash, geldig_tot) VALUES ('+32470111111', 'bevestigen', 'fay', 'p', 'c', datetime('now', '+5 minutes'));
    UPDATE personen SET actief = 0, inactief_sinds = '2020-01-01' WHERE id = 'fay'`);
  await verwijderInactievePersonenOp(z.db);
  assert.deepEqual([z.persoon('fay').id, z.rij('tom').gevraagd_door, z.s.prepare('SELECT count(*) AS n FROM gsmcodes').get().n], [undefined, null, 0]);
});

test('de fiche: bevestigd, gevraagd of niet, met de knop enkel waar het zin heeft', () => {
  const body = { persoon: { id: 'a', voornaam: 'A', achternaam: 'B', email: 'a@x.be', tel_gsm: '+32 470 11 11 11', actief: 1, taal: 'nl' }, ouders: [], bevestigd: { email: null, gsm: null }, geweigerd: null, sms: true, taal_gekend: false };
  const knoppen = (b) => [...overzichtHtml({ ...body, ...b }).matchAll(/data-bevestiging="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(knoppen({}), ['email', 'gsm']);
  assert.deepEqual(knoppen({ sms: false }), ['email']);
  assert.deepEqual(knoppen({ bevestigd: { email: { stand: 'ja', op: '2026-12-01 10:00:00' }, gsm: null } }), ['gsm']);
  assert.deepEqual(knoppen({ persoon: { ...body.persoon, actief: 0 } }), []);
  assert.match(overzichtHtml({ ...body, bevestigd: { email: { stand: 'gevraagd', op: '2026-12-01 10:00:00' }, gsm: null } }), /gevraagd op .*Opnieuw vragen/);
  assert.match(overzichtHtml(body), /nog niet gekozen/);
  assert.ok(!overzichtHtml({ ...body, geweigerd: { email: '<b>@x' } }).includes('<b>@x'));
  assert.ok(!bevestigplanHtml({ ontvangers: ['<b>x'], niet: [{ naam: '<i>y', reden: 'r' }], al_gevraagd: 0 }).match(/<b>x|<i>y/));
});
