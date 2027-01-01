// Het bankbestand (C67, 0.104.0): CODA en CAMT.053 lezen, en koppelen aan de leden.
//
// Alle voorbeelden zijn zelf gemaakt volgens de beschrijving van de velden: geen echt bestand,
// geen echte naam en geen echte rekening.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alsTekst, kenmerkVan, koppel, leesBankbestand } from '../public/js/bankbestand.js';
import { mededeling } from '../src/lib/lidgeld.js';
import { alsCsv, bankHtml, bedragenHtml, gefilterd, kandidaten, lijstHtml, tegelsHtml } from '../public/js/schermen/lidgeld-beheer.js';

const cijfers = (id) => mededeling(id).replace(/\D/g, '');

/** Een regel van 128 tekens: [positie vanaf 1, tekst]. */
const regel = (...delen) => { const r = Array(128).fill(' '); for (const [pos, t] of delen) [...t].forEach((c, i) => { r[pos - 1 + i] = c; }); return r.join(''); };
const bedrag = (cent) => String(cent * 10).padStart(15, '0');
const kop = [regel([1, '0000'], [6, '020127'], [12, '72505']), regel([1, '12'], [3, '001'], [6, 'BE68539007547034                  EUR'], [43, '0'], [44, bedrag(0)], [59, '010127'])];
const beweging = ({ nr = 1, detail = 0, cent, af = false, soort = '0', dag = '020127', gestructureerd = null, vrij = '', ref = `REF${nr}` }) =>
  regel([1, '21'], [3, String(nr).padStart(4, '0')], [7, String(detail).padStart(4, '0')], [11, ref], [32, af ? '1' : '0'], [33, bedrag(cent)], [48, dag], [54, `${soort}0150000`], [62, gestructureerd ? '1' : '0'], [63, gestructureerd ? `101${gestructureerd}` : vrij], [116, dag]);
const wie = (nr, naam, rest = '') => regel([1, '23'], [3, String(nr).padStart(4, '0')], [7, '0000'], [11, 'BE71096123456769'], [48, naam], [83, rest]);
const coda = (...regels) => [...kop, ...regels, regel([1, '8001']), regel([1, '9'])].join('\r\n');

test('CODA: bedrag, dag, naam en gestructureerde mededeling', () => {
  const uit = leesBankbestand(coda(beweging({ cent: 25005, gestructureerd: cijfers(7) }), wie(1, 'Oma Voorbeeld')));
  assert.equal(uit.soort, 'CODA');
  const [s, ...rest] = uit.stortingen;
  assert.deepEqual(rest, []);
  assert.deepEqual([s.cent, s.datum, s.naam, s.nummers], [25005, '2027-01-02', 'Oma Voorbeeld', [cijfers(7)]]);
});

test('CODA: wat van de rekening gaat, telt niet', () => {
  assert.deepEqual(leesBankbestand(coda(beweging({ cent: 25000, af: true, gestructureerd: cijfers(7) }))).stortingen, []);
});

test('CODA: een mededeling als gewone tekst, ook gesplitst over twee regels', () => {
  const m = mededeling(7);
  const vrij = `lidgeld Kim ${m}`.padStart(63); // 53 tekens op de eerste regel, de rest op de volgende
  const uit = leesBankbestand(coda(beweging({ cent: 100, vrij: vrij.slice(0, 53) }), regel([1, '22'], [3, '0001'], [7, '0000'], [11, vrij.slice(53)])));
  assert.deepEqual(uit.stortingen[0].nummers, [cijfers(7)]);
});

test('CODA: een totaal met daaronder elke storting apart telt niet dubbel', () => {
  const uit = leesBankbestand(coda(
    beweging({ nr: 3, cent: 30000, soort: '1' }), beweging({ nr: 3, detail: 1, cent: 10000, soort: '5', gestructureerd: cijfers(1) }), beweging({ nr: 3, detail: 2, cent: 20000, soort: '5', gestructureerd: cijfers(2) })));
  assert.deepEqual(uit.stortingen.map((s) => s.cent), [10000, 20000]);
  assert.deepEqual(leesBankbestand(coda(beweging({ nr: 3, cent: 30000, soort: '1' }))).stortingen.map((s) => s.cent), [30000], 'zonder detail telt het totaal');
});

