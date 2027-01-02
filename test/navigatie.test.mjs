// De navigatie.
//
// Welke tabbladen er staan, volgt uit de rechten die de backend teruggeeft. Zo
// blijft er één plaats waar bepaald wordt wat iemand mag — en toont het scherm
// nooit een tabblad waar de backend toch nee op zegt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bouwRechten, beperkTot } from '../src/lib/rechten.js';

// De module leest uit het DOM bij het bouwen, dus hier wordt enkel de zuivere
// keuzefunctie getest. Die uit het bestand halen houdt de test los van een
// browser.
const bron = readFileSync(new URL('../public/js/navigatie.js', import.meta.url), 'utf8');
const { GROEPEN, TABBLADEN, zichtbareTabbladen, tabbalkTabbladen, groepenVan } = await import(
  `data:text/javascript,${encodeURIComponent(
    bron.replace(/^import .*$/gm, '').replace(/export function bouwNavigatie[\s\S]*$/, '')
  )}`
);

// { fluiten: ['aanduidingen', …], … }, zoals het op het scherm staat.
const indeling = (rechten, extra) => Object.fromEntries(groepenVan(tabbalkTabbladen(rechten, extra)).map((g) => [g.id, g.tabs.map((t) => t.id)]));
// Wie alle ploegen mag openen, vindt ze bij Beheer, na Personen (S106). Zo staan ze per thema (S111).
const THEMAS = {
  Opvolging: ['aandacht', 'berichtenbeheer', 'logboek'],
  'Leden en ploegen': ['personen', 'ploegen', 'indeling'],
  'Medewerkers met extra rechten': ['rollen'],
  'Kalender en zalen': ['wedstrijdbeheer', 'planning', 'zaalbeheer'],
  Financieel: ['lidgeld', 'vergoedingen', 'cijfers'],
  Instellingen: ['configuratie', 'techniek'],
};
const BEHEER = Object.values(THEMAS).flat().slice(1);

const J16 = 'BVBL1125J16  2';

test('een beheerder ziet alle tabbladen, behalve dat van een official', () => {
  // Beheerder zijn maakt nog geen official: wie fluit, heeft de rol YO of YO+.
  const rechten = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] }).overzicht();
  assert.deepEqual(
    zichtbareTabbladen(rechten).map((t) => t.id).sort(),
    TABBLADEN.map((t) => t.id).filter((id) => id !== 'aanduidingen').sort()
  );
});

test('Overzicht staat altijd vooraan, ook voor een official (T22); een ouder van een official ziet Aanduidingen ook', () => {
  const yo = bouwRechten({ rollen: [{ rol: 'YO', team_guid: null }] }).overzicht();
  assert.deepEqual(tabbalkTabbladen(yo).map((t) => t.id), ['mij', 'mijnclub', 'aanduidingen']);
  const ouder = bouwRechten().overzicht();
  assert.deepEqual(tabbalkTabbladen(ouder).map((t) => t.id), ['mij', 'mijnclub']);
  assert.deepEqual(tabbalkTabbladen(ouder, { ouderVanOfficial: true }).map((t) => t.id), ['mij', 'mijnclub', 'aanduidingen']);
  // Iemand met alles: Overzicht eerst, de rest in de beslisde volgorde.
  const alles = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }, { rol: 'YOPLUS', team_guid: null }] }).overzicht();
  assert.deepEqual(tabbalkTabbladen(alles, { verborgen: [] }).map((t) => t.id), ['mij', 'mijnclub', 'aanduidingen', 'cluboverzicht', 'regio', 'yobeheer', 'aandacht', ...BEHEER]);
  assert.ok(!('beheer' in indeling(ouder, { ouderVanOfficial: true })), 'geen beheer voor een ouder');
});

test('een coach ziet geen beheer en geen personen', () => {
  const rechten = bouwRechten({ rollen: [{ rol: 'COACH', team_guid: J16 }] }).overzicht();
  assert.deepEqual(zichtbareTabbladen(rechten).map((t) => t.id), ['mij', 'mijnclub', 'ploegen']);
});

test('een speler ziet het overzicht en Mijn club, niet het scherm van de begeleiding', () => {
  // Tot 0.46.0 kreeg een speler of ouder het tabblad Ploegen (team.bekijken),
  // maar geen enkele route erachter gaf hem iets: het bleef leeg.
  const rechten = bouwRechten({ ploegenAlsSpeler: [J16] }).overzicht();
  assert.deepEqual(zichtbareTabbladen(rechten).map((t) => t.id), ['mij', 'mijnclub']);
  const ouder = bouwRechten({ ploegenViaKind: [J16] }).overzicht();
  assert.deepEqual(zichtbareTabbladen(ouder).map((t) => t.id), ['mij', 'mijnclub']);
  const pv = bouwRechten({ rollen: [{ rol: 'PLOEGV', team_guid: J16 }] }).overzicht();
  assert.deepEqual(zichtbareTabbladen(pv).map((t) => t.id), ['mij', 'mijnclub', 'ploegen']);
});

