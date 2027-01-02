#!/usr/bin/env node
// Haalt de Nederlandse teksten uit de code, in de vorm waarin ze op het scherm of
// in een bericht komen (C11, 0.88.0). Een stuk dat pas bij het draaien bekend is,
// wordt {}. test/talen.test.mjs kijkt of elke tekst een vertaling heeft.
//
//   node tools/teksten.mjs            alle teksten, met het bestand
//   node tools/teksten.mjs --nieuw    enkel wat nog geen vertaling heeft

import { readFileSync } from 'node:fs';

const wortel = new URL('../', import.meta.url);
export const lees = (p) => readFileSync(new URL(p, wortel), 'utf8');

/** De tekenreeksen van een stuk JavaScript; `${…}` wordt \0, wat erin staat komt apart. */
export function reeksen(bron) {
  const uit = [];
  let i = 0;
  let vorig = ''; // het laatste teken met betekenis: is een / een deling of een patroon?
  const patroon = () => {
    let vak = false;
    for (i += 1; i < bron.length; i += 1) {
      if (bron[i] === '\\') i += 1;
      else if (bron[i] === '[') vak = true;
      else if (bron[i] === ']') vak = false;
      else if (bron[i] === '/' && !vak) break;
    }
    i += 1;
  };
  function code(eind) {
    let diep = 0;
    while (i < bron.length) {
      const c = bron[i];
      if (c === '/' && bron[i + 1] === '/') { while (i < bron.length && bron[i] !== '\n') i += 1; continue; }
      if (c === '/' && bron[i + 1] === '*') { i = bron.indexOf('*/', i) + 2; continue; }
      if (c === '/' && !/[\w)\]$]/.test(vorig)) { patroon(); vorig = ')'; continue; }
      if (c === "'" || c === '"') { gewoon(c); vorig = ')'; continue; }
      if (c === '`') { sjabloon(); vorig = ')'; continue; }
      if (c === '{') diep += 1;
      if (c === '}') { if (eind && diep === 0) { i += 1; return; } diep -= 1; }
      if (!/\s/.test(c)) vorig = c;
      i += 1;
    }
  }
  function ontsnapt() {
    i += 1;
    const c = bron[i];
    i += 1;
    if (c === 'n') return '\n';
    if (c === '\n') return '';
    if (c === 'u' && bron[i] !== '{') { const u = String.fromCharCode(parseInt(bron.slice(i, i + 4), 16)); i += 4; return u; }
    return c;
  }
  function gewoon(q) {
    const begin = i;
    let t = '';
    i += 1;
    while (i < bron.length && bron[i] !== q) t += bron[i] === '\\' ? ontsnapt() : bron[i++];
    i += 1;
    uit.push({ tekst: t, van: begin, tot: i, voor: bron.slice(Math.max(0, begin - 40), begin) });
  }
  function sjabloon() {
    const begin = i;
    let t = '';
    i += 1;
    while (i < bron.length && bron[i] !== '`') {
      if (bron[i] === '\\') t += ontsnapt();
      else if (bron[i] === '$' && bron[i + 1] === '{') { i += 2; vorig = '{'; code(true); t += '\0'; }
      else t += bron[i++];
    }
    i += 1;
    uit.push({ tekst: t, van: begin, tot: i, voor: bron.slice(Math.max(0, begin - 40), begin) });
  }
  code(false);
  return uit;
}

const TEKENS = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&hellip;': '…', '&ndash;': '–', '&mdash;': '—', '&rsquo;': '’' };

/** Eén stuk tekst als sleutel: witruimte gelijk, en {} waar iets ingevuld wordt. */
export const sleutel = (t) => t.replace(/&\w+;|&#\d+;/g, (e) => TEKENS[e] ?? e).replace(/\0/g, '{}').replace(/(\{\}){2,}/g, '{}').replace(/\s+/g, ' ').trim();

// {}{} is op het scherm één stuk; een spatie ertussen blijft.
const letters = (t) => t.replace(/\{\}/g, '').replace(/[^\p{L}]/gu, '');

/** Tekst en leesbare kenmerken uit HTML (of een sjabloon ervan). */
export function uitHtml(html) {
  const uit = [];
  const schoon = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '');
  for (const m of schoon.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*)"/g)) uit.push(m[1]);
  for (const stuk of schoon.replace(/<[^>]*>/g, '\u0001').split('\u0001')) uit.push(stuk);
  return uit.map(sleutel).filter((t) => letters(t).length > 1);
}