test('CODA: twee afschriften in één bestand, elk opnieuw genummerd', () => {
  const uit = leesBankbestand(`${coda(beweging({ cent: 100, soort: '1' }))}\r\n${coda(beweging({ cent: 200, soort: '5' }))}`);
  assert.deepEqual(uit.stortingen.map((s) => s.cent), [100, 200]);
});

const camt = (ntry, { ruimte = '', soort = 'BkToCstmrStmt', deel = 'Stmt' } = {}) => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02"><${soort}><GrpHdr><MsgId>1</MsgId></GrpHdr><${deel}><Acct><Id><IBAN>BE68539007547034</IBAN></Id></Acct>${ntry}</${deel}></${soort}></Document>`;
  return ruimte ? xml.replace(/<(\/?)([A-Z]\w*)/g, `<$1${ruimte}:$2`) : xml;
};
const tx = (o = {}) => `<TxDtls><Refs><AcctSvcrRef>${o.ref ?? 'R1'}</AcctSvcrRef></Refs>${o.amt ? `<Amt Ccy="EUR">${o.amt}</Amt>` : ''}<RltdPties><Dbtr><Nm>${o.naam ?? 'Oma &amp; Opa'}</Nm></Dbtr></RltdPties><RmtInf>${o.strd ? `<Strd><CdtrRefInf><Tp><CdOrPrtry><Cd>SCOR</Cd></CdOrPrtry></Tp><Ref>${o.strd}</Ref></CdtrRefInf></Strd>` : ''}${o.ustrd ? `<Ustrd>${o.ustrd}</Ustrd>` : ''}</RmtInf></TxDtls>`;
const ntry = ({ amt = '250.05', kant = 'CRDT', sts = 'BOOK', munt = 'EUR', dtls = tx({ strd: cijfers(7) }), extra = '' } = {}) =>
  `<Ntry><Amt Ccy="${munt}">${amt}</Amt><CdtDbtInd>${kant}</CdtDbtInd>${extra}<Sts>${sts}</Sts><BookgDt><Dt>2027-01-02</Dt></BookgDt><NtryDtls>${dtls}</NtryDtls></Ntry>`;

test('CAMT.053: bedrag, dag, naam en mededeling, met en zonder naamruimte, en de nieuwe schrijfwijze van de stand', () => {
  for (const xml of [camt(ntry()), camt(ntry(), { ruimte: 'ns2' }), camt(ntry({ sts: '<Cd>BOOK</Cd>' })), camt(ntry(), { soort: 'BkToCstmrAcctRpt', deel: 'Rpt' })]) {
    const uit = leesBankbestand(xml);
    assert.equal(uit.soort, 'CAMT');
    assert.deepEqual(uit.stortingen.map((s) => [s.cent, s.datum, s.naam, s.nummers]), [[25005, '2027-01-02', 'Oma & Opa', [cijfers(7)]]]);
  }
});

test('CAMT.053: niet geboekt, van de rekening af, teruggedraaid of een andere munt telt niet', () => {
  for (const o of [{ sts: 'PDNG' }, { kant: 'DBIT' }, { extra: '<RvslInd>true</RvslInd>' }, { munt: 'USD' }]) assert.deepEqual(leesBankbestand(camt(ntry(o))).stortingen, [], JSON.stringify(o));
});

