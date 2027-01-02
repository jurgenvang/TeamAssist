// Frans en Engels (C11, 0.88.0). Twee dingen mogen nooit gebeuren: een lid ziet een
// nieuwe tekst enkel in het Nederlands, of een naam of een woord van de coach wordt vertaald.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { LEDEN, ledenTeksten } from '../tools/teksten.mjs';
import { REGELS } from '../public/js/talen.js';
import { vertaal, vertaalBericht } from '../public/js/vertaal.js';
import { verwittig, verwittigBundel, verwittigVelen } from '../src/lib/verwittigen.js';
import { mailHtml } from '../src/lib/mailhtml.js';
import { tekstWijziging } from '../src/routes/admin/trainingwijzigen.js';
import { voorkeurenBewaren } from '../src/routes/voorkeuren.js';

const lees = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const regels = REGELS.trim().split('\n').map((r) => r.split('|'));

test('elke tekst voor leden is vertaald, of staat bij wat Nederlands blijft', () => {
  const niet = new Set(lees('tools/talen-niet.txt').split('\n'));
  const mist = [...ledenTeksten()].filter(([t]) => vertaal(t, 'fr') === t && vertaal(t, 'en') === t && !niet.has(t)).map(([t, f]) => `${f}: ${t}`);
  assert.deepEqual(mist, [], 'zet ze in public/js/talen.js');
  assert.ok(ledenTeksten().size > 1500, 'het zoeken zelf werkt');
});

// Het aanmeldscherm stond van 0.95.1 tot 0.98.0 niet in die lijst, en niemand merkte het.
test('elk scherm staat bij dat van de leden, of met naam bij het beheer', () => {
  const BEHEER = ['aandacht', 'aanmelden-als', 'aanmeldingen', 'appmeldingen', 'backup', 'bereik', 'blijven-beheer', 'cijfers', 'clubinfo', 'cluboverzicht', 'clubvragen', 'diagnose', 'eigen-wedstrijden', 'indeling', 'instellingen', 'ledenbestand', 'lidgeld-beheer',
    'ledentoewijzen', 'logboek', 'mails', 'mededeling-beheer', 'meekijken', 'modules', 'nachtbackup', 'officials-beheer', 'oudervragen', 'personen', 'persoon', 'privacy', 'reistijden', 'rollen', 'samenvoegen', 'seizoen', 'sms', 'testgegevens', 'testrol',
    'thuisdag', 'trainingsplan', 'trainingsstart', 'vergoeding-coaches', 'vergoedingen-club', 'website', 'welkom', 'zaalbeheer', 'zaaltoekennen', 'zaalweek'];
  const alle = readdirSync(new URL('../public/js/schermen', import.meta.url)).map((f) => f.replace('.js', ''));
  assert.deepEqual(alle.filter((f) => !BEHEER.includes(f)).sort(), LEDEN.scherm.filter((f) => f.includes('schermen/')).map((f) => f.replace(/.*\/|\.js/g, '')).sort());
});

test('de woordenlijst: drie kolommen, elke tekst één keer, en even veel gaten', () => {
  assert.equal(new Set(regels.map((r) => r[0])).size, regels.length);
  const gaten = (t) => (t.match(/\{\d?\}/g) ?? []).length;
  for (const r of regels) {
    assert.equal(r.length, 3, r[0]);
    for (const naar of r.slice(1)) {
      assert.ok(naar.trim(), r[0]);
      const nummers = [...naar.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1]));
      if (nummers.length) assert.ok(Math.max(...nummers) <= gaten(r[0]), r[0]);
      else assert.equal(gaten(naar), gaten(r[0]), r[0]);
    }
  }
});

test('namen, ploegen en zalen blijven zoals ze zijn', () => {
  for (const t of ['Arne van Testeren', 'Op de Beeck', 'Max Voor', 'Jan van den Bergh en Piet De Smet', 'An De Wedstrijd', 'Mei Van Dag', 'U12 A – Voor', 'Sporthal Ter Bank', 'Gastploeg', 'wat de coach zelf typt over de bus']) {
    for (const taal of ['fr', 'en']) assert.equal(vertaal(t, taal), t);
  }
  assert.equal(vertaal('Selectie', 'nl'), 'Selectie');
});

