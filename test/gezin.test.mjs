// Het Overzicht voor een gezin (0.59.0).
//
// Het zwaartepunt: samen beantwoorden volgt dezelfde regels als één antwoord,
// en overschrijft nooit wat er intussen al stond. Een ouder antwoordt enkel
// voor zijn eigen gezin.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { opgavenZetten, MAX_SAMEN } from '../src/routes/aanwezigheid-opgave.js';
import { agenda } from '../src/routes/agenda.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { filterHtml, personenIn, perActiviteit, kiezerHtml, soortHtml, soortenIn, vanSoort, wachtendHtml, samenTekst, wieTekst, MAX_SAMEN as MAX_SCHERM } from '../public/js/schermen/gezin.js';
import { acties, eerstvolgende, gezinsrijen, item, openstaand, toestandSamen } from '../public/js/schermen/agenda.js';
import { dagKop } from '../public/js/kaart.js';
import { rolNaam } from '../public/js/hulp.js';

const S = 'nu';
const dag = (n) => plusDagen(brusselDatum(), n);

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', '${S}', 'G14 A'), ('T2', '${S}', 'G12 A');
    INSERT INTO teams (guid, seizoen, naam, opgave_toegelaten_training) VALUES ('T3', '${S}', 'G10 A', 0);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('mama', 'Mia', 'Mama'), ('papa', 'Pol', 'Papa'), ('jan', 'Jan Willem', 'Kind'), ('eva', 'Eva', 'Kind'), ('vreemd', 'Vic', 'Vreemd');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'jan'), ('mama', 'eva'), ('papa', 'jan');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('jan', 'T1', '${S}'), ('eva', 'T1', '${S}'), ('eva', 'T3', '${S}'), ('mama', 'T2', '${S}'), ('vreemd', 'T1', '${S}');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES
      (1, 'T1', '${S}', '${dag(3)}', '18:00', '19:00', 'gepland'), (2, 'T1', '${S}', '${dag(4)}', '18:00', '19:00', 'verplaatst'), (3, 'T1', '${S}', '${dag(5)}', '18:00', '19:00', 'afgelast'),
      (4, 'T1', '${S}', '${dag(-1)}', '18:00', '19:00', 'gepland'), (5, 'T2', '${S}', '${dag(3)}', '20:00', '21:00', 'gepland'), (6, 'T3', '${S}', '${dag(3)}', '17:00', '18:00', 'gepland');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (1, 'W1', 'T1', '${S}', '${dag(6)}', '10:00', 1);
  `);
  const doe = async (route, wie, body) => {
    const r = await route({
      db, env: {}, persoon: db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(wie), rechten: await rechtenVoor(db, wie, S), seizoen: { code: S, naam: S },
      request: new Request('https://x/x', body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: await r.json() };
  };
  const samen = (wie, items, over = {}) => doe(opgavenZetten, wie, { status: 'aanwezig', items: items.map(([soort, activiteit_id, persoon_id]) => ({ soort, activiteit_id, persoon_id })), ...over });
  const stand = () => db._sqlite.prepare(`SELECT persoon_id AS p, soort AS s, activiteit_id AS i, opgave_status AS o FROM aanwezigheden WHERE opgave_status IS NOT NULL ORDER BY 1, 2, 3`).all().map((r) => `${r.p} ${r.s[0]}${r.i} ${r.o}`);
  return { db, doe, samen, stand, sql: (q) => db._sqlite.exec(q) };
}
const T = 'training';
const W = 'wedstrijd';

test('een ouder beantwoordt in één keer voor zichzelf en beide kinderen', async () => {
  const k = zetKlaar();
  const r = await k.samen('mama', [[T, 1, 'jan'], [T, 1, 'eva'], [W, 1, 'jan'], [T, 5], [T, 1, 'jan']]);
  assert.deepEqual([r.status, r.body], [200, { gezet: 4, overgeslagen: [] }]);
  assert.deepEqual(k.stand(), ['eva t1 aanwezig', 'jan t1 aanwezig', 'jan w1 aanwezig', 'mama t5 aanwezig']);
  const rij = (p) => ({ ...k.db._sqlite.prepare(`SELECT team_guid, seizoen, hoedanigheid, opgave_door, opgave_tijdstip IS NOT NULL AS t FROM aanwezigheden WHERE persoon_id = ?`).get(p) });
  assert.deepEqual(rij('eva'), { team_guid: 'T1', seizoen: S, hoedanigheid: 'OUVO', opgave_door: 'mama', t: 1 });
  assert.deepEqual(rij('mama'), { team_guid: 'T2', seizoen: S, hoedanigheid: 'SPELER', opgave_door: 'mama', t: 1 });
  const log = k.db._sqlite.prepare(`SELECT wie, details FROM logboek`).all();
  assert.equal(log.length, 1);
  assert.match(log[0].details, /aanwezig, 4 samen: jan training 1, eva training 1/);
});

test('wat al een antwoord heeft blijft staan, ook als het de andere ouder was', async () => {
  const k = zetKlaar();
  await k.samen('papa', [[T, 1, 'jan']], { status: 'afwezig', reden: 'ziek' });
  const r = await k.samen('mama', [[T, 1, 'jan'], [T, 1, 'eva']]);
  assert.equal(r.body.gezet, 1);
  assert.deepEqual(r.body.overgeslagen, [{ soort: T, activiteit_id: 1, persoon_id: 'jan', reden: 'intussen al beantwoord' }]);
  assert.deepEqual(k.stand(), ['eva t1 aanwezig', 'jan t1 afwezig']);
  assert.equal(k.db._sqlite.prepare(`SELECT opgave_reden AS r FROM aanwezigheden WHERE persoon_id = 'jan'`).get().r, 'ziek');
});

test('een rij zonder antwoord, van de coach, wordt aangevuld en niet vervangen', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, vaststelling_status) VALUES ('training', 1, 'T1', '${S}', 'jan', 'SPELER', 'te_laat');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, uitgesloten, uitgesloten_reden) VALUES ('training', 1, 'T1', '${S}', 'eva', 'SPELER', 1, 'geschorst')`);
  const r = await k.samen('mama', [[T, 1, 'jan'], [T, 1, 'eva']]);
  assert.equal(r.body.gezet, 1);
  assert.match(r.body.overgeslagen[0].reden, /uitgesloten: geschorst/);
  assert.deepEqual({ ...k.db._sqlite.prepare(`SELECT opgave_status AS o, vaststelling_status AS v, hoedanigheid AS h FROM aanwezigheden WHERE persoon_id = 'jan'`).get() }, { o: 'aanwezig', v: 'te_laat', h: 'SPELER' });
});