test('CAMT.053: een bundel telt elke storting apart, een bundel zonder bedragen niet', () => {
  const twee = (a, b) => camt(ntry({ amt: '300.00', dtls: tx({ ref: 'A', amt: a, strd: cijfers(1) }) + tx({ ref: 'B', amt: b, ustrd: `voor ${mededeling(2)}` }) }));
  assert.deepEqual(leesBankbestand(twee('100.00', '200.00')).stortingen.map((s) => [s.cent, s.nummers[0]]), [[10000, cijfers(1)], [20000, cijfers(2)]]);
  assert.deepEqual(leesBankbestand(twee('', '')).stortingen, [], 'anders telde elk het hele bedrag');
});

test('iets anders dan een bankbestand geeft null, ook een CSV, een PDF of niets', () => {
  for (const t of ['', 'Datum;Bedrag\n1/1/2027;250', '%PDF-1.7', '<html><body>x</body></html>', '0000']) assert.equal(leesBankbestand(t), null, t);
});

test('oude westerse tekens van een bank worden juist gelezen', () => {
  assert.equal(alsTekst(new Uint8Array([0x52, 0x65, 0x6e, 0xe9])), 'René');
  assert.equal(alsTekst(new TextEncoder().encode('René')), 'René');
});

test('twaalf cijfers in een langer nummer zijn geen mededeling', () => {
  const uit = leesBankbestand(coda(beweging({ cent: 100, vrij: `9${cijfers(7)}` })));
  assert.deepEqual(uit.stortingen[0].nummers, []);
});

const met = async (stortingen) => Promise.all(stortingen.map(async (s) => ({ ...s, kenmerk: await kenmerkVan(s.sleutel) })));
const lid = (id, o = {}) => ({ id, naam: `Lid ${id}`, voornaam: 'Lid', achternaam: String(id), ploegen: 'U14 A', mededeling: mededeling(id), bedrag_cent: 25000, betaald_cent: 0, status: 'open', betalingen: [], ziet: 'ouder', ...o });

test('hetzelfde bestand nog eens: niets telt opnieuw, maar twee gelijke stortingen op één dag tellen allebei', async () => {
  const bestand = coda(beweging({ nr: 1, ref: 'ZELFDE', cent: 5000, gestructureerd: cijfers(7) }), beweging({ nr: 2, ref: 'ZELFDE', cent: 5000, gestructureerd: cijfers(7) }));
  const eerst = await met(leesBankbestand(bestand).stortingen);
  assert.equal(new Set(eerst.map((s) => s.kenmerk)).size, 2);
  assert.ok(eerst.every((s) => /^[0-9a-f]{32}$/.test(s.kenmerk)));
  const daarna = koppel(await met(leesBankbestand(bestand).stortingen), [lid(7, { betalingen: eerst.map((s) => ({ kenmerk: s.kenmerk })), betaald_cent: 10000 })]);
  assert.deepEqual([daarna.alVerwerkt, daarna.nieuw.length, daarna.onbekend.length], [2, 0, 0]);
});

test('koppelen: herkend, al betaald, en niet herkend', async () => {
  const s = (id, cent, sleutel) => ({ cent, datum: '2027-01-02', naam: 'X', tekst: '', nummers: [cijfers(id)], sleutel });
  const uit = koppel(await met([s(1, 25000, 'a'), s(1, 25000, 'b'), s(2, 25000, 'c'), s(99, 25000, 'd')]), [lid(1), lid(2, { betaald_cent: 25000 })]);
  assert.deepEqual([uit.nieuw.map((x) => x.lid.id), uit.volledig.map((x) => x.lid.id), uit.onbekend.length], [[1], [1, 2], 1]);
});

test('het voorbeeld zegt wat er gebeurt voor er iets gebeurt, en vinkt niets aan dat al betaald was', () => {
  const s = { cent: 20000, datum: '2027-01-02', naam: 'Oma <i>', tekst: '', nummers: [], lid: lid(1) };
  const html = bankHtml({ soort: 'CODA', totaal: 3, nieuw: [{ ...s, vink: true }], volledig: [{ ...s, lid: lid(2), vink: false }], alVerwerkt: 1, onbekend: [s] });
  assert.match(html, /Er is nog niets bewaard/);
  assert.match(html, /1 storting verwerken, samen € 200,00/);
  assert.match(html, /er staat € 250,00 open/);
  assert.match(html, /1 storting was al eerder verwerkt/);
  assert.match(html, /data-storting="volledig-0">/);
  assert.match(html, /data-storting="nieuw-0" checked>/);
  assert.ok(html.includes('Oma &lt;i&gt;') && !html.includes('<i>'));
});

