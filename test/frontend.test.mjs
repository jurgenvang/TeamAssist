// De frontend, gelezen als tekst.
//
// Er draait hier geen browser, dus dit vangt geen gedragsfouten. Wat het wel
// vangt: gegevens die in de HTML horen te blijven, en het terugsluipen van
// patronen die in dit project bewust vermeden worden.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mededelingenHtml } from '../public/js/schermen/berichten.js';
import { readFileSync, readdirSync } from 'node:fs';

const lees = (pad) => readFileSync(new URL(pad, import.meta.url), 'utf8');
const html = lees('../public/index.html');
const app = lees('../public/js/app.js');
const apiJs = lees('../public/js/api.js');
const ploegen = lees('../public/js/schermen/ploegen.js');
const testrol = lees('../public/js/schermen/testrol.js');

const modules = [
  ...readdirSync(new URL('../public/js', import.meta.url))
    .filter((n) => n.endsWith('.js'))
    .map((n) => lees(`../public/js/${n}`)),
  ...readdirSync(new URL('../public/js/schermen', import.meta.url))
    .filter((n) => n.endsWith('.js'))
    .map((n) => lees(`../public/js/schermen/${n}`)),
];

test('er staat geen sleutel of projectadres hard in de pagina', () => {
  for (const bron of [html, ...modules]) {
    assert.ok(!/supabase\.co/.test(bron), 'geen vast Supabase-adres');
    assert.ok(!/eyJ[A-Za-z0-9_-]{20,}/.test(bron), 'geen ingebakken JWT of sleutel');
  }
});