test('wie geen enkele rol heeft, houdt enkel het overzicht', () => {
  assert.deepEqual(zichtbareTabbladen(bouwRechten().overzicht()).map((t) => t.id), ['mij', 'mijnclub']);
});

test('een beheerder die als coach kijkt, verliest de beheertabbladen', () => {
  // De navigatie volgt de versmalde rechten, dus het scherm klopt met wat de
  // backend zou toelaten.
  const echt = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });
  const rechten = beperkTot(echt, 'COACH', J16).overzicht();
  assert.deepEqual(zichtbareTabbladen(rechten).map((t) => t.id), ['mij', 'mijnclub', 'ploegen']);
});

test('het overzicht heeft geen recht nodig', () => {
  assert.equal(TABBLADEN.find((t) => t.id === 'mij').recht, null);
});

// --- 0.60.0: hoogstens vijf hoofdtabbladen -------------------------------------------

test('hoogstens vijf hoofdtabbladen, en elk scherm hoort bij een ervan', () => {
  assert.deepEqual(GROEPEN.map((g) => g.naam), ['Overzicht', 'Club', 'YO', 'Ploegen', 'Beheer']);
  for (const t of TABBLADEN) assert.ok(GROEPEN.some((g) => g.id === t.groep), t.id);
  for (const g of GROEPEN) assert.match(g.pad, /^M[\d .\-a-zA-Z]+$/, `${g.id} heeft een tekening`);
  const alles = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }, { rol: 'YOPLUS', team_guid: null }] }).overzicht();
  assert.deepEqual(indeling(alles, { verborgen: [] }), {
    overzicht: ['mij'], club: ['mijnclub'], fluiten: ['aanduidingen', 'cluboverzicht', 'regio', 'yobeheer'],
    beheer: ['aandacht', ...BEHEER],
  });
});

test('Ploegen staat bij Beheer voor wie alle ploegen mag openen, en blijft een eigen tabblad voor een coach (S106)', async () => {
  const van = (...rollen) => bouwRechten({ rollen: rollen.map(([rol, team_guid = null]) => ({ rol, team_guid })) }).overzicht();
  const plek = (r) => Object.fromEntries(tabbalkTabbladen(r).filter((t) => ['ploegen', 'indeling'].includes(t.id)).map((t) => [t.id, [t.groep, t.deel]]));
  const beheer = { ploegen: ['beheer', 'Leden en ploegen'], indeling: ['beheer', 'Leden en ploegen'] };
  assert.deepEqual(plek(van(['ADMIN'])), beheer);
  assert.deepEqual(plek(van(['ADMIN'], ['COACH', J16])), beheer, 'ook als die zelf coach is');
  assert.deepEqual(plek(van(['COORD', J16])), { ploegen: ['ploegen', undefined], indeling: ['ploegen', undefined] });
  assert.deepEqual(plek(van(['COACH', J16], ['FINADM'])), { ploegen: ['ploegen', undefined] }, 'enkel de financien maakt nog geen ploegbeheer');
  assert.deepEqual(tabbalkTabbladen(van(['ADMIN']), { verborgen: ['ploegen'] }).filter((t) => t.id === 'ploegen'), [], 'verbergen blijft werken');
  // De delen van de keuzelijst blijven elk bij elkaar.
  const delen = tabbalkTabbladen(van(['ADMIN'])).filter((t) => t.groep === 'beheer').map((t) => t.deel).filter((d, i, a) => d !== a[i - 1]);
  assert.deepEqual(delen, Object.keys(THEMAS));
  // En openen licht Beheer op, niet een tabblad dat er niet staat.
  const s = await maakScherm();
  s.kies('ploegen');
  assert.deepEqual([s.open(), s.gekozen()], [['ploegen'], ['beheer']]);
});

test('een hoofdtabblad zonder schermen staat er niet', () => {
  const coach = bouwRechten({ rollen: [{ rol: 'COACH', team_guid: J16 }] }).overzicht();
  assert.deepEqual(indeling(coach), { overzicht: ['mij'], club: ['mijnclub'], ploegen: ['ploegen'] });
  assert.deepEqual(indeling(coach, { verborgen: ['mijnclub'] }), { overzicht: ['mij'], ploegen: ['ploegen'] });
});

