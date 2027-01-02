// Mijn voorkeuren in delen, en de instellingen van de club met leesbare namen
// (0.60.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bouwRechten } from '../src/lib/rechten.js';
import { maakDb } from './d1.mjs';
import { INSTELBAAR, instellingenTonen } from '../src/routes/admin/instellingen.js';

const ADMINRECHTEN = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });

const lees = (pad) => readFileSync(new URL(pad, import.meta.url), 'utf8');
const html = lees('../public/index.html');

test('elke instelling heeft een groep en een naam, en elke keuze een naam', () => {
  const groepen = [];
  for (const [sleutel, def] of Object.entries(INSTELBAAR)) {
    assert.ok(def.naam && !/_/.test(def.naam), `${sleutel} heeft geen leesbare naam`);
    assert.ok(def.groep, sleutel);
    if (def.keuzes) assert.equal(def.namen.length, def.keuzes.length, sleutel);
    if (groepen.at(-1) !== def.groep) groepen.push(def.groep);
  }
  assert.equal(new Set(groepen).size, groepen.length, 'een groep staat op één plaats, anders komt haar titel twee keer');
  // Een verwisselde naam zou berichten naar de leden sturen terwijl er 'testadres' staat.
  const { keuzes, namen } = INSTELBAAR.bericht_modus;
  assert.deepEqual(Object.fromEntries(keuzes.map((k, i) => [k, namen[i]])), { uit: 'Niemand', omleiden: 'Enkel het testadres', normaal: 'De leden zelf' });
});

test('het scherm toont de namen, bewaart de sleutels en ontsmet wat iemand invulde', async () => {
  const { instellingenHtml } = await import('../public/js/schermen/instellingen.js');
  const db = maakDb();
  db._sqlite.exec(`UPDATE instellingen SET waarde = '"><script>x</script>' WHERE sleutel = 'clubnaam';
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('officials_automatisch', '1')`);
  const { instellingen } = await (await instellingenTonen({ db, rechten: ADMINRECHTEN })).json();
  const uit = instellingenHtml(instellingen);
  const tekst = uit.replace(/<[^>]*>/g, ' ');
  for (const sleutel of Object.keys(INSTELBAAR)) {
    assert.ok(uit.includes(`data-sleutel="${sleutel}"`) || uit.includes(`data-dagmaand="${sleutel}"`), sleutel);
    assert.ok(!tekst.includes(sleutel), `${sleutel} staat als tekst op het scherm`);
  }
  assert.match(uit, /<option value="omleiden" selected>Enkel het testadres<\/option>/);
  assert.match(uit, /data-sleutel="officials_automatisch" checked>/);
  assert.doesNotMatch(uit, /data-sleutel="testrol_toegelaten" checked/);
  assert.ok(!uit.includes('<script>'));
  assert.deepEqual([...uit.matchAll(/<h3>([^<]*)</g)].map((m) => m[1]), ['Club', 'Berichten', 'Codes per sms', 'Basketbal Vlaanderen', 'Bewaren', 'Privacy', 'Officials', 'Huisstijl', 'Uitproberen']);
  assert.equal((uit.match(/data-wiskleur/g) ?? []).length, 2);
  // Een knop binnen een label krijgt de tik op de naam: dan wist je de kleur per ongeluk.
  for (const [label] of uit.matchAll(/<label[\s\S]*?<\/label>/g)) assert.ok(!label.includes('<button'));
});

test('Mijn voorkeuren staat in delen, met Berichten open', () => {
  const s = html.slice(html.indexOf('<section id="voorkeuren"'), html.indexOf('</section>', html.indexOf('<section id="voorkeuren"')));
  assert.deepEqual([...s.matchAll(/<summary>([^<]*)</g)].map((m) => m[1]),
    ['Berichten', 'Heen en terug naar de training', 'Aanmelden met Face ID of vingerafdruk', 'Mijn agenda in je eigen agenda-app', 'Als official', 'Mijn club', 'Taal, uiterlijk en tabbladen', 'Aanmelden als iemand anders']);
  assert.equal((s.match(/<details[^>]* open/g) ?? []).length, 1);
  // Wat enkel voor sommigen is, blijft dicht tot de app weet dat het mag.
  for (const id of ['officialsvoorkeuren', 'alsblok', 'heenterugdeel']) assert.match(s, new RegExp(`<details[^>]* id="${id}"[^>]* hidden>`));
});

