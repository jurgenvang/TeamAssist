// Het scherm Trainingen plannen (S96, 0.101.0): wat een beheerder ziet en leest.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { balkHtml, dagenVan, kiesHtml, nazienHtml, nodigHtml, ploegenHtml, rasterHtml, seizoenHtml } from '../public/js/schermen/trainingsplan.js';

const kaal = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const blok = (id, over = {}) => ({ id, zaal_id: 'z', weekdag: 2, begin: '18:00', einde: '21:00', terreinen: 2, eigen_terreinen: null, te_vol: false, trainingen: [], vrij: [{ begin: '18:00', einde: '21:00', vrij: 2 }], ...over });
const training = (id, over = {}) => ({ id, soort: 'vast', ploeg: 'A', naam: 'U12 A', onbekend: false, zaal_id: 'z', weekdag: 2, begin: '18:00', einde: '19:30', was: null, van: null, tot: null, ...over });
const beeld = (over = {}) => ({
  seizoen: { code: '2026-27', naam: '2026-2027' }, welk: 'nu', seizoenen: [{ welk: 'nu', naam: '2026-2027' }, { welk: 'volgend', naam: '2027-2028' }], startbaar_vanaf: '2027-05-01', wijzigingen: 0,
  zalen: [{ id: 'z', naam: 'Zaal <A>', terreinen: 2 }], blokken: [blok(1)], buiten: [], trainingen: [], ploegen: [{ sleutel: 'A', naam: 'U12 <A>', aantal: 2, minuten: 90, geplaatst: 0, elders: 0 }], ...over,
});
const straks = (over = {}) => beeld({ welk: 'volgend', seizoen: { code: '2027-28', naam: '2027-2028' }, ...over });

test('het is altijd duidelijk welk seizoen je invult', () => {
  assert.equal(kaal(seizoenHtml(beeld())), '2026-2027 loopt nu 2027-2028 voorbereiding');
  assert.match(seizoenHtml(straks()), /data-seizoen="volgend" aria-pressed="true"/);
  assert.equal(kaal(balkHtml(beeld())), 'Seizoen 2026-2027. Wat hier staat, geldt nu.');
  assert.match(kaal(balkHtml(beeld({ wijzigingen: 1 }))), /1 wijziging, nog niet toegepast\. Leden zien ze nog niet\. Nakijken en toepassen/);
  assert.match(kaal(ploegenHtml(straks())), /^Nog te plaatsen in 2027-2028/);
});

test('een voorbereiding toepassen kan niet: er is geen knop, en er staat vanaf wanneer', () => {
  const html = balkHtml(straks({ wijzigingen: 5 }));
  assert.match(kaal(html), /^Je bereidt 2027-2028 voor\. Leden zien hier niets van\. .* vanaf za 1 mei 2027\.$/);
  assert.doesNotMatch(html, /<button/);
});

test('één blokje per training die nog mist, en ploegnamen zijn ontsmet', () => {
  const html = ploegenHtml(beeld());
  assert.equal(html.match(/data-ploeg="A"/g).length, 2);
  assert.match(html, /<b>U12 &lt;A&gt;<\/b>/);
  assert.doesNotMatch(html + rasterHtml(beeld(), { kies: { ploeg: 'A' } }) + nodigHtml(beeld()) + kiesHtml(beeld(), { ploeg: 'A' }), /<A>/);
  assert.match(kaal(ploegenHtml(beeld({ ploegen: [{ sleutel: 'A', naam: 'U12 A', aantal: 2, minuten: 90, geplaatst: 3 }] }))), /Elke ploeg heeft al haar trainingen/);
});