test('datums, ingevulde stukken en witruimte', () => {
  assert.equal(vertaal('vr 1 januari 19:30', 'fr'), 'ven 1 janvier 19:30');
  assert.equal(vertaal('1 januari 2027 om 19:30', 'en'), '1 January 2027 at 19:30');
  assert.equal(vertaal('19:30 tot 21:00', 'fr'), '19:30 à 21:00');
  assert.equal(vertaal('tot 22:00', 'fr'), "jusqu'à 22:00");
  assert.equal(vertaal(' Kom je, Max? ', 'en'), ' Are you coming, Max? ');
  assert.equal(vertaal('Vervoer: 3 plaatsen vrij', 'en'), 'Rides: 3 seats free');
  assert.equal(vertaal('- Training U14 A: woensdag 30 december om 18:30 — antwoord morgen voor 17:30', 'fr'), '- Entraînement U14 A : mercredi 30 décembre à 18:30 — répondre demain avant 17:30');
  assert.equal(vertaal('Je doet Tijdopnemer niet meer bij de wedstrijd van zaterdag 12 september om 10:30 tegen Gastploeg.', 'fr'),
    'Tu ne fais plus Chronométreur au match du samedi 12 septembre à 10:30 contre Gastploeg.');
  assert.equal(vertaal('Je doet Tijdopnemer niet meer bij de wedstrijd van 2026-09-12 om 10:30 tegen Gastploeg.', 'fr'),
    'Tu ne fais plus Chronométreur au match de 2026-09-12 à 10:30 contre Gastploeg.');
});

test('een bericht over een training, met de reden van de coach onaangeroerd', () => {
  const t = { ploeg_naam: 'U12 A', datum: '2027-01-07', begin: '18:30', einde: '20:00', zaal: 'De hal' };
  const na = { ...t, datum: '2027-01-08' };
  // 'Selectie' staat in de woordenlijst, maar hier schreef een coach het.
  const b = tekstWijziging({ actie: 'verplaatsen', voor: t, na, reden: 'Selectie', antwoord: true });
  const fr = vertaalBericht(b.inhoud, 'fr', 'Selectie');
  assert.match(fr, /^L'entraînement de U12 A est déplacé\.\n\nNouveau : vendredi 8 janvier de 18:30 à 20:00, De hal\nAvant : jeudi 7 janvier/);
  assert.match(fr, /Raison : Selectie\n/);
  assert.match(vertaalBericht(b.inhoud, 'fr'), /Raison : Sélection/, 'zonder die bescherming wel');
});

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO personen (id, voornaam, achternaam, email, taal, geboortedatum) VALUES
      ('kind', 'Kim', 'Kind', 'kim@x.be', 'en', date('now', '-10 years')), ('pa', 'Papa', 'Kind', 'pa@x.be', 'fr', NULL), ('ma', 'Mama', 'Kind', 'ma@x.be', 'nl', NULL);
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('pa', 'kind'), ('ma', 'kind');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  return db;
}
async function metMails(doe) {
  const mails = [];
  const echt = globalThis.fetch;
  globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response(JSON.stringify({ id: 'm', data: [] }), { status: 200 }); };
  try { await doe(); } finally { globalThis.fetch = echt; }
  return new Map(mails.map((m) => [[m.to].flat()[0], m]));
}
const BERICHT = { onderwerp: 'Je kan je nu aanmelden', inhoud: 'Je bent erbij.\n\nSelectie', vrij: 'Selectie' };