const GEEN_TEKST = /\bAS\b [\w{']|\b(WHERE|EXISTS|CASE|JOIN|SELECT)\b|^\w+\.\w+ |[={]\$|^(SELECT|INSERT|UPDATE|DELETE|WITH|CREATE|AND|WHERE|ORDER|FROM|JOIN|LEFT)\b|^(\.{0,2}\/|https?:|[#.[]\w)|^[a-z0-9_-]+$|^[\w-]+(\.[\w-]+)+$|^[a-z-]+\/[a-z]+|^[A-Z0-9_]+$|=>|\bfunction\b/;

/** 'een' + `twee` is op het scherm één tekst. Staat er iets anders tussen, dan niet. */
function aaneen(lijst, bron) {
  const uit = [];
  for (const r of lijst.sort((a, b) => a.van - b.van)) {
    const vorige = uit.at(-1);
    if (vorige && /^\s*\+\s*$/.test(bron.slice(vorige.tot, r.van))) { vorige.tekst += r.tekst; vorige.tot = r.tot; } else uit.push({ ...r });
  }
  return uit;
}

/** De teksten van één bronbestand. */
export function uitBron(bron) {
  const uit = new Set();
  for (const { tekst, voor } of aaneen(reeksen(bron), bron)) {
    if (/(import|from|querySelector(All)?\(|closest\(|matches\(|classList\.\w+\(|prepare\(|addEventListener\(|getItem\(|logSchrijf\w*\([^)]*|wat: |details: |api\w*\()\s*$/.test(voor)) continue;
    if (/<[a-z/]/i.test(tekst)) { for (const t of uitHtml(tekst)) uit.add(t); continue; }
    for (const r of tekst.split('\n').map(sleutel)) if (letters(r).length > 1 && !GEEN_TEKST.test(r)) uit.add(r);
  }
  return [...uit];
}

/** Het stuk van index.html dat leden, ouders, coaches en officials zien: zonder de schermen van het beheer. */
export function ledenHtml(html) {
  let uit = html.slice(html.indexOf('<body'));
  for (const id of ['tab-cluboverzicht', 'tab-vergoedingen', 'tab-lidgeld', 'tab-cijfers', 'tab-personen', 'tab-rollen', 'tab-logboek', 'tab-configuratie', 'tab-techniek', 'tab-yobeheer', 'tab-zaalbeheer', 'tab-planning', 'tab-berichtenbeheer', 'tab-wedstrijdbeheer', 'testrolscherm', 'persoon', 'persoonnieuw', 'alskeuze']) {
    const van = uit.indexOf(`<section id="${id}"`);
    uit = uit.slice(0, van) + uit.slice(uit.indexOf('</section>', van));
  }
  // Een beheerdeel midden in een scherm voor leden (S40).
  return uit.replace(/<details[^>]* translate="no">[\s\S]*?<\/details>/g, '');
}

/** Waar leden, ouders, coaches en officials hun teksten vandaan krijgen. Het beheer blijft in het Nederlands. */
export const LEDEN = {
  scherm: ['afdruk', 'afspraak', 'antwoord-tekst', 'antwoord', 'api', 'app', 'bevestig', 'contact', 'contactvelden', 'hulp', 'iconen', 'kaart', 'navigatie', 'officials-hulp', 'paneel', 'privacy-tekst', 'privacy', 'vraag',
    ...['aanduidingen', 'aanmelden', 'aanvullen', 'aanwezigheid-beheer', 'activiteiten', 'afwezig', 'agenda-weergave', 'agenda', 'agendalink', 'berichten', 'blijven', 'bondaccount', 'bus', 'wisselschema', 'verloop', 'demo', 'documenten', 'gezin',
      'heenenterug', 'herinner', 'lidgeld', 'lidkaart', 'meelezen', 'melden', 'meldingen', 'mijn-gegevens', 'mijn-ploegen', 'mijn-vergoeding', 'mijnclub', 'nota', 'officials-voorkeuren', 'offline', 'opkomst', 'ploeg-bericht', 'ploeg-spelers', 'vrijespelers',
      'ploeg', 'ploegen', 'regio', 'rondleiding', 'sleutels', 'toestellen', 'toestemming', 'training-wijzigen', 'trainingen', 'vervoer', 'voorkeuren'].map((n) => `schermen/${n}`)].map((n) => `public/js/${n}.js`),
  dienst: ['src/index.js', 'src/demo/poort.js', ...['aanwezigheidregels', 'activiteiten', 'afwezigheid', 'antwoordlink', 'blijven', 'bondlogin', 'coachvergoeding', 'doelgroep', 'drietalig', 'ics', 'inzage', 'klok', 'mailhtml', 'mijnclub', 'namens',
    'opgaveherinnering', 'persoonwijzigen', 'privacy', 'taakregels', 'verwittigen', 'wedstrijdbericht', 'welkom', 'zaalgebruik'].map((n) => `src/lib/${n}.js`),
    ...['autotoewijzing', 'facturatie', 'forfait', 'herinneringen', 'mentor', 'mentor-routes', 'ploegtekort', 'regio', 'routes', 'teksten', 'vrijgeven-periode', 'voorkeuren'].map((n) => `src/officials/${n}.js`),
    ...['aanmeldhulp', 'aanmeldlink', 'aanmeldsms', 'bevestig', 'aanwezigheid-opgave', 'activiteiten', 'afwezigheid', 'agenda', 'agendalink', 'andereclub', 'antwoord', 'appmeldingen', 'berichten', 'blijven', 'bondaccount', 'bus', 'clubvragen', 'passkeys', 'toestellen', 'verloop', 'meelezen', 'mijnclub', 'mijngegevens',
      'oudervraag', 'ploeggenoten', 'push', 'sessie', 'vervoer', 'voorkeuren', 'admin/aanwezigheid-beheer', 'admin/aanwezigheid-overzicht', 'admin/coachvergoeding', 'admin/herinneren', 'admin/ploegbericht',
      'admin/ploeginstellingen', 'admin/rugnummers', 'admin/trainingtoevoegen', 'admin/trainingwijzigen', 'admin/vrijespelers', 'admin/wedstrijden', 'admin/wedstrijdtaken', 'admin/welkom'].map((n) => `src/routes/${n}.js`)],
};
export const ledenTeksten = () => {
  const uit = new Map();
  const bij = (f, l) => { for (const t of l) if (!uit.has(t)) uit.set(t, f); };
  bij('public/index.html', uitHtml(ledenHtml(lees('public/index.html'))));
  for (const p of ['antwoord', 'bevestig', 'privacy']) bij(`public/${p}.html`, uitHtml(lees(`public/${p}.html`).replace(/^[\s\S]*<body/, '<body')));
  for (const f of [...LEDEN.scherm, ...LEDEN.dienst]) bij(f, uitBron(lees(f)));
  return uit;
};