test('een blok zegt wie er staat, wat vrij is, en of het te vol is', () => {
  assert.match(kaal(rasterHtml(beeld())), /Zaal &lt;A&gt; 18:00-21:00 2 terreinen 2 terreinen vrij/);
  const vol = beeld({ trainingen: [training('r1'), training('n1', { naam: 'U14 A', soort: 'nieuw' })], blokken: [blok(1, { trainingen: ['r1', 'n1'], terreinen: 1, vrij: [], te_vol: true })] });
  assert.match(kaal(rasterHtml(vol)), /U12 A 18:00-19:30 U14 A 18:00-19:30 nieuw te veel ploegen/);
  assert.match(rasterHtml(vol), /planblok tevol/);
  const deels = beeld({ trainingen: [training('r1')], blokken: [blok(1, { trainingen: ['r1'], vrij: [{ begin: '18:00', einde: '19:30', vrij: 1 }, { begin: '19:30', einde: '21:00', vrij: 2 }] })] });
  assert.match(kaal(rasterHtml(deels)), /vrij 18:00-19:30, 19:30-21:00 \(2\)/);
  const los = beeld({ blokken: [], buiten: ['r1'], trainingen: [training('r1')] });
  assert.match(kaal(rasterHtml({ ...los, blokken: [blok(1, { weekdag: 3 })] })), /buiten de zaaluren U12 A/, 'een training buiten elk blok verdwijnt niet uit beeld');
});

test('met een ploeg in de hand krijgt elk blok een knop, die zegt wat ze doet', () => {
  assert.doesNotMatch(rasterHtml(beeld()), /data-hier/);
  assert.match(rasterHtml(beeld(), { kies: { ploeg: 'A' } }), /data-hier="1" aria-label="U12 &lt;A&gt; hier zetten: dinsdag 18:00-21:00, Zaal &lt;A&gt;"/);
  const b = beeld({ trainingen: [training('n2', { soort: 'verplaatst', weekdag: 4, was: { zaal_id: 'z', weekdag: 2, begin: '18:00', einde: '19:30' } })] });
  assert.match(kaal(kiesHtml(b, { training: 'n2' })), /U12 A , donderdag 18:00-19:30, Zaal &lt;A&gt;\. Nu nog dinsdag 18:00-19:30.*Ander uur Weghalen Annuleren/);
  assert.match(kiesHtml(b, { training: 'n2' }, true), /value="18:00"/);
});

test('zaaluren wijzigen kan enkel voor volgend seizoen, en dan op elke weekdag', () => {
  assert.doesNotMatch(rasterHtml(beeld()), /data-blokwijzig|data-bloknieuw/);
  assert.deepEqual(dagenVan(beeld()), [2]);
  assert.deepEqual(dagenVan(straks({ blokken: [blok(1, { weekdag: 6 })] })), [1, 2, 3, 4, 5, 6]);
  assert.match(rasterHtml(straks()), /data-blokwijzig="1"/);
  assert.match(rasterHtml(straks(), { blok: { id: 1, zaal: 'z', dag: 2 } }), /<form[^>]*data-blokformulier="1"/);
});

test('een duur die niet in de lijst staat, blijft staan', () => {
  assert.match(nodigHtml(beeld({ ploegen: [{ sleutel: 'A', naam: 'A', aantal: 2, minuten: 100, geplaatst: 1, elders: 1 }] })), /<option value="100" selected>1 u 40</);
});

test('het nakijken noemt het seizoen op de knop, en zegt wat er met de oude trainingen gebeurt', () => {
  const html = nazienHtml({ seizoen: '2026-2027', van: '2026-09-07', regels: [{ ploeg: 'U12 A', wat: 'verplaatst', naar: 'donderdag 18:00', was: 'dinsdag 18:00', van: '2026-09-07' }, { ploeg: 'U14 A', wat: 'stopt', was: 'maandag 18:00', van: '2026-09-07' }],
    trainingen: 30, gesloten: 0, vervallen: 1, afgelast: 2, behouden: 0, te_vol: ['dinsdag'], over: [], te_weinig: [{ ploeg: 'U14 A', nog: 1 }] }, '2026-09-07');
  assert.match(kaal(html), /U12 A donderdag 18:00 nu dinsdag 18:00 U14 A stopt op maandag 18:00 30 trainingen komen in de agenda's\. 1 training op het oude uur verdwijnt\. 2 trainingen worden afgelast/);
  assert.match(kaal(html), /Te veel ploegen samen op: dinsdag\. Nog niet alles geplaatst: U14 A \(1\)\. Er vertrekt geen bericht/);
  assert.match(html, />Toepassen op 2026-2027</);
});

test('het seizoen staat voor iedereen naast de clubnaam, en nooit erin (S97)', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /<span id="clubnaam"[^>]*><\/span><span id="topbalkseizoen" class="merk-seizoen" hidden><\/span>/);
  assert.match(readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8'), /el\('topbalkseizoen'\)\.textContent = gegevens\.seizoen\.naam/);
});