test('wie de officials beheert, krijgt YO en zijn deel van Beheer', () => {
  const yoadm = bouwRechten({ rollen: [{ rol: 'YOADM', team_guid: null }] }).overzicht();
  // Alles van de officials staat bij YO (S111); bij Beheer blijft wat ook van anderen is.
  assert.deepEqual(indeling(yoadm), { overzicht: ['mij'], club: ['mijnclub'], fluiten: ['cluboverzicht', 'regio', 'yobeheer'], beheer: ['aandacht', 'wedstrijdbeheer', 'vergoedingen'] });
  // De penningmeester sluit de maand af, maar beheert de officials niet.
  const finadm = bouwRechten({ rollen: [{ rol: 'FINADM', team_guid: null }] }).overzicht();
  assert.deepEqual(indeling(finadm), { overzicht: ['mij'], club: ['mijnclub'], beheer: ['lidgeld', 'vergoedingen', 'cijfers'] });
  const yo = bouwRechten({ rollen: [{ rol: 'YO', team_guid: null }] }).overzicht();
  assert.deepEqual(indeling(yo), { overzicht: ['mij'], club: ['mijnclub'], fluiten: ['aanduidingen'] });
});

test('een beheerder die als coach kijkt, verliest ook het tabblad Beheer', () => {
  const echt = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });
  assert.ok(!('beheer' in indeling(beperkTot(echt, 'COACH', J16).overzicht())));
});

// --- het gedrag, met een nagemaakte DOM ------------------------------------------------

// Net genoeg element om bouwNavigatie te laten lopen: de knoppen worden uit de
// HTML gelezen die de code zelf schreef.
async function maakScherm(verborgen = [], rollen = [{ rol: 'ADMIN', team_guid: null }]) {
  const maak = (id) => ({
    id, hidden: true, knoppen: [], html: '',
    set innerHTML(h) {
      this.html = h;
      this.knoppen = [...h.matchAll(/<button[^>]*data-(groep|tab|thema)="([\w ]+)"[^>]*>/g)].map((m) => ({
        dataset: { [m[1]]: m[2] }, stand: m[0].match(/aria-current="(\w+)"/)?.[1],
        setAttribute(k, v) { this.stand = v; }, focus() { gefocust = m[2]; }, closest() { return this; },
      }));
    },
    querySelectorAll() { return this.knoppen; },
    querySelector(s) { return this.knoppen.find((k) => s.includes(`"${k.dataset.tab ?? k.dataset.thema}"`)); },
  });
  let gefocust = null;
  const vakken = Object.fromEntries(['navigatie', 'subnavigatie', ...TABBLADEN.map((t) => `tab-${t.id}`)].map((id) => [id, maak(id)]));
  const klassen = new Set();
  let geschoven = 0;
  globalThis.document = { getElementById: (id) => vakken[id], body: { dataset: {}, classList: { toggle: (k, aan) => (aan ? klassen.add(k) : klassen.delete(k)) } } };
  globalThis.window = { scrollTo: () => { geschoven += 1; } };
  globalThis.history = { state: null, pushState() {}, replaceState() {} };
  // Een eigen exemplaar per test: de module onthoudt waar je was.
  const { bouwNavigatie } = await import(`../public/js/navigatie.js?${Math.random()}`);
  const geladen = [];
  const rechten = bouwRechten({ rollen }).overzicht();
  const bouw = (v) => bouwNavigatie(rechten, (id) => geladen.push(id), { verborgen: v });
  const tik = (balk, naam) => { const k = vakken[balk].knoppen.find((x) => Object.values(x.dataset)[0] === naam); vakken[balk].onclick({ target: k }); };
  const kies = bouw(verborgen);
  return {
    vakken, klassen, geladen, bouw, kies,
    groep: (naam) => tik('navigatie', naam), scherm: (naam) => tik('subnavigatie', naam),
    open: () => TABBLADEN.filter((t) => !vakken[`tab-${t.id}`].hidden).map((t) => t.id),
    gekozen: () => vakken.navigatie.knoppen.filter((k) => k.stand === 'true').map((k) => k.dataset.groep),
    themas: () => vakken.subnavigatie.knoppen.filter((k) => k.dataset.thema).map((k) => (k.stand === 'true' ? `*${k.dataset.thema}` : k.dataset.thema)),
    rij: () => (vakken.subnavigatie.hidden ? null : vakken.subnavigatie.knoppen.filter((k) => k.dataset.tab).map((k) => (k.stand === 'true' ? `*${k.dataset.tab}` : k.dataset.tab))),
    geschoven: () => geschoven, gefocust: () => gefocust,
  };
}