globalThis.history ??= { state: null, pushState() {}, replaceState() {} };
test('kiezen is bewaren; lukt het niet, dan springt de keuze terug', async () => {
  const vak = () => ({ value: '', hidden: true, textContent: '', classList: { toggle() {} }, doe: {}, addEventListener(s, f) { this.doe[s] = f; } });
  const vakken = {};
  const kleur = { dataset: {} };
  const opslag = {};
  globalThis.localStorage = { getItem: (k) => opslag[k] ?? null, setItem: (k, v) => { opslag[k] = v; } };
  globalThis.document = {
    querySelector: () => null, documentElement: kleur, getElementById: (id) => (vakken[id] ??= vak()), querySelectorAll: () => [],
    body: { classList: { add() {}, remove() {} } }, addEventListener() {},
  };
  const verstuurd = [];
  let status = 200;
  const echt = globalThis.fetch;
  globalThis.fetch = async (pad, opties = {}) => {
    if (pad === '/api/mij/voorkeuren') verstuurd.push(JSON.parse(opties.body));
    if (pad === '/api/sessie/vernieuw') return new Response('{"access_token":"t"}');
    return new Response(JSON.stringify(status === 200 ? {} : { fout: 'nee' }), { status: pad === '/api/mij/voorkeuren' ? status : 404 });
  };
  try {
    const { toonVoorkeuren, koppelVoorkeuren } = await import('../public/js/schermen/voorkeuren.js');
    const persoon = { donkere_modus: 'licht', kanaal_voorkeur: 'mail' };
    koppelVoorkeuren();
    toonVoorkeuren(persoon);
    assert.equal(vakken.voorkeurkanaal.value, 'mail');
    vakken.voorkeurkanaal.value = 'beide';
    await vakken.voorkeurkanaal.doe.change();
    assert.deepEqual(verstuurd, [{ kanaal_voorkeur: 'beide' }], 'enkel wat er wijzigde');
    assert.equal(vakken.voorkeurkanaalmelding.textContent, 'Bewaard.');
    toonVoorkeuren(persoon);
    assert.equal(vakken.voorkeurkanaal.value, 'beide', 'na heropenen staat de nieuwe keuze er');
    assert.equal(vakken.voorkeurkanaalmelding.hidden, true);

    status = 500;
    vakken.voorkeurmodus.value = 'donker';
    await vakken.voorkeurmodus.doe.change();
    assert.equal(vakken.voorkeurmodus.value, 'licht');
    assert.match(vakken.voorkeurmodusmelding.textContent, /lukte niet/);
    assert.equal(kleur.dataset.modus, undefined, 'het scherm verandert niet');
    status = 200;
    vakken.voorkeurmodus.value = 'donker';
    await vakken.voorkeurmodus.doe.change();
    assert.equal(kleur.dataset.modus, 'donker');
    assert.deepEqual(Object.values(opslag), ['donker']);

    // De taal staat ook in de kopbalk (S99, 0.102.0): twee plaatsen, één keuze.
    const { toonTaalInBalk } = await import('../public/js/schermen/voorkeuren.js');
    toonTaalInBalk(persoon, true);
    assert.deepEqual([vakken.topbalktaal.hidden, vakken.topbalktaalkort.textContent], [false, 'NL']);
    status = 500;
    vakken.topbalktaalkeuze.value = 'fr';
    await vakken.topbalktaalkeuze.doe.change();
    assert.deepEqual([vakken.topbalktaalkeuze.value, vakken.topbalktaalkort.textContent], ['nl', 'NL'], 'niet bewaard, dan springt ze terug');
    status = 200;
    verstuurd.length = 0;
    vakken.topbalktaalkeuze.value = 'fr';
    await vakken.topbalktaalkeuze.doe.change().catch(() => {}); // de woordenlijst tekenen vraagt een echte pagina
    assert.deepEqual(verstuurd, [{ taal: 'fr' }]);
    assert.deepEqual([vakken.topbalktaalkort.textContent, vakken.voorkeurtaal.value], ['FR', 'fr']);
    toonTaalInBalk(persoon, false);
    assert.equal(vakken.topbalktaal.hidden, true, 'niet voor wie als iemand anders werkt');
  } finally {
    globalThis.fetch = echt;
  }
});
