// De topbalk op een telefoon, de documenten en de kopieerknop (0.54.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOCUMENTEN, documentenHtml, eigenGroepen, geldig } from '../public/js/schermen/documenten.js';

const lees = (pad) => readFileSync(new URL(`../public/${pad}`, import.meta.url), 'utf8');
const html = lees('index.html');

test('op een telefoon geen logo in de topbalk, en die regel staat na de gewone', () => {
  const css = lees('stijl.css');
  const gewoon = css.indexOf('.topbalk-logo { height');
  const smal = css.search(/@media \(max-width: 30rem\) \{ \.topbalk-logo \{ display: none; \} \}/);
  assert.ok(gewoon > 0 && smal > gewoon);
});

test('de lange agendalink breekt af in plaats van het paneel opzij te schuiven', () => {
  assert.match(lees('stijl.css'), /#agendalinktekst, #allesagendatekst \{ overflow-wrap: anywhere; \}/);
});

test('documenten: elke link is https, bij de bond of FIBA, en opent apart', () => {
  const alle = DOCUMENTEN.flatMap((g) => g.items);
  assert.deepEqual(alle.map((d) => d.naam).slice(0, 3), ['Spelregels U10', 'Spelregels U12', 'Spelregels U14']);
  assert.equal(new Set(alle.map((d) => d.url)).size, alle.length);
  for (const d of alle) {
    const { protocol, hostname } = new URL(d.url);
    assert.equal(protocol, 'https:', d.naam);
    assert.ok(['www.basketbal.vlaanderen', 'assets.fiba.basketball'].includes(hostname), d.naam);
  }
  const uit = documentenHtml();
  assert.equal([...uit.matchAll(/target="_blank" rel="noopener noreferrer"/g)].length, alle.length);
  assert.ok(uit.includes('actions/asset-count/count&amp;id=397231'), 'de & hoort ontsmet te zijn');
});

test('documenten: de spelregels van een voorbij seizoen vallen weg, de bibliotheek van de bond blijft', () => {
  const namen = (dag) => geldig(DOCUMENTEN, dag).map((g) => g.groep);
  assert.ok(namen('2027-08-31').includes('Spelregels minibasketbal'));
  assert.deepEqual(namen('2027-09-01'), ['FIBA', 'Basketbal Vlaanderen']);
  assert.ok(DOCUMENTEN.every((g) => !/\d{4}-\d{4}/.test(g.groep)), 'geen seizoen in een titel');
});

test('documenten: de eigen links van de club, met die van de begeleiding apart', () => {
  const g = eigenGroepen([
    { naam: 'Huisreglement <b>', url: 'https://club.be/h.pdf', uitleg: '', voor: 'iedereen' },
    { naam: 'Leerlijn', url: 'https://club.be/l.pdf', uitleg: 'U8 tot U14', voor: 'begeleiding' },
  ]);
  assert.deepEqual(g.map((x) => [x.groep, x.items.length]), [['Van de club', 1], ['Voor coaches en ploegverantwoordelijken', 1]]);
  const uit = documentenHtml(g);
  assert.match(uit, /translate="no"><strong>Huisreglement &lt;b&gt;<\/strong><\/a>/);
  assert.match(uit, /U8 tot U14/);
  assert.deepEqual(eigenGroepen([]), []);
});

test('documenten: voor iedereen in het naammenu, in een paneel', () => {
  assert.match(html, /<button type="button" role="menuitem" id="naammenu-documenten">Documenten<\/button>/);
  assert.match(html, /<section id="documentenscherm" class="paneel"[^>]*hidden>/);
  assert.match(lees('js/app.js'), /el\('naammenu-documenten'\)\.addEventListener\('click', \(\) => \{\s*sluitNaammenu\(\);\s*uitMenu\(\(m\) => m\.toonDocumenten\(\)\);/);
});

/** Net genoeg pagina om het scherm van de official te laten werken. */
async function metPagina(klembord, doe) {
  const vakken = new Map();
  const vak = (id) => {
    if (!vakken.has(id)) vakken.set(id, { id, hidden: true, classList: { toggle(k, aan) { this[k] = aan; } }, addEventListener(s, f) { this.klik = f; } });
    return vakken.get(id);
  };
  const oud = {};
  const geselecteerd = [];
  const nep = {
    document: { getElementById: vak },
    location: { origin: 'https://x.be' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { clipboard: { writeText: klembord } },
    getSelection: () => ({ selectAllChildren: (e) => geselecteerd.push(e.id) }),
    fetch: async () => new Response('{"pad":"/api/kalender/abc.ics"}', { headers: { 'content-type': 'application/json' } }),
  };
  for (const [k, v] of Object.entries(nep)) {
    oud[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  try {
    const { koppelOfficialsVoorkeuren } = await import('../public/js/schermen/officials-voorkeuren.js');
    koppelOfficialsVoorkeuren();
    await doe(vak, geselecteerd);
  } finally {
    for (const k of Object.keys(nep)) {
      if (oud[k]) Object.defineProperty(globalThis, k, oud[k]);
      else delete globalThis[k];
    }
  }
}

test('de kopieerknop doet het na een geweigerde eerste poging (Safari), rechtstreeks uit de tik', async () => {
  const pogingen = [];
  await metPagina(
    async (t) => { pogingen.push(t); if (pogingen.length === 1) throw new Error('NotAllowedError'); },
    async (vak) => {
      await vak('agendalinkknop').klik();
      assert.equal(vak('agendalink').hidden, false, 'de link staat er');
      assert.equal(vak('officialsvoorkeurenmelding').textContent, undefined, 'geen foutmelding over iets wat je niet vroeg');
      const bezig = vak('agendalinkkopieer').klik();
      assert.equal(pogingen.length, 2, 'meteen, zonder eerst op iets te wachten');
      await bezig;
      assert.match(vak('officialsvoorkeurenmelding').textContent, /klembord/);
    }
  );
  assert.deepEqual(pogingen, Array(2).fill('https://x.be/api/kalender/abc.ics'));
});

test('lukt kopiëren helemaal niet, dan staat de link geselecteerd', async () => {
  await metPagina(async () => { throw new Error('nee'); }, async (vak, geselecteerd) => {
    await vak('agendalinkknop').klik();
    assert.deepEqual(geselecteerd, []);
    await vak('agendalinkkopieer').klik();
    assert.deepEqual(geselecteerd, ['agendalinktekst']);
    assert.match(vak('officialsvoorkeurenmelding').textContent, /geselecteerd/);
  });
});