test('veel schermen: op een telefoon één keuzelijst in groepen in plaats van drie rijen knoppen (S73)', async () => {
  const { schermkeuzeHtml } = await import('../public/js/navigatie.js');
  const beheer = TABBLADEN.filter((t) => t.groep === 'beheer');
  const uit = schermkeuzeHtml(beheer, 'rollen');
  assert.deepEqual([...uit.matchAll(/optgroup label="([^"]+)"/g)].map((m) => m[1]), Object.keys(THEMAS));
  assert.deepEqual([...uit.matchAll(/option value="(\w+)"/g)].map((m) => m[1]).sort(), beheer.map((t) => t.id).sort());
  assert.match(uit, /value="rollen" selected/);
  assert.match(uit, new RegExp(`<span>Kies een scherm \\(${beheer.length}\\)</span>`), 'zonder uitleg leek het een titel');
  assert.equal(schermkeuzeHtml(beheer.slice(0, 3), 'rollen'), '', 'drie knoppen passen op één rij');
  const s = await maakScherm();
  s.groep('beheer');
  assert.match(s.vakken.subnavigatie.html, /<select>/);
  s.vakken.subnavigatie.onchange({ target: { value: 'logboek' } });
  assert.deepEqual([s.open(), globalThis.document.body.dataset.groep], [['logboek'], 'beheer']);
});

test('een hoofdtabblad opent zijn eerste scherm, en daarna het laatst gekozene', async () => {
  const s = await maakScherm(['regio']);
  assert.deepEqual([s.open(), s.gekozen(), s.rij()], [['mij'], ['overzicht'], null]);
  s.groep('beheer');
  assert.deepEqual([s.open(), s.gekozen()], [['aandacht'], ['beheer']]);
  assert.deepEqual(s.rij(), ['*aandacht', 'berichtenbeheer', 'logboek'], 'enkel het thema waar je bent');
  s.scherm('logboek');
  assert.deepEqual([s.open(), s.gekozen(), s.gefocust()], [['logboek'], ['beheer'], 'logboek']);
  s.groep('overzicht');
  s.groep('beheer');
  assert.deepEqual(s.open(), ['logboek'], 'terug waar je was');
  assert.deepEqual(s.geladen, ['mij', 'aandacht', 'logboek', 'mij', 'logboek'], 'elk scherm laadt bij het openen');
});

test('Beheer in zes thema\'s: de rij toont er één, en elk thema onthoudt zijn scherm (S111)', async () => {
  const s = await maakScherm(['regio']);
  s.groep('beheer');
  // Een thema met één scherm toont die ene knop niet (S131): dan stond de naam er twee keer.
  const { schermrijHtml, TABBLADEN } = await import('../public/js/navigatie.js');
  const beheerTabs = TABBLADEN.filter((t) => t.groep === 'beheer');
  assert.match(schermrijHtml(beheerTabs, 'rollen'), /data-tab="rollen" aria-current="true" hidden>/);
  assert.doesNotMatch(schermrijHtml(beheerTabs, 'logboek'), / hidden/);
  assert.deepEqual(s.themas(), ['*Opvolging', 'Leden en ploegen', 'Medewerkers met extra rechten', 'Kalender en zalen', 'Financieel', 'Instellingen']);
  for (const [thema, schermen] of Object.entries(THEMAS)) {
    s.scherm(thema);
    assert.deepEqual([s.open(), s.rij(), s.gefocust()], [[schermen[0]], [`*${schermen[0]}`, ...schermen.slice(1)], thema]);
  }
  s.scherm('techniek');
  s.scherm('Kalender en zalen');
  s.scherm('zaalbeheer');
  s.scherm('Instellingen');
  assert.deepEqual(s.open(), ['techniek'], 'waar je was in dat thema');
  s.scherm('Kalender en zalen');
  assert.deepEqual(s.open(), ['zaalbeheer']);
  // Een scherm openen vanuit een ander (Aandacht) zet ook het juiste thema open.
  s.kies('lidgeld');
  assert.ok(s.themas().includes('*Financieel'));
});

test('thema\'s enkel als er iets te kiezen valt: niet voor één thema, en niet voor drie schermen (S111)', async () => {
  const themas = async (...rollen) => { const s = await maakScherm([], rollen.map((rol) => ({ rol, team_guid: null }))); s.groep('beheer'); return [s.themas(), s.rij()]; };
  assert.deepEqual(await themas('FINADM'), [[], ['*lidgeld', 'vergoedingen', 'cijfers']]);
  assert.deepEqual(await themas('YOADM'), [[], ['*aandacht', 'wedstrijdbeheer', 'vergoedingen']]);
  assert.deepEqual(await themas('ZAALADM'), [[], ['*zaalbeheer']]);
  assert.deepEqual(await themas('ITADM'), [['*Opvolging', 'Instellingen'], ['*aandacht', 'logboek']]);
});

test('een nieuw seizoen starten blijft altijd te vinden: niet te verbergen, en ook zonder ploegwerking (S111)', () => {
  const admin = (modulesUit = []) => bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }], modulesUit: new Set(modulesUit) }).overzicht();
  const heeft = (r, extra) => tabbalkTabbladen(r, extra).some((t) => t.id === 'indeling');
  assert.ok(heeft(admin(), { verborgen: ['indeling', 'ploegen'] }));
  assert.ok(!Object.hasOwn(admin(['ploegwerking']), 'team.indeling.beheren'));
  assert.ok(heeft(admin(['ploegwerking']), {}));
  const coord = bouwRechten({ rollen: [{ rol: 'COORD', team_guid: J16 }] }).overzicht();
  assert.ok(heeft(coord, {}) && !heeft(coord, { verborgen: ['indeling'] }), 'een coördinator verbergt het wel');
});

