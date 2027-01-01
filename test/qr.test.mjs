// De eigen QR-tekenaar (C66, 0.104.0). Een fout hier ziet niemand: de code staat er, maar een
// bankapp leest ze niet. De afdrukken hieronder komen van deze code nadat elk vakje vergeleken
// was met python-qrcode (zelfde versie, zelfde masker). Wijzigt er een, vergelijk dan opnieuw.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qrSvg, qrVlak } from '../public/js/qr.js';

const afdruk = (tekst) => {
  const vlak = qrVlak(tekst).map((r) => r.map(Number).join(''));
  return `${vlak.length} ${createHash('sha256').update(vlak.join('\n')).digest('hex').slice(0, 16)}`;
};

test('elk vakje klopt: een betaalcode, een korte tekst, accenten en een grote code', () => {
  assert.equal(afdruk('BCD\n002\n1\nSCT\n\nBasket Voorbeeld vzw\nBE68539007547034\nEUR250.00\n\n710000000230\n'), '37 056ebe42476f5c4e');
  assert.equal(afdruk('kort'), '21 8b470e2298cd84bf');
  assert.equal(afdruk('é'.repeat(80)), '53 9a62fcf9bdf4ae6f');
  assert.equal(afdruk('x'.repeat(300)), '69 a6c4c99a50e77d18');
});

test('te lang voor een betaalcode geeft een fout, geen halve code', () => {
  assert.throws(() => qrVlak('x'.repeat(5000)), /te lang/);
});

test('de tekening heeft een naam voor een schermlezer, en die naam kan niets invoegen', () => {
  const svg = qrSvg('kort', 'Code voor <b>"Kim"');
  assert.match(svg, /role="img"/);
  assert.ok(!svg.includes('<b>') && !svg.includes('"Kim"'));
});