test('van wie is deze storting: wie in de tekst staat, komt eerst', () => {
  const leden = [lid(1, { voornaam: 'An', achternaam: 'Aa' }), lid(2, { voornaam: 'Kim', achternaam: 'De Börg' }), lid(3, { voornaam: 'Kim', achternaam: 'Zz' })];
  assert.deepEqual(kandidaten({ naam: 'Oma', tekst: 'lidgeld Kim de Borg' }, leden).map(({ l }) => l.id), [2, 3, 1]);
  assert.equal(kandidaten({ naam: 'Oma', tekst: 'voor de club' }, leden)[0].p, 0, 'niemand herkend: dan moet de beheerder zelf kiezen');
});

test('de lijst filtert op stand, ploeg en naam, en telt wat er nog moet komen', () => {
  const leden = [lid(1, { naam: 'Zoë Één' }), lid(2, { ploegen: 'U14 A, U16 B', status: 'betaald', betaald_cent: 25000 }), lid(3, { status: 'deels', betaald_cent: 10000 })];
  const ids = (k) => gefilterd(leden, { status: '', ploeg: '', zoek: '', ...k }).map((l) => l.id);
  assert.deepEqual([ids({}), ids({ status: 'deels' }), ids({ ploeg: 'U16 B' }), ids({ zoek: 'zoe een' }), ids({ zoek: mededeling(2) })], [[1, 2, 3], [3], [2], [1], [2]]);
  const t = tegelsHtml(leden, '');
  assert.match(t, /Ontvangen: <strong>€ 350,00/);
  assert.match(t, /Nog te ontvangen: <strong>€ 400,00/);
  assert.match(lijstHtml(leden, '2027-01-02'), /data-kies="1"[\s\S]*data-kies="3"/);
  assert.doesNotMatch(lijstHtml(leden, '2027-01-02'), /data-kies="2"/, 'wie alles betaalde, is niet te kiezen');
  assert.match(bedragenHtml([{ guid: 'T1', naam: 'U14 <A>', bedrag_cent: null, spelers: 1 }]), /U14 &lt;A&gt;[\s\S]*1 speler<[\s\S]*value=""/);
});

test('de CSV: Excel voert niets uit, en de mededeling blijft leesbaar', () => {
  const csv = alsCsv([lid(1, { voornaam: '=1+1', achternaam: 'A;B', betalingen: [{ datum: '2027-01-02' }] })]);
  assert.ok(csv.startsWith('\uFEFFAchternaam;Voornaam;'));
  assert.ok(csv.includes(`"A;B";'=1+1;U14 A;250,00;0,00;open;02/01/2027;${mededeling(1).replace(/\+/g, '')}`), csv);
});

test('het bestand verlaat het toestel niet', () => {
  const lezer = readFileSync(new URL('../public/js/bankbestand.js', import.meta.url), 'utf8');
  assert.doesNotMatch(lezer, /\b(fetch|api|localStorage|sessionStorage|indexedDB|sendBeacon|import)\b\s*[(.{]/);
  const scherm = readFileSync(new URL('../public/js/schermen/lidgeld-beheer.js', import.meta.url), 'utf8');
  const weg = scherm.match(/const betalingen = aan\.map\(\(s\) => \(\{([^}]*)\}/)[1];
  assert.deepEqual(weg.match(/(\w+):/g), ['id:', 'cent:', 'datum:', 'al:', 'kenmerk:'], 'geen naam, tekst of rekening');
});