test('één scherm: geen tweede rij, behalve bij Beheer', async () => {
  const s = await maakScherm([]);
  s.groep('club');
  assert.deepEqual([s.open(), s.rij()], [['mijnclub'], null]);
  const f = await maakScherm([], [{ rol: 'FINADM', team_guid: null }]);
  f.groep('beheer');
  assert.deepEqual(f.rij(), ['*lidgeld', 'vergoedingen', 'cijfers'], "'Beheer' alleen zegt niet welk scherm het is");
});

test('na een wijziging bij Mijn voorkeuren blijf je waar je was; was het dat scherm, dan naar Overzicht', async () => {
  const s = await maakScherm([]);
  s.groep('beheer');
  s.scherm('logboek');
  s.bouw(['regio']);
  assert.deepEqual(s.open(), ['logboek']);
  s.bouw(['regio', 'logboek']);
  assert.deepEqual(s.open(), ['mij']);
  s.groep('beheer');
  assert.deepEqual(s.open(), ['aandacht'], 'niet naar het scherm dat er niet meer staat');
});

test('naar een scherm dat je verborg, kan nog altijd vanuit een ander scherm', async () => {
  const s = await maakScherm(['ploegen', 'indeling']);
  s.kies('ploegen');
  assert.deepEqual([s.open(), s.gekozen(), s.rij()], [['ploegen'], [], null]);
});

test('een ander scherm begint bovenaan; hetzelfde opnieuw laden schuift niet', async () => {
  const s = await maakScherm([]);
  const na = s.geschoven();
  s.groep('club');
  assert.equal(s.geschoven(), na + 1);
  s.groep('club');
  assert.equal(s.geschoven(), na + 1);
});

test('met één tabblad is er geen balk, en ook geen ruimte ervoor', async () => {
  const s = await maakScherm(['mijnclub'], []);
  assert.equal(s.vakken.navigatie.hidden, true);
  assert.ok(!s.klassen.has('met-tabbalk'));
  const t = await maakScherm([], []);
  assert.equal(t.vakken.navigatie.hidden, false);
  assert.ok(t.klassen.has('met-tabbalk'));
});

test('op een telefoon staat de balk onderaan, onder de panelen, en verdwijnt er niets achter', () => {
  const css = readFileSync(new URL('../public/stijl.css', import.meta.url), 'utf8');
  const tel = css.slice(css.indexOf('@media (max-width: 40rem) {\n  nav {'), css.indexOf('@media print { nav'));
  assert.match(tel, /position: fixed; left: 0; right: 0; bottom: 0; z-index: 30/);
  assert.match(tel, /env\(safe-area-inset-bottom\)/);
  assert.match(tel, /body\.met-tabbalk main \{ padding-bottom: calc\(5rem/);
  assert.match(css, /\.paneel-achtergrond \{[^}]*z-index: 50/);
  // Zonder viewport-fit=cover zijn de safe-area-waarden op een iPhone nul.
  assert.match(readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), /viewport-fit=cover/);
  assert.match(css, /\.subtabs \{ display: flex; flex-wrap: wrap/, 'de tweede rij toont alles, ze schuift niet');
});