test('elke ontvanger krijgt zijn eigen taal, ook twee ouders van één kind; de app bewaart Nederlands', async () => {
  for (const manier of ['een', 'bundel']) {
    const db = zetKlaar();
    const ctx = { db, env: { RESEND_API_KEY: 'x' } };
    const mails = await metMails(() => (manier === 'een' ? verwittig(ctx, { persoon_id: 'kind', soort: 'nieuws', ...BERICHT }) : verwittigBundel(ctx, [{ persoon_id: 'kind', ...BERICHT }])));
    assert.deepEqual([...mails.keys()].sort(), ['kim@x.be', 'ma@x.be', 'pa@x.be'], manier);
    assert.equal(mails.get('kim@x.be').subject, 'You can now sign in', manier);
    assert.match(mails.get('kim@x.be').text, /^You are in\.\n\nSelectie/);
    assert.match(mails.get('pa@x.be').subject, /^Pour Kim ?: Tu peux maintenant te connecter$/);
    assert.match(mails.get('pa@x.be').text, /^Ce message est pour Kim Kind\.\n\nTu en fais partie\.\n\nSelectie/);
    assert.match(mails.get('ma@x.be').text, /^Dit bericht is voor Kim Kind\.\n\nJe bent erbij\./);
    assert.equal(db._sqlite.prepare(`SELECT onderwerp FROM berichten`).get().onderwerp, 'Je kan je nu aanmelden');
  }
});

test('nieuws aan velen: de kop vertaald, de tekst van de club niet', async () => {
  const db = zetKlaar();
  const mails = await metMails(() => verwittigVelen({ db, env: { RESEND_API_KEY: 'x' } }, [{ id: 'pa', email: 'pa@x.be' }, { id: 'ma', email: 'ma@x.be' }], { onderwerp: 'Bericht van de club', inhoud: 'Selectie', vrij: 'Selectie' }));
  assert.deepEqual([mails.get('pa@x.be').subject, mails.get('pa@x.be').text, mails.get('ma@x.be').subject], ['Message du club', 'Selectie', 'Bericht van de club']);
});

test('de knoppen in een mail werken ook in een andere taal', () => {
  const html = mailHtml('Kom je, Max?\n\nAanwezig: https://a.be/antwoord#j.x\nAfwezig: https://a.be/antwoord#n.x', 'fr');
  assert.match(html, /lang="fr"/);
  assert.match(html, /<a href="https:\/\/a\.be\/antwoord#j\.x"[^>]*>Présent<\/a>/);
  assert.match(html, />Absent<\/a>/);
});

test('je kiest je taal zelf; een onbekende taal kan niet', async () => {
  const db = zetKlaar();
  const zet = (taal) => voorkeurenBewaren({ db, persoon: db._sqlite.prepare(`SELECT * FROM personen WHERE id = 'ma'`).get(), request: new Request('https://a.be', { method: 'POST', body: JSON.stringify({ taal }) }) });
  assert.equal((await zet('fr')).status, 200);
  assert.equal(db._sqlite.prepare(`SELECT taal FROM personen WHERE id = 'ma'`).get().taal, 'fr');
  assert.equal((await zet('de')).status, 400);
});

test('de woordenlijst laadt niet voor wie Nederlands leest, en het beheer blijft Nederlands', () => {
  const html = lees('public/index.html');
  assert.doesNotMatch(html, /modulepreload" href="\/js\/(talen|vertaal)\.js/);
  for (const id of ['tab-personen', 'tab-configuratie', 'tab-logboek', 'persoon']) assert.match(html, new RegExp(`<section id="${id}" translate="no"`));
  for (const id of ['topbalknaam', 'clubnaam']) assert.match(html, new RegExp(`id="${id}"[^>]*translate="no"`));
});

test('een datum in een bericht staat voluit, nooit als 2026-09-12', () => {
  const bronnen = ['src/officials/teksten.js', 'src/officials/routes.js', 'src/officials/forfait.js', 'src/officials/aanvullen.js', 'src/routes/admin/wedstrijdtaken.js'];
  for (const b of bronnen) {
    const kaal = lees(b).split('\n').filter((r) => /`[^`]*\$\{\w+\.datum\}/.test(r) && !/T00:00|localeCompare|log/.test(r));
    assert.deepEqual(kaal, [], b);
  }
});
