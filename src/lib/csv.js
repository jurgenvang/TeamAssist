// CSV lezen en schrijven.
//
// Geen `split(',')`: dat breekt zodra een veld een komma bevat, bijvoorbeeld
// een adresveld als "Bondgenotenlaan 1, bus 2". Dit volgt RFC 4180 — velden
// met een komma, een aanhalingsteken of een regeleinde staan tussen dubbele
// aanhalingstekens, met een verdubbeld aanhalingsteken als escape.

/**
 * Een veld dat met =, @, + of - begint, voert Excel uit als formule. Een lid kiest zijn
 * eigen adres, en een beheerder opent het bestand (0.93.0). Een aanhalingsteken vooraan maakt er
 * tekst van. Een getal of een gsm-nummer blijft zoals het is. Het ledenbestand deed dit al zelf.
 */
const FORMULE = /^(?:[=@\t]|[+-](?![\d\s().,/-]*$))/;

function csvVeld(waarde, scheiding) {
  const ruw = String(waarde ?? '');
  const tekst = FORMULE.test(ruw) ? `'${ruw}` : ruw;
  if (/["\n\r]/.test(tekst) || tekst.includes(scheiding)) {
    return `"${tekst.replace(/"/g, '""')}"`;
  }
  return tekst;
}

/**
 * @param {Array<object>} rijen
 * @param {Array<{sleutel: string, label: string}>} kolommen
 * @param {string} [scheiding] `;` voor een bestand dat een Belgische Excel meteen in kolommen opent
 */
export function csvSchrijven(rijen, kolommen, scheiding = ',') {
  const kop = kolommen.map((k) => csvVeld(k.label, scheiding)).join(scheiding);
  const inhoud = rijen.map((rij) => kolommen.map((k) => csvVeld(rij[k.sleutel], scheiding)).join(scheiding));
  // \r\n is de RFC-standaard; Excel en Google Sheets verwachten dat om
  // accenten en het aantal kolommen correct te herkennen.
  return [kop, ...inhoud].join('\r\n') + '\r\n';
}

/**
 * Ontleedt CSV-tekst naar rijen van objecten, met de eerste rij als
 * kolomkoppen. Aanvaardt zowel \n als \r\n, en aanhalingstekens rond een veld
 * dat een komma, een aanhalingsteken of een regeleinde bevat.
 */
export function csvLezen(tekst) {
  const rijenRuw = [];
  let veld = '';
  let rij = [];
  let inAanhaling = false;
  const schoon = String(tekst ?? '').replace(/^\uFEFF/, ''); // een BOM van Excel wegwerken

  // Een Belgische Excel bewaart met puntkomma's. De koprij verraadt het: daar
  // staat nooit een komma of puntkomma in een naam.
  const kopregel = schoon.split(/\r?\n/, 1)[0];
  const scheiding = kopregel.includes(';') && !kopregel.includes(',') ? ';' : ',';

  for (let i = 0; i < schoon.length; i++) {
    const c = schoon[i];

    if (inAanhaling) {
      if (c === '"') {
        if (schoon[i + 1] === '"') {
          veld += '"';
          i++;
        } else {
          inAanhaling = false;
        }
      } else {
        veld += c;
      }
      continue;
    }

    if (c === '"') {
      inAanhaling = true;
    } else if (c === scheiding) {
      rij.push(veld);
      veld = '';
    } else if (c === '\r') {
      // \n dat erop volgt wordt hieronder opgevangen; sla \r zelf over.
    } else if (c === '\n') {
      rij.push(veld);
      veld = '';
      rijenRuw.push(rij);
      rij = [];
    } else {
      veld += c;
    }
  }
  // Laatste rij: enkel meenemen als er werkelijk iets staat, anders levert een
  // bestand dat op een regeleinde eindigt een spookrij met lege velden op.
  if (veld !== '' || rij.length) {
    rij.push(veld);
    rijenRuw.push(rij);
  }

  if (!rijenRuw.length) return [];
  const kop = rijenRuw[0].map((k) => k.trim());
  return rijenRuw
    .slice(1)
    .filter((r) => r.some((v) => v.trim() !== '')) // volledig lege rijen overslaan
    .map((r) => Object.fromEntries(kop.map((k, idx) => [k, (r[idx] ?? '').trim()])));
}