test('de frontend haalt geen code van een derde partij', () => {
  // Geen buildstap betekent hier niet: nog een partij erbij. Iemand vult op dit
  // scherm zijn e-mailadres in.
  assert.ok(!/<script[^>]+\ssrc\s*=\s*["']https?:/i.test(html), 'geen extern script');
  assert.ok(!/<link[^>]+href\s*=\s*["']https?:/i.test(html), 'geen externe stylesheet');
});

test('de tokens worden uit de URL gehaald na aanmelden', () => {
  assert.ok(apiJs.includes('history.replaceState'), 'het fragment hoort opgeruimd te worden');
});

test('toetsenbordfocus blijft zichtbaar', () => {
  assert.ok(lees('../public/stijl.css').includes(':focus-visible'));
});

test('de aanmeldlink wordt via de eigen route gevraagd', () => {
  assert.ok(apiJs.includes("'/api/aanmeldlink'"));
  for (const bron of modules) {
    assert.ok(!bron.includes('/auth/v1/otp'), 'de frontend praat niet meer rechtstreeks met Auth');
  }
});

test('elke uitkomst van /api/mij wordt uitgelegd', () => {
  for (const status of [401, 403, 409]) {
    assert.ok(app.includes(`uitkomst.status === ${status}`), `${status} hoort gemeld te worden`);
  }
  assert.ok(app.includes("toon('aanmeldmelding', uitkomst.body?.fout ?? STORING_TEKST, true)"), 'ook een onbekende status hoort iets te tonen');
});

test('de sessie wordt enkel bij een 401 weggegooid, niet bij een storing', () => {
  const inStart = app.slice(app.indexOf('async function voltooiAanmelding'), app.indexOf('// --- knoppen'));
  assert.ok(inStart.includes('uitkomst.status === 401'));
  // Bij een storing blijft de aanmelding staan (T20): de cookie gaat enkel weg op de server.
  const storing = inStart.slice(inStart.indexOf('uitkomst.status >= 500'));
  assert.ok(storing.length > 0 && !storing.slice(0, 300).includes('afmelden'));
});

test('elke oproep naar de eigen API loopt via api()', () => {
  // Een kale fetch vernieuwt een verlopen token niet, en dan lijkt een knop het
  // niet te doen zonder dat er iets te zien is.
  for (const bron of modules) {
    if (bron === apiJs) continue;
    const kaal = bron.match(/fetch\(['"`]\/api\//g) ?? [];
    assert.equal(kaal.length, 0, 'geen kale fetch naar een eigen route buiten api.js');
  }
});

test('waarden uit de databank worden ontsmet voor ze in HTML komen', () => {
  // Namen komen van de bond en uit invoervelden. Rechtstreeks in een sjabloon
  // plakken laat een naam met een punthaak het scherm breken.
  assert.ok(ploegen.includes('veilig(p.naam)'));
  assert.ok(lees('../public/js/schermen/ploeg-spelers.js').includes('veilig(n)'));
});

test('de testrol gaat in een kop mee, niet in de URL', () => {
  assert.ok(apiJs.includes("'x-teamassist-rol'"));
  assert.ok(apiJs.includes("'x-teamassist-team'"));
});

test('een ploegrol vraagt om een ploeg', () => {
  // Zonder ploeg weigert de rechtenlaag elk ploegrecht; dan lijkt de app leeg.
  assert.ok(testrol.includes('CLUBBREED'));
  assert.ok(testrol.includes('Kies er ook een ploeg bij'));
});

test('de stand van de testrol blijft zichtbaar', () => {
  assert.ok(testrol.includes('Je kijkt als'));
  assert.ok(html.includes('id="testbalk"'));
});

test('de navigatie volgt uit de rechten, niet uit een rollijst', () => {
  const nav = lees('../public/js/navigatie.js');
  assert.match(nav, /recht: '[a-z]+\.[a-z]+'/);
  assert.ok(!nav.includes("=== 'ADMIN'"), 'geen rolvergelijking in de frontend');
});

test('de trainingenmodule gebruikt api() en geen kale fetch', () => {
  const bron = readdirSync(new URL('../public/js/schermen', import.meta.url)).includes('trainingen.js')
    ? lees('../public/js/schermen/trainingen.js')
    : '';
  assert.match(bron, /import \{ api(, apiRuw, foutUit)? \} from/);
  assert.ok(!bron.includes('fetch('));
});

test('waarden in de trainingenmodule worden ontsmet', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.includes('veilig(r.zaal_naam'));
});

test('reeksen aanmaken en genereren tonen eerst een droogloop', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.includes('bevestig('), 'genereren vraagt bevestiging vóór het uitvoert');
});

test('wedstrijden synchroniseren toont eerst een droogloop', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.includes('synchroniseerWedstrijden'));
  assert.ok(bron.match(/synchroniseerWedstrijden[\s\S]*?bevestig\(/), 'moet bevestigen vóór uitvoeren');
});

test('de synchronisatieknop voor wedstrijden werkt op de getoonde ploeg', () => {
  const app = lees('../public/js/werk.js');
  assert.ok(app.includes('synchroniseerWedstrijden(huidigePloeg())'), 'anders synchroniseert de knop alle ploegen in plaats van de getoonde');
});

test('de topbalk toont clubnaam en logo, geen hardcoded clubnaam meer in JS', () => {
  assert.ok(html.includes('id="clublogo"'));
  assert.ok(html.includes('id="clubnaam"'));
  assert.ok(html.includes('id="topbalkrollen"'), 'rol(len) hoort onder de naam te staan, zoals bij YOAssist');
});

/** De HTML van één scherm. */
const schermHtml = (id) => html.slice(html.indexOf(`<section id="tab-${id}"`), html.indexOf('</section>', html.indexOf(`<section id="tab-${id}"`)));

test('elk beheerdeel staat in het scherm waar je het zoekt (S111)', () => {
  const WAAR = {
    configuratie: ['instellingenlijf', 'brandingvoorstel', 'website', 'clubinfoblok', 'privacyontwerp'],
    techniek: ['moduleslijst', 'mailslijf', 'backupdownload', 'appmeldingenlijf', 'diagnoseteam', 'meekijkblok', 'testblok'],
    yobeheer: ['woensdaglijststatus', 'officialssyncproef', 'bondsync', 'volgclublijst', 'instforfait', 'instextern'],
    planning: ['planraster', 'startlijf', 'periodeslijf', 'periodesoort', 'reeksensjabloondownload'],
    zaalbeheer: ['zalenlijf', 'sluitingzaal', 'zaalsjabloondownload', 'reistijddeel', 'zaalweekdeel', 'zaalmaanddeel'],
    berichtenbeheer: ['clubvragenblok', 'welkomplan'],
    wedstrijdbeheer: ['eigenformulier', 'thuisdag', 'clubactlijst'],
    indeling: ['seizoenblok', 'indelinglijst'],
  };
  for (const [tab, ids] of Object.entries(WAAR)) for (const id of ids) {
    assert.ok(schermHtml(tab).includes(`id="${id}"`), `${id} hoort bij ${tab}`);
    assert.equal(html.split(`id="${id}"`).length, 2, `${id} staat er precies één keer`);
  }
});

test('elk tabblad heeft een scherm, en elk scherm een tabblad', async () => {
  const { TABBLADEN } = await import('../public/js/navigatie.js');
  assert.deepEqual([...html.matchAll(/<section id="tab-(\w+)"/g)].map((m) => m[1]).sort(), TABBLADEN.map((t) => t.id).sort());
});

test('wat bij de verdeling hoort, staat er enkel voor wie verdeelt; een seizoen starten enkel voor de clubbeheerder (S111)', () => {
  const s = schermHtml('indeling');
  assert.match(s, /<details data-recht="systeem\.beheren" id="seizoenblok">/);
  assert.ok(s.indexOf('data-recht="team.indeling.beheren"') < s.indexOf('id="indelingkop"') && s.indexOf('id="seizoenblok"') < s.indexOf('data-recht="team.indeling.beheren"'));
  const werk = lees('../public/js/werk.js');
  assert.match(werk, /if \(mag\('team\.indeling\.beheren'\)\) laadIndeling\(\);\s*if \(mag\('systeem\.beheren'\)\) laadSeizoen\(\);/);
});

test('het raster luistert enkel naar zichzelf, niet naar de vakanties eronder (S111)', () => {
  const s = schermHtml('planning');
  assert.ok(s.indexOf('id="planner"') < s.indexOf('id="planraster"'));
  const na = s.slice(s.indexOf('id="planner"'));
  // Het vak van het raster is dicht voor het eerste andere deel begint.
  const tot = na.slice(0, na.indexOf('<summary>Begin van de trainingen'));
  assert.equal((tot.match(/<div/g) ?? []).length + 1, (tot.match(/<\/div>/g) ?? []).length);
  assert.doesNotMatch(lees('../public/js/schermen/trainingsplan.js'), /tab-planning/);
});

test('de huisstijl-fetch loopt via api.js, net als de aanmeldlink', () => {
  const huisstijl = lees('../public/js/huisstijl.js');
  assert.ok(!huisstijl.includes('fetch('), 'geen kale fetch in huisstijl.js zelf');
  assert.ok(huisstijl.includes('haalBranding'));
});

test('een afgekeurde kleur laat het scherm herladen in plaats van de foute waarde te tonen', () => {
  const bron = lees('../public/js/schermen/instellingen.js');
  assert.ok(bron.includes("invoer.type === 'color'"));
  assert.ok(bron.match(/invoer\.type === 'color'[\s\S]{0,260}laadInstellingen\(\)/));
});

test('een kleur wissen bewaart een lege waarde, geen geraden vervangkleur', () => {
  const bron = lees('../public/js/schermen/instellingen.js');
  assert.ok(bron.includes("waarde: ''"));
});

test('het brandingvoorstel toont het logo als afbeelding, niet enkel de URL als tekst', () => {
  const bron = lees('../public/js/schermen/instellingen.js');
  assert.ok(bron.includes("createElement('img')"), 'het logo hoort zichtbaar te zijn, geen kale link');
  assert.ok(bron.includes('logoImg.src = b.logo_url'));
});

test('een logo dat niet laadt, valt terug op tekst in plaats van kapot te blijven staan', () => {
  const bron = lees('../public/js/schermen/instellingen.js');
  assert.ok(bron.includes("addEventListener('error'"), 'geen zichtbaar gebroken-afbeelding-icoon');
  assert.ok(bron.match(/logoImg\.addEventListener\('error'[\s\S]{0,150}logoImg\.remove\(\)/));
});

test('de topbalk is standaard de donkere YOAssist-strook, een ingestelde clubkleur wint', () => {
  const css = lees('../public/stijl.css');
  assert.ok(css.includes('var(--topbalk-achtergrond, #12161c)'));
  assert.ok(css.includes('var(--topbalk-tekst, #ffffff)'));
});

test('het accent in de appnaam volgt de tekstkleur van een clubkleur, niet het vaste amber', () => {
  const css = lees('../public/stijl.css');
  assert.ok(css.includes('var(--merk-accent, #e8a317)'));
  const bron = lees('../public/js/huisstijl.js');
  assert.match(bron, /if \(gegevens\.kleur_topbalk\) {[\s\S]{0,250}setProperty\('--merk-accent', tekst\)/);
  assert.match(bron, /removeProperty\('--merk-accent'\)/);
});

test('de kopstrook staat buiten <main> en blijft bovenaan bij het scrollen', () => {
  assert.ok(html.indexOf('<header class="topbalk">') < html.indexOf('<main id="inhoud"'));
  const css = lees('../public/stijl.css');
  // 0.71.0: het stuk naast het uur en de batterij krijgt de kleur van de pagina, niet die van de balk.
  assert.match(css, /\.topbalk::before \{[^}]*inset: env\(safe-area-inset-top\) 0 0;[^}]*var\(--topbalk-achtergrond/);
  assert.match(css, /\.topbalk \{\s*background: var\(--achtergrond\)/);
  assert.ok(html.includes('<meta name="theme-color" content="#ffffff">'));
  const blok = css.slice(css.indexOf('.topbalk {'), css.indexOf('.topbalk {') + 300);
  assert.match(blok, /position:\s*sticky/);
  assert.match(blok, /safe-area-inset-top/);
});

test('huisstijl.js past de topbalkkleur toe zonder ze zelf te herberekenen', () => {
  const bron = lees('../public/js/huisstijl.js');
  assert.ok(bron.includes('kleur_topbalk'));
  assert.ok(bron.includes('kleur_topbalk_tekst'));
  assert.ok(!bron.includes('kiesLeesbareTekstkleur'), 'de tekstkleur komt van de backend, niet van een eigen berekening in de frontend');
});

test('het voorstelscherm biedt zowel accent- als topbalkkleur aan wanneer beide bruikbaar zijn', () => {
  const bron = lees('../public/js/schermen/instellingen.js');
  assert.ok(bron.includes('shirt_kleur_bruikbaar_topbalk'));
  assert.ok(bron.includes("'clubkleur_topbalk'"));
});

test('het sjabloon downloaden gebruikt apiRuw, geen kale link naar een beveiligde route', () => {
  const bron = lees('../public/js/schermen/ploegen.js');
  assert.ok(bron.includes('apiRuw('), 'de route vraagt een token, dus een gewone <a href> volstaat niet');
  assert.ok(bron.includes('bewaarAlsBestand('), 'het bestand wordt lokaal aangeboden na het ophalen');
});

test('het sjabloon uploaden toont eerst een droogloop', () => {
  const bron = lees('../public/js/schermen/ploegen.js');
  assert.ok(bron.match(/uploadSjabloon[\s\S]*?bevestig\(/), 'uitvoeren vraagt bevestiging');
  assert.ok(bron.includes('&uitvoeren=1'));
});

test('een JSON-lichaam op de sjabloonroute wordt nooit met JSON.stringify verstuurd', () => {
  // apiRuw stuurt platte tekst; JSON.stringify() op een CSV-string zou de
  // aanhalingstekens verdubbelen en het bestand onbruikbaar maken.
  const bron = lees('../public/js/api.js');
  const start = bron.indexOf('export async function apiRuw');
  const eind = bron.indexOf('export async function', start + 1);
  const apiRuwBlok = bron.slice(start, eind);
  assert.ok(!apiRuwBlok.includes('JSON.stringify'));
});

test('rijfouten en overgeslagen ouderkoppelingen worden getoond, niet verzwegen', () => {
  const bron = lees('../public/js/schermen/ploegen.js');
  assert.ok(bron.includes('rijfouten'));
  assert.ok(bron.includes('overgeslagenOuders'));
});

test('uitsluiten vraagt altijd een reden vóór de oproep', () => {
  const bron = lees('../public/js/schermen/aanwezigheid-beheer.js');
  assert.ok(bron.match(/if \(uitsluiten\) \{\s*reden = await vraagTekst\([^\n]*\n\s*if \(!reden\?\.trim\(\)\) return;[\s\S]*aanwezigheid\/uitsluiten/), 'een reden hoort verplicht te zijn, ook in de frontend');
});

test('publiceren van een selectie vraagt bevestiging', () => {
  const bron = lees('../public/js/schermen/aanwezigheid-beheer.js');
  assert.ok(bron.match(/publiceerSelectie[\s\S]*?bevestig\(/));
});

test('de opgave- en beheerschermen ontsmetten namen voor ze in HTML komen', () => {
  const opgave = lees('../public/js/schermen/agenda.js');
  const beheer = lees('../public/js/schermen/aanwezigheid-beheer.js');
  assert.ok(opgave.includes('veilig('));
  assert.ok(beheer.includes('veilig(s.voornaam)'));
});

test('elke oproep in de nieuwe aanwezigheidsmodules loopt via api()', () => {
  for (const bestand of ['agenda.js', 'aanwezigheid-beheer.js']) {
    const bron = lees(`../public/js/schermen/${bestand}`);
    assert.ok(!bron.match(/fetch\(['"`]\/api\//), `geen kale fetch in ${bestand}`);
  }
});

test('een periode kan nu handmatig aangemaakt worden, met soort examens beschikbaar', () => {
  assert.ok(html.includes('id="periodesoort"'));
  assert.ok(html.includes('<option value="examens">'));
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.includes('export async function maakPeriode'));
  assert.ok(bron.includes("api('/api/admin/periodes', 'POST'"));
});

test('een periode verwijderen vraagt bevestiging en is enkel zichtbaar bij handmatige periodes', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.match(/data-periode-verwijderen[\s\S]*?bevestig\(/));
  assert.ok(bron.includes("p.bron === 'club'"), 'de knop hoort enkel bij handmatige periodes te staan');
});

test('zaalbeheer: verwijderen vraagt een bevestiging, en een mislukte schakelaar springt terug', () => {
  const bron = lees('../public/js/schermen/zaalbeheer.js');
  assert.match(bron, /if \(!\(await bevestig\(`Dit blok verwijderen\?[\s\S]{0,120}blok\/verwijderen/);
  assert.match(bron, /zalen\/feestdagen[\s\S]{0,200}e\.target\.checked = !open/);
  assert.match(bron, /zalen\/sluiting/);
});

test('geen twee elementen in index.html delen dezelfde id', () => {
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const gezien = new Set();
  const dubbel = [];
  for (const id of ids) {
    if (gezien.has(id)) dubbel.push(id);
    gezien.add(id);
  }
  assert.deepEqual(dubbel, []);
});

test('beide nieuwe sjablonen tonen eerst een droogloop vóór uitvoeren', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.match(/uploadZaalsjabloon[\s\S]*?bevestig\(/));
  assert.ok(bron.match(/uploadReeksensjabloon[\s\S]*?bevestig\(/));
});

test('onbekende teams en zalen worden getoond, niet verzwegen', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.includes('onbekendeTeams'));
  assert.ok(bron.includes('onbekendeZalen'));
  assert.ok(bron.includes('verdwenenBlokken'));
  assert.ok(bron.includes('verdwenenReeksen'));
});

test('de sjabloondownloads gebruiken apiRuw, geen kale link', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  const downloadBlok = bron.slice(bron.indexOf('async function downloadCsv'), bron.indexOf('function leesBestand'));
  assert.ok(downloadBlok.includes('apiRuw'));
  assert.ok(downloadBlok.includes('createObjectURL'));
});

test('het versienummer staat ook in de topbalk, niet enkel in de footer', () => {
  assert.ok(html.includes('id="topbalkversie"'));
  const app = lees('../public/js/app.js');
  assert.ok(app.includes("el('topbalkversie')"));
  assert.ok(app.includes('config.versie'));
});

test('feestdag is een keuzeoptie bij het handmatig toevoegen van een periode', () => {
  assert.ok(html.includes('<option value="feestdag">feestdag</option>'));
});

test('feestdagen ophalen toont eerst een droogloop', () => {
  const bron = lees('../public/js/schermen/trainingen.js');
  assert.ok(bron.match(/synchroniseerFeestdagen[\s\S]*?bevestig\(/));
});

test('de beheerschermen zijn een lijst van onderwerpen: samenvouwbaar, zonder losse koppen (S73, S111)', () => {
  for (const tab of ['configuratie', 'techniek', 'yobeheer', 'wedstrijdbeheer', 'zaalbeheer']) {
    assert.ok(!schermHtml(tab).includes('<h2>'), tab);
    assert.ok((schermHtml(tab).match(/<summary>/g) ?? []).length >= 3, tab);
  }
  for (const tab of ['configuratie', 'techniek', 'yobeheer', 'planning']) assert.doesNotMatch(schermHtml(tab), /<details open/, tab);
  assert.match(schermHtml('zaalbeheer'), /<details open data-recht="zalen.beheren">\s*<summary>Zalen<\/summary>/);
  assert.match(schermHtml('zaalbeheer'), /<details data-recht="zalen.beheren">\s*<summary>Zaaluren-sjabloon<\/summary>/);
});

test('het persoonsscherm toont de ploegen van iemand, met een koppel- en ontkoppelmogelijkheid', () => {
  assert.ok(html.includes('id="persoonploegenlijf"'));
  assert.ok(html.includes('id="persoonteamkeuze"'));
  assert.ok(html.includes('id="persoonteamkoppelen"'));
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.includes('data-team-ontkoppelen'));
  assert.ok(bron.includes("api('/api/admin/persoon/team-koppelen'"));
  assert.ok(bron.includes("api('/api/admin/persoon/team-ontkoppelen'"));
});

test('ontkoppelen is enkel zichtbaar bij een handmatige koppeling, niet bij een VBL-koppeling', () => {
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.match(/pl\.bron === 'club'[\s\S]{0,150}data-team-ontkoppelen/), 'de ontkoppelknop hoort enkel bij bron club te tonen');
});

test('ontkoppelen vraagt bevestiging vóór het echt gebeurt', () => {
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.match(/data-team-ontkoppelen[\s\S]*?bevestig\(/));
});

test('de teamkeuze bij een persoon gebruikt de verkorte naam wanneer die er is', () => {
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.includes('t.naam_kort ?? t.naam'));
});

test('een cijfercode intypen is een alternatief voor de aanmeldlink, tegen misbruik van iOS/PWA', () => {
  // Niet meer dichtgeklapt (0.95.1): in de app op een iPhone is de code de enige weg.
  const sectie = html.slice(html.indexOf('id="aanmelden"'), html.indexOf('</section>', html.indexOf('id="aanmelden"')));
  const stap2 = sectie.slice(sectie.indexOf('id="aanmeldstap2"'), sectie.indexOf('<details id="hulpsectie"'));
  assert.ok(stap2.includes('id="codeform"') && !stap2.includes('<details'), 'het veld voor de code staat open');
  assert.ok(html.includes('id="code"'));
});

test('de link en de code komen samen in dezelfde afronding, en geen script kent een geheim', () => {
  const bron = lees('../public/js/app.js');
  assert.ok(bron.includes('async function voltooiAanmelding'));
  assert.ok(bron.includes('koppelAanmelden(voltooiAanmelding)'));
  // De sessie zit in een cookie die een script niet kan lezen (0.96.0).
  for (const m of modules) assert.doesNotMatch(m, /access_token['"]?\s*[:\]]|refresh_token['"]?\s*[:\]]|authorization/i);
});

test('het naammenu: enkel kijken en aanmelden als iemand anders, en daaronder wat van jezelf is', () => {
  // De beheerschermen staan sinds 0.60.0 bij het tabblad Beheer.
  const menu = html.slice(html.indexOf('id="naammenu"'), html.indexOf('</header>'));
  const ids = [...menu.matchAll(/id="(naammenu-\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['naammenu-testrol', 'naammenu-als', 'naammenu-platform', 'naammenu-scheiding', 'naammenu-berichten', 'naammenu-vergoeding', 'naammenu-lidgeld',
    'naammenu-lidkaart', 'naammenu-gegevens', 'naammenu-voorkeuren', 'naammenu-documenten', 'naammenu-melden', 'naammenu-handleiding', 'naammenu-privacy', 'naammenu-over', 'naammenu-afmelden']);
  for (const id of ['naammenu-scheiding', 'naammenu-testrol', 'naammenu-als', 'naammenu-platform']) {
    const start = html.indexOf(`id="${id}"`);
    assert.match(html.slice(start, html.indexOf('>', start)), /hidden/, id);
  }
  assert.match(app, /naammenu-scheiding'\)\.hidden = \['naammenu-testrol', 'naammenu-als', 'naammenu-platform'\]\.every/, 'geen streep boven niets');
  // Vier delen met een lijn ertussen (0.99.0).
  const delen = menu.split('role="separator"').map((d) => [...d.matchAll(/id="naammenu-(\w+)"/g)].map((m) => m[1]).filter((x) => x !== 'scheiding'));
  assert.deepEqual(delen.map((d) => [d[0], d.at(-1)]), [['testrol', 'platform'], ['berichten', 'voorkeuren'], ['documenten', 'over'], ['afmelden', 'afmelden']]);
});

test('Kijken als … staat enkel in het menu als de backend zegt dat het werkt', () => {
  assert.match(app, /toonBeheerInMenu\(rechten, gegevens\.testrol_mogelijk === true\)/);
  assert.match(app, /naammenu-testrol'\)\.hidden = !testrolMogelijk/);
  // Niet bij de instellingen: daar blijft enkel de instelling zelf.
  for (const tab of ['configuratie', 'techniek']) assert.ok(!schermHtml(tab).includes('id="testrolrol"'));
  assert.ok(html.includes('id="testrolscherm"'));
});

test('de oude losse afmeldknop op Overzicht bestaat niet meer, enkel die in het naammenu', () => {
  assert.ok(!html.includes('id="afmelden"'));
  assert.ok(html.includes('id="naammenu-afmelden"'));
});

test('klikken buiten het naammenu sluit het', () => {
  const app = lees('../public/js/app.js');
  assert.ok(app.includes("document.addEventListener('click'"));
  assert.match(app, /ik\.contains\(e\.target\)/);
});

test('Mijn voorkeuren toont dark mode en het communicatiekanaal', () => {
  assert.ok(html.includes('id="voorkeurmodus"'));
  assert.ok(html.includes('id="voorkeurkanaal"'));
  const bron = lees('../public/js/schermen/voorkeuren.js');
  assert.ok(bron.includes("api('/api/mij/voorkeuren'"));
});

test('de donkere modus wordt vóór het aanmelden al toegepast, uit localStorage', () => {
  const bron = lees('../public/js/schermen/voorkeuren.js');
  assert.ok(bron.includes('export function pasDonkereModusToe'));
  assert.match(bron, /localStorage\.getItem\(OPSLAG_MODUS\)/);
  const app = lees('../public/js/app.js');
  assert.match(app, /pasDonkereModusToe\(\);\s*\n\s*huisstijl = pasHuisstijlToe\(\)/);
});

test('bij het aanmelden wint de databank, niet de lokale opslag', () => {
  const app = lees('../public/js/app.js');
  assert.match(app, /pasDonkereModusToe\(gegevens\.persoon\.donkere_modus\)/);
});

test('elk tabblad laadt langs dezelfde functie', () => {
  assert.match(app, /bouwNavigatie\(rechten, \(tab\) => laadScherm\(tab, rechten\)/);
});

test('dark mode gebruikt de accentkleur enkel als achtergrond, niet als tekst op de donkere pagina', () => {
  const css = lees('../public/stijl.css');
  assert.match(css, /\[data-modus="donker"\]\s*\.rollen li\s*{[^}]*background:\s*var\(--accent\)/);
  const huisstijl = lees('../public/js/huisstijl.js');
  assert.ok(huisstijl.includes('--accent-tekst-op-vlak'));
});

test('de topbalk centreert de twee kanten in plaats van bovenaan uit te lijnen', () => {
  const css = lees('../public/stijl.css');
  const blok = css.slice(css.indexOf('.topbalk-rij {'), css.indexOf('.topbalk-rij {') + 200);
  assert.match(blok, /align-items:\s*center/);
});

test('het persoonsscherm toont rollen, met een koppel- en ontkoppelmogelijkheid (T11)', () => {
  assert.ok(html.includes('id="persoonrollenlijf"'));
  assert.ok(html.includes('id="persoonrolkeuze"'));
  assert.ok(html.includes('id="persoonrolteam"'));
  assert.ok(html.includes('id="persoonrolkoppelen"'));
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.includes('data-rol-ontkoppelen'));
  assert.ok(bron.includes("api('/api/admin/persoon/rol-koppelen'"));
  assert.ok(bron.includes("api('/api/admin/persoon/rol-ontkoppelen'"));
});

test('een clubbrede rol verbergt het teamveld bij het koppelen van een rol', () => {
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.includes('const CLUBBREDE_ROLLEN = ['));
  assert.ok(bron.includes('toonRolteamveld'));
});

test('ontkoppelen van een rol is enkel zichtbaar bij een handmatige koppeling, en vraagt bevestiging', () => {
  const bron = lees('../public/js/schermen/persoon.js');
  assert.ok(bron.match(/r\.bron === 'club'[\s\S]{0,150}data-rol-ontkoppelen/));
  assert.ok(bron.match(/data-rol-ontkoppelen[\s\S]*?bevestig\(/));
});

test('COACH is een keuzeoptie bij het handmatig koppelen van een rol', () => {
  assert.ok(html.includes('<option value="COACH">Coach</option>'));
});

test('de blokjes-CSS gebruikt neutrale kleuren, geen accentkleur — geen rolbadge', () => {
  const css = lees('../public/stijl.css');
  const blok = css.slice(css.indexOf('.blokjes li {'), css.indexOf('.blokjes li {') + 300);
  assert.ok(!blok.includes('var(--accent)'), 'roosterinformatie, geen rolbadge');
  assert.ok(blok.includes('var(--vlak)') || blok.includes('var(--lijn)'));
});

test('het aanwezigheidsscherm toont een taakblok bij een wedstrijd (T1)', () => {
  assert.ok(html.includes('id="taakblok"'));
  assert.ok(html.includes('id="taaklijf"'));
  assert.ok(html.includes('id="taakmelding"'));
  const bron = lees('../public/js/schermen/aanwezigheid-beheer.js');
  assert.ok(bron.includes('async function toonTaken'));
  assert.ok(bron.includes("api('/api/admin/wedstrijdtaken/toewijzen'"));
});

test('het taakblok blijft weg bij een training en bij een wedstrijd zonder taakslots', () => {
  const bron = lees('../public/js/schermen/aanwezigheid-beheer.js');
  const fn = bron.slice(bron.indexOf('async function toonTaken'));
  assert.match(fn, /soort !== 'wedstrijd'[\s\S]{0,120}hidden = true/);
  assert.match(fn, /!uit\.body\?\.taken\?\.length[\s\S]{0,80}hidden = true/);
});

test('de kandidatenlijst komt van de eigen smalle route, niet van personenZoeken', () => {
  const bron = lees('../public/js/schermen/aanwezigheid-beheer.js');
  assert.ok(bron.includes('/api/admin/wedstrijdtaken/kandidaten'));
  assert.ok(!bron.includes("api('/api/admin/personen')"), 'die route vraagt personen.beheren, wat een coach niet heeft');
});

// --- 0.28.0: Mijn berichten, het bolletje en de mededeling ------------------

const berichtenJs = lees('../public/js/schermen/berichten.js');
const mededelingJs = lees('../public/js/schermen/mededeling-beheer.js');

test('het bolletje staat op de naamknop en gaat rechtstreeks naar Mijn berichten, zonder het menu', () => {
  const ik = html.slice(html.indexOf('id="topbalkik"'), html.indexOf('id="naammenu"'));
  assert.ok(ik.includes('id="berichtenbadge"'));
  assert.match(app, /el\('berichtenbadge'\)\.addEventListener\('click', \(e\) => {\s*e\.stopPropagation\(\);[\s\S]{0,60}toonBerichten\(\)/);
});

test('Mijn berichten staat in het persoonlijke deel van het naammenu', () => {
  const scheiding = html.indexOf('id="naammenu-scheiding"');
  const berichten = html.indexOf('id="naammenu-berichten"');
  assert.ok(berichten > scheiding && berichten < html.indexOf('id="naammenu-voorkeuren"'));
});

test('de teller ververst enkel als het tabblad zichtbaar is, en meteen bij terugkeren', () => {
  assert.match(berichtenJs, /setInterval\(\(\) => {\s*if \(document\.visibilityState === 'visible'\) ververTeller\(\)/);
  assert.match(berichtenJs, /addEventListener\('visibilitychange'/);
});

test('een bericht wordt pas gelezen bij het aantikken, niet bij het openen van de lijst', () => {
  const toon = berichtenJs.slice(berichtenJs.indexOf('export async function toonBerichten'), berichtenJs.indexOf('async function openBericht'));
  assert.ok(!toon.includes('/api/berichten/gelezen'), 'de lijst openen markeert niets');
  const open = berichtenJs.slice(berichtenJs.indexOf('async function openBericht'));
  assert.match(open, /api\('\/api\/berichten\/gelezen', 'POST', { id:/);
});

test('links in een bericht worden klikbaar ná het ontsmetten, en enkel http(s)', async () => {
  const { veilig } = await import('../public/js/hulp.js');
  const bron = berichtenJs.slice(berichtenJs.indexOf('export function metLinks'), berichtenJs.indexOf('function datumTekst'));
  const metLinks = new Function('veilig', `${bron.replace('export ', '')}; return metLinks;`)(veilig);
  const uit = metLinks('Zie https://club.be/a?b=1&c=2 <script>x</script> javascript:alert(1)');
  assert.match(uit, /<a href="https:\/\/club\.be\/a\?b=1&amp;c=2"/);
  assert.ok(!uit.includes('<script>'), 'eigen HTML blijft tekst');
  assert.ok(!/href="javascript/.test(uit));
});

test('de banner zet tekst als tekst, en een link enkel als hij met http(s) begint', () => {
  const uit = mededelingenHtml([
    { id: 2, tekst: '<img src=x>', link: 'https://club.be/?a="b"', link_tekst: '<b>Lees</b>' },
    { id: 1, tekst: 'Twee', link: 'javascript:alert(1)', link_tekst: 'Klik' },
  ]);
  assert.equal(uit.match(/class="mededeling"/g).length, 2);
  assert.ok(!/<img|<b>|javascript:|"b"/.test(uit), uit);
  assert.match(uit, /href="https:\/\/club\.be/);
});

test('een mededeling plaatsen kan pas na de droogloop, en elke wijziging verbergt Plaatsen weer', () => {
  assert.match(html, /id="mededelingplaatsen" hidden/);
  const voor = mededelingJs.slice(mededelingJs.indexOf('export async function bereidMededelingVoor'), mededelingJs.indexOf('export async function plaatsMededeling'));
  assert.ok(!voor.includes('uitvoeren'), 'voorbereiden voert nooit uit');
  assert.match(voor, /el\('mededelingplaatsen'\)\.hidden = false/);
  assert.match(mededelingJs, /addEventListener\('input', \(\) => { el\('mededelingplaatsen'\)\.hidden = true; }\)/);
  assert.match(mededelingJs, /bevestig\('Dit nieuws nu plaatsen\?/);
});

test('de mededeling-beheerroutes en de berichtenroutes lopen via api()', () => {
  for (const bron of [berichtenJs, mededelingJs]) {
    assert.ok(!/fetch\(/.test(bron));
  }
});

// --- 0.29.0: push ------------------------------------------------------------

const meldingenJs = lees('../public/js/schermen/meldingen.js');
const sw = lees('../public/sw.js');

test('manifest en icoon staan er: zonder kan een iPhone geen meldingen krijgen', async () => {
  const { existsSync } = await import('node:fs');
  const manifest = JSON.parse(lees('../public/manifest.json'));
  assert.equal(manifest.display, 'standalone');
  for (const i of manifest.icons) {
    assert.ok(existsSync(new URL(`../public${i.src}`, import.meta.url)), i.src);
  }
  assert.ok(html.includes('<link rel="manifest" href="/manifest.json">'));
  assert.ok(existsSync(new URL('../public/icoon/apple-touch-icon.png', import.meta.url)));
});

test('tikken op een melding opent Mijn berichten: een open venster krijgt een boodschap, anders /?open=berichten', () => {
  assert.match(sw, /postMessage\(\{ type: 'open-berichten' \}\)[\s\S]{0,60}venster\.focus\(\)/);
  assert.match(sw, /openWindow\('\/\?open=berichten'\)/);
  assert.match(app, /get\('open'\) === 'berichten'\) {\s*history\.replaceState[\s\S]{0,60}toonBerichten\(\)/);
  assert.match(app, /luisterNaarServiceWorker\(\{ openBerichten: toonBerichten, nieuwBericht: ververTeller \}\)/);
});

test('de service worker bewaart nooit gegevens: enkel de app zelf (0.88.0)', () => {
  assert.ok(!sw.slice(sw.indexOf('const SET')).includes('/api/'));
});

test('de status komt van het abonnement van dit toestel, niet van de voorkeur in de databank', () => {
  const status = meldingenJs.slice(meldingenJs.indexOf('export async function toonMeldingenstatus'), meldingenJs.indexOf('function volgVoorkeur'));
  assert.match(status, /abonnementVanDitToestel\(\)/);
  assert.ok(!status.includes('kanaal_voorkeur'));
});

test('uitzetten meldt eerst af bij de server, dan pas in de browser', () => {
  const uit = meldingenJs.slice(meldingenJs.indexOf('export async function zetMeldingenUit'));
  assert.ok(uit.indexOf("api('/api/push/afmelden'") < uit.indexOf('abonnement.unsubscribe()'));
});

test('toestemming vragen gebeurt rechtstreeks vanuit de knop, zoals iOS eist', () => {
  assert.match(app, /el\('meldingenaan'\)\.addEventListener\('click', zetMeldingenAan\)/);
  const aan = meldingenJs.slice(meldingenJs.indexOf('export async function zetMeldingenAan'));
  assert.ok(aan.indexOf('Notification.requestPermission()') < aan.indexOf('navigator.serviceWorker.register'),
    'eerst de toestemming, vóór er iets anders gewacht wordt');
});

test('de VAPID-sleutel wordt correct omgezet naar bytes', async () => {
  const bron = meldingenJs.slice(meldingenJs.indexOf('export function sleutelNaarBytes'), meldingenJs.indexOf('/** Is dit toestel ingeschreven'));
  const sleutelNaarBytes = new Function(`${bron.replace('export ', '')}; return sleutelNaarBytes;`)();
  const { maakVapidSleutels, b64urlNaarBytes } = await import('../src/lib/push.js');
  const { publiek } = await maakVapidSleutels();
  assert.deepEqual([...sleutelNaarBytes(publiek)], [...b64urlNaarBytes(publiek)]);
  assert.equal(sleutelNaarBytes(publiek).length, 65);
});

test('de iPhone-uitleg over het beginscherm staat in het scherm', () => {
  assert.match(html, /id="meldingeniphone" hidden>[\s\S]{0,200}Zet op beginscherm/);
});

test('Beheer: de knoppen staan in de volgorde van de delen, zoals de keuzelijst op een telefoon', async () => {
  const { TABBLADEN } = await import('../public/js/navigatie.js');
  const delen = TABBLADEN.filter((t) => t.groep === 'beheer').map((t) => t.deel);
  assert.deepEqual(delen.filter((d, i) => d !== delen[i - 1]), [...new Set(delen)], 'geen deel twee keer');
});