test('dezelfde regels als één antwoord: afgelast, voorbij, niet gevraagd of niet je ploeg', async () => {
  const k = zetKlaar();
  const r = await k.samen('mama', [[T, 2, 'jan'], [T, 3, 'jan'], [T, 4, 'jan'], [T, 6, 'eva'], [T, 5, 'jan'], [W, 77, 'jan']]);
  assert.equal(r.body.gezet, 1);
  assert.deepEqual(r.body.overgeslagen.map((o) => o.reden), ['dit gaat niet door', 'de opgavetermijn is verstreken', 'vooraf opgeven staat uit voor deze ploeg',
    'niet gevonden in een ploeg van deze persoon', 'niet gevonden in een ploeg van deze persoon']);
  assert.deepEqual(k.stand(), ['jan t2 aanwezig']);
  k.sql(`UPDATE teams SET opgave_termijn_wedstrijd_uren = 240`);
  assert.equal((await k.samen('mama', [[W, 1, 'jan'], [T, 1, 'jan']])).body.gezet, 1, 'de termijn van een wedstrijd geldt niet voor een training');
});

test('training 3 en wedstrijd 3 zijn niet dezelfde', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (3, 'W3', 'T1', '${S}', '${dag(6)}', '14:00', 1)`);
  assert.equal((await k.samen('mama', [[T, 3, 'jan']])).body.overgeslagen[0].reden, 'dit gaat niet door');
  assert.match((await k.samen('mama', [[W, 2, 'jan']])).body.overgeslagen[0].reden, /niet gevonden/, 'er is enkel een training 2');
  await k.samen('mama', [[T, 1, 'jan']]);
  assert.equal((await k.samen('mama', [[W, 1, 'jan']])).body.gezet, 1, 'een antwoord op training 1 telt niet voor wedstrijd 1');
  assert.deepEqual(k.stand(), ['jan t1 aanwezig', 'jan w1 aanwezig']);
});

test('voor een vreemd kind gaat er niets door, ook de rest niet', async () => {
  const k = zetKlaar();
  assert.equal((await k.samen('papa', [[T, 1, 'jan'], [T, 1, 'eva']])).status, 403);
  assert.equal((await k.samen('jan', [[T, 1, 'mama']])).status, 403, 'een kind antwoordt niet voor zijn ouder');
  assert.deepEqual(k.stand(), []);
});

test('een onleesbaar verzoek wordt geweigerd', async () => {
  const k = zetKlaar();
  const goed = [[T, 1, 'jan']];
  for (const [items, over] of [[goed, { status: 'misschien' }], [goed, { status: 'afwezig' }], [[], {}], [goed, { items: 'x' }], [[['feest', 1]], {}], [[[T, '1']], {}], [[[T, 1, 7]], {}],
    [goed, { items: [null] }], [Array.from({ length: MAX_SAMEN + 1 }, () => goed[0]), {}]]) {
    assert.equal((await k.samen('mama', items, over)).status, 400, JSON.stringify([items.slice(0, 2), over]));
  }
  assert.deepEqual(k.stand(), []);
  assert.equal(MAX_SAMEN, MAX_SCHERM, 'het scherm en de route kennen dezelfde grens');
});

test('de agenda geeft de voornaam mee, voluit als twee van het gezin dezelfde hebben', async () => {
  const k = zetKlaar();
  const kort = async () => [...new Set((await k.doe(agenda, 'mama')).body.agenda.map((i) => i.voor.kort))].sort();
  assert.deepEqual(await kort(), ['Eva', 'Jan Willem', 'Mia']);
  k.sql(`UPDATE personen SET voornaam = 'Mia', achternaam = 'Dochter' WHERE id = 'eva'`);
  assert.deepEqual(await kort(), ['Jan Willem', 'Mia Dochter', 'Mia Mama']);
});

// --- schermen ------------------------------------------------------------------

const ik = { id: 'm', ik: true, naam: 'Mia Mama', kort: 'Mia' };
const jan = { id: 'j', ik: false, naam: 'Jan Kind', kort: 'Jan' };
const eva = { id: 'e', ik: false, naam: 'Eva Kind', kort: '<Eva>' };
const it = (n, voor, over = {}) => ({ sleutel: `s${n}`, soort: 'training', id: n, datum: '2026-03-10', uur: '18:00', ploeg: 'U14', status: 'gepland', voor, antwoord_kan: true, opgave_status: null, ...over });

test('de keuze van wie: jezelf eerst, en niets te kiezen bij één naam', () => {
  const p = personenIn([it(1, jan), it(2, eva), it(3, jan)], [{ ...ik, aantal: 2 }]);
  assert.deepEqual(p.map(wieTekst), ['jij', '<Eva>', 'Jan']);
  const h = kiezerHtml(p, 'j');
  assert.match(h, /data-wie="j" aria-pressed="true">Jan</);
  assert.equal(h.match(/aria-pressed="true"/g).length, 1);
  assert.match(h, /&lt;Eva&gt;/);
  assert.match(h, />Jij</);
  assert.match(kiezerHtml(p, null), /data-wie="" aria-pressed="true">Iedereen</);
  assert.equal(kiezerHtml([jan], null), '');
});

test('openstaand: enkel waar nog een antwoord kan, van wie gekozen is, deze en volgende maand', () => {
  const l = [it(1, jan), it(2, eva), it(3, jan, { opgave_status: 'afwezig' }), it(4, jan, { antwoord_kan: false }), it(5, jan, { status: 'afgelast' }), it(6, jan, { uitgesloten: true }),
    it(7, jan, { geselecteerd: false }), it(8, jan, { datum: '2026-05-01' }), it(9, jan, { soort: 'fluiten', antwoord_kan: undefined }), it(10, jan, { status: 'verplaatst', geselecteerd: true })];
  assert.deepEqual(openstaand(l, null, '2026-05').map((x) => x.id), [1, 2, 10]);
  assert.deepEqual(openstaand(l, 'j', '2026-05').map((x) => x.id), [1, 10]);
});

test('de keuze van de soort: enkel wat er staat, en bond en taak horen bij fluiten', () => {
  const l = [it(1, jan, { soort: 'taak' }), it(2, jan, { soort: 'wedstrijd' }), it(3, eva), it(4, jan, { soort: 'fluiten', bond: true }), it(5, eva, { soort: 'fluiten' })];
  assert.deepEqual(soortenIn(l), ['training', 'wedstrijd', 'fluiten']);
  const ids = (soort) => l.filter(vanSoort(soort)).map((x) => x.id);
  assert.deepEqual([ids(null), ids('training'), ids('wedstrijd'), ids('activiteit'), ids('fluiten')], [[1, 2, 3, 4, 5], [3], [2], [], [1, 4, 5]]);
  const h = soortHtml(soortenIn(l), 'wedstrijd');
  assert.deepEqual([...h.matchAll(/data-soortkeuze="(\w*)" aria-pressed="(\w+)"/g)].map((m) => `${m[1]} ${m[2]}`), [' false', 'training false', 'wedstrijd true', 'fluiten false']);
  assert.match(soortHtml(['training', 'wedstrijd'], null), /data-soortkeuze="" aria-pressed="true">Alles</);
  assert.equal(soortHtml(['training'], null), '', 'met één soort valt er niets te kiezen');
});

test('samen beantwoorden volgt de gekozen soort: enkel wat je ziet', () => {
  const l = [it(1, jan), it(2, jan, { soort: 'wedstrijd' }), it(3, eva, { soort: 'wedstrijd' })];
  assert.deepEqual(openstaand(l.filter(vanSoort('wedstrijd')), 'j', '2026-05').map((x) => x.id), [2]);
  const bron = readFileSync(new URL('../public/js/schermen/agenda.js', import.meta.url), 'utf8');
  assert.equal(bron.match(/[^n] openstaand\(staat\.gegevens/g).length, 1, 'enkel in teAntwoorden: anders antwoordt iemand op iets wat verborgen is');
  assert.match(bron, /openstaand\(staat\.gegevens\.agenda\.filter\(vanSoort\(staat\.soort\)\), staat\.wie\)/);
});

test('samen beantwoorden: de rijen, het aantal, en geen knop zonder iets aangevinkt', () => {
  const l = [it(1, jan), it(2, eva, { soort: 'wedstrijd', tegenstander: '<X>' })];
  const maak = (gekozen, over = {}) => wachtendHtml(l, { vraagt: true, samen: { gekozen: new Set(gekozen), afwezig: false }, metNaam: true, ...over });
  assert.match(wachtendHtml(l, { vraagt: true, samen: null }), /<b>2<\/b>[\s\S]*samen beantwoorden/);
  assert.doesNotMatch(wachtendHtml(l, { vraagt: true, samen: null }), /checkbox/);
  const h = maak(['s1']);
  assert.match(h, /data-samen-item="s1" checked>/);
  assert.match(h, /data-samen-item="s2">/);
  assert.match(h, /1 van 2 aangevinkt[\s\S]*data-samen-ja>/);
  assert.match(h, /U14 – &lt;X&gt;/);
  assert.match(h, /voor-label">&lt;Eva&gt;/);
  assert.match(h, /Alles aanvinken/);
  assert.match(maak(['s1', 's2']), /Niets aanvinken/);
  assert.match(maak([]), /data-samen-ja disabled>[\s\S]*data-samen-nee[^>]* disabled>/);
  assert.doesNotMatch(h, /data-samen-bevestig/);
  assert.match(maak(['s1'], { samen: { gekozen: new Set(['s1']), afwezig: true } }), /data-reden[\s\S]*value="gekwetst"[\s\S]*data-samen-bevestig>/);
  assert.doesNotMatch(maak(['s1'], { metNaam: false }), /voor-label/);
  const een = wachtendHtml([l[0]], { vraagt: true, samen: null });
  assert.match(een, /zonder antwoord/);
  assert.doesNotMatch(een, /data-samen/, 'één antwoord geef je op de kaart zelf');
  assert.match(wachtendHtml([], { vraagt: true }), /is beantwoord/);
  assert.equal(wachtendHtml([], { vraagt: false }), '', 'wie enkel fluit, heeft niets beantwoord');
});

test('de melding zegt wat er niet lukte, elke reden één keer', () => {
  assert.equal(samenTekst({ gezet: 1, overgeslagen: [] }), '1 antwoord bewaard.');
  assert.equal(samenTekst({ gezet: 4, overgeslagen: [{ reden: 'a' }, { reden: 'a' }, { reden: 'b' }] }), '4 antwoorden bewaard. 3 niet: a; b.');
});

test('rollen als tekst, en Mijn gegevens uit het Overzicht', () => {
  assert.deepEqual([rolNaam('PLOEGV'), rolNaam('IETS')], ['Ploegverantwoordelijke', 'IETS']);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const mij = html.slice(html.indexOf('id="tab-mij"'), html.indexOf('id="tab-ploegen"'));
  for (const id of ['emailadres', 'rollenlijst', 'rechtenblok']) assert.ok(!mij.includes(`id="${id}"`) && html.includes(`id="${id}"`), id);
  const app = readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /const leeg = ploegen\.length === 0 && heeftAgenda === false;/);
  assert.match(app, /el\('nietgekoppeld'\)\.hidden = !leeg \|\| rollen\.length > 0;/);
  // Wie enkel iets beheert, kreeg een leeg tabblad (0.60.0).
  assert.match(app, /el\('geeneigenagenda'\)\.hidden = !leeg \|\| rollen\.length === 0;/);
});

// --- 0.93.0 -----------------------------------------------------------------------

test('de filter zit achter één knop die zegt wat er gekozen is', () => {
  const personen = [{ id: 'm', ik: true }, { id: 'j', naam: 'Jan', ik: false }];
  const soorten = ['training', 'wedstrijd'];
  const dicht = filterHtml({ personen, wie: null, soorten, soort: null, open: false });
  assert.match(dicht.knop, /<span>Iedereen<\/span> · <span>Alles<\/span>/);
  assert.match(dicht.knop, /aria-expanded="false"/);
  assert.equal(dicht.vak, '');
  const open = filterHtml({ personen, wie: 'j', soorten, soort: 'wedstrijd', open: true });
  assert.match(open.knop, /gekozen[\s\S]*<span>Jan<\/span> · <span>Wedstrijden<\/span>/);
  assert.match(open.vak, /data-wie="j" aria-pressed="true"[\s\S]*data-soortkeuze="wedstrijd" aria-pressed="true"/);
  assert.deepEqual(filterHtml({ personen: [personen[0]], wie: null, soorten: ['training'], soort: null, open: true }), { knop: '', vak: '' }, 'niets te kiezen, dan geen knop');
});

test('Eerstvolgende is wat doorgaat, nog moet komen en waar je bij bent', () => {
  const it = (sleutel, datum, uur, over = {}) => ({ sleutel, datum, uur, soort: 'training', status: 'gepland', ...over });
  const lijst = [it('voorbij', '2026-01-10', '09:00'), it('afgelast', '2026-01-10', '18:00', { status: 'afgelast' }), it('weg', '2026-01-11', '18:00', { opgave_status: 'afwezig' }), it('ja', '2026-01-12', '18:00')];
  assert.equal(eerstvolgende(lijst, '2026-01-10 12:00').sleutel, 'ja');
  assert.equal(eerstvolgende(lijst.slice(0, 3), '2026-01-10 12:00'), undefined);
});

test('boven een groep staat Vandaag of Morgen, en verder enkel de dag', () => {
  assert.match(dagKop('2026-02-28', '2026-02-28'), /Vandaag<\/span> <span>za 28 februari/);
  assert.match(dagKop('2026-03-01', '2026-02-28'), /Morgen<\/span> <span>zo 1 maart/);
  assert.equal(dagKop('2026-03-02', '2026-02-28'), '<span>ma 2 maart</span>');
});

// --- Eén kaart per activiteit (S70, 0.97.0) ------------------------------------------

const LENA = { id: 'lena', naam: 'Lena P', kort: 'Lena', ik: false };
const MAX = { id: 'max', naam: 'Max P', kort: 'Max', ik: false };
const training = (voor, extra = {}) => ({ soort: 'training', id: 7, sleutel: `training-7-${voor.id}`, voor, datum: '2099-05-04', uur: '18:00', ploeg: 'U12 A', antwoord_kan: true, opgave_status: null, ...extra });

test('dezelfde activiteit voor twee kinderen is één kaart, fluiten en een taak niet', () => {
  const fluit = (voor) => ({ soort: 'fluiten', id: 9, sleutel: `fluiten-9-${voor.id}`, voor });
  const uit = perActiviteit([training(LENA), { ...training(LENA), soort: 'wedstrijd', sleutel: 'wedstrijd-7-lena' }, training(MAX), fluit(LENA), fluit(MAX)]);
  assert.deepEqual(uit.map((it) => [it.sleutel, it.leden?.map((l) => l.voor.id) ?? null]), [
    ['training-7-lena', ['lena', 'max']], ['wedstrijd-7-lena', null], ['fluiten-9-lena', null], ['fluiten-9-max', null],
  ]);
});

test('de kaart van het gezin: een regel per persoon, en wie antwoordde zonder grote knoppen', () => {
  const [samen] = perActiviteit([training(LENA, { opgave_status: 'afwezig', opgave_reden: 'ziek' }), training(MAX, { tegelijk: [{ wie: 'Lena', wat: 'Match', waar: null }] })]);
  const html = item(samen, true);
  assert.equal(html.match(/<article/g).length, 1);
  assert.match(html, /data-toestand="open"/, 'Max moet nog antwoorden');
  const rijen = html.split('class="gezinsrij"').slice(1);
  assert.match(rijen[0], />Lena<[\s\S]*>Komt niet<[\s\S]*ziek[\s\S]*data-wijzig="training-7-lena"/);
  assert.doesNotMatch(rijen[0], /data-opgave/);
  assert.match(rijen[1], />Max<[\s\S]*data-opgave="training-7-max"/);
  assert.match(html, /class="tegelijk"><b translate="no">Max<\/b>/, 'bij wie het samenvalt');
});

test('de rand van een kaart voor meer dan één', () => {
  const komt = training(LENA, { opgave_status: 'aanwezig' });
  const niet = training(MAX, { opgave_status: 'afwezig' });
  assert.deepEqual([[komt, niet], [niet, niet], [niet, training(LENA)], [training(LENA, { status: 'afgelast' }), training(MAX, { status: 'afgelast' })]].map(toestandSamen), ['ja', 'nee', 'open', 'weg']);
  assert.equal(toestandSamen([komt, training(LENA)]), 'open', 'zolang er iemand niet antwoordde, blijft de kaart geel');
});

test('bij een inschrijving geen termijn: daar staat zelf tot wanneer het kan', () => {
  const kamp = (v) => training(v, { inschrijving: { open: true, aantal: 1, max: 20 }, antwoord_kan: true, antwoord_tot: '2000-01-01 20:00' });
  assert.doesNotMatch(gezinsrijen([kamp(LENA), kamp(MAX)]), /Antwoorden kan tot/);
});

test('de termijn staat er één keer onder, ook als er niemand meer kan antwoorden', () => {
  const dicht = { antwoord_kan: false, antwoord_tot: '2099-05-03 20:00' };
  const html = gezinsrijen([training(LENA, { ...dicht, opgave_status: 'aanwezig' }), training(MAX, dicht)]);
  assert.equal(html.match(/kan niet meer/g).length, 1);
  assert.match(html, />Komt<[\s\S]*>geen antwoord</);
  assert.doesNotMatch(html, /data-opgave|data-wijzig/);
  assert.equal(gezinsrijen([training(LENA, { status: 'afgelast' }), training(MAX, { status: 'afgelast' })]), '');
});

test('alleen: de knoppen blijven staan zoals ze waren', () => {
  assert.match(acties(training(LENA, { opgave_status: 'aanwezig' })), /data-opgave="training-7-lena" aria-pressed="true"/);
  assert.doesNotMatch(acties(training(LENA, { opgave_status: 'aanwezig' }), { kort: true }), /data-opgave/);
});
