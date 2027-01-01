// Een bankbestand lezen: CODA of CAMT.053 (C67, 0.104.0).
//
// Alles hier gebeurt in de browser. Het bestand gaat niet naar de server en wordt nergens bewaard
// (Jurgen: "laten verwerken maar zeker niet opslaan"). Wat eruit komt, leeft zolang het scherm openstaat.
//
// Enkel wat er bij kwam, in euro. Van elke storting: bedrag, datum, mededeling, en de naam van wie
// stortte, want die heeft de beheerder nodig bij een storting zonder bruikbare mededeling.

const cijfers = (t) => String(t ?? '').replace(/\D/g, '');
const net = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
/** 'ddmmjj' → 'jjjj-mm-dd' */
const codaDag = (t) => (/^\d{6}$/.test(t) && t !== '000000' ? `20${t.slice(4)}-${t.slice(2, 4)}-${t.slice(0, 2)}` : null);

/** Bytes als tekst: een bank schrijft UTF-8 of de oude westerse tekens. */
export function alsTekst(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/**
 * CODA: regels van 128 tekens. Een storting begint met '21'; '22' en '23' vullen ze aan, '31' tot '33' geven uitleg.
 * Een bank telt stortingen soms samen (soort 1 of 2), met daaronder elke storting apart (5, 6 of 7): dan telt enkel dat.
 */
function leesCoda(regels) {
  const groepen = new Map();
  let nu = null;
  let rekening = '';
  let afschrift = 0;
  for (const r of regels) {
    const soort = r.slice(0, 2);
    // Een bestand kan meerdere afschriften bevatten, en elk telt opnieuw vanaf 1.
    if (r[0] === '0') { afschrift += 1; nu = null; }
    if (r[0] === '1') rekening = net(r.slice(5, 42)).split(' ')[0];
    if (soort === '21') {
      nu = {
        soort: r[53], af: r[31] === '1', cent: Math.round(Number(r.slice(32, 47)) / 10), datum: codaDag(r.slice(47, 53)) ?? codaDag(r.slice(115, 121)),
        ref: net(r.slice(10, 31)), nr: r.slice(6, 10), rekening, naam: '', gestructureerd: null, vrij: [r[61] === '1' ? '' : r.slice(62, 115)],
      };
      if (r[61] === '1' && ['101', '102'].includes(r.slice(62, 65))) nu.gestructureerd = cijfers(r.slice(65, 77));
      const sleutel = `${afschrift}|${r.slice(2, 6)}`;
      groepen.set(sleutel, [...(groepen.get(sleutel) ?? []), nu]);
    } else if (nu && soort === '22') nu.vrij.push(r.slice(10, 63));
    else if (nu && soort === '23') { nu.naam = net(r.slice(47, 82)); nu.vrij.push(r.slice(82, 125)); }
    else if (nu && soort === '31') nu.vrij.push(r[39] === '1' ? '' : r.slice(40, 113));
    else if (nu && soort === '32') nu.vrij.push(r.slice(10, 115));
    else if (nu && soort === '33') nu.vrij.push(r.slice(10, 100));
  }
  const uit = [];
  for (const groep of groepen.values()) {
    const apart = groep.filter((v) => '567'.includes(v.soort));
    uit.push(...(apart.length ? apart : groep.filter((v) => '0123'.includes(v.soort))));
  }
  // Een mededeling kan midden in een woord naar de volgende regel gaan: eerst aaneen, dan pas de spaties weg.
  return uit.map(({ vrij, ...v }) => ({ ...v, tekst: net(vrij.join('')) }));
}

const TEKENS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const ontcijfer = (t) => t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (heel, c) => {
  if (c[0] !== '#') return TEKENS[c] ?? heel;
  const n = c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : Number(c.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});

/** XML als boom, zonder naamruimten. Genoeg voor een bankbestand, en hetzelfde in de browser en in de tests. */
function boom(tekst) {
  const wortel = { naam: '', kinderen: [], tekst: '', eig: '' };
  const pad = [wortel];
  const stukken = /(<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![A-Z][^>]*>)|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w:.-]+)((?:"[^"]*"|'[^']*'|[^>"'/])*)(\/?)>|([^<]+)/g;
  for (const [, overslaan, cdata, slot, naam, eig, leeg, gewoon] of tekst.matchAll(stukken)) {
    const top = pad.at(-1);
    if (overslaan) continue;
    if (cdata !== undefined) top.tekst += cdata;
    else if (gewoon !== undefined) top.tekst += ontcijfer(gewoon);
    else if (slot) { if (pad.length > 1) pad.pop(); } else {
      const k = { naam: naam.split(':').at(-1), kinderen: [], tekst: '', eig };
      top.kinderen.push(k);
      if (!leeg) pad.push(k);
    }
  }
  return wortel;
}
const alle = (k, naam, uit = []) => {
  for (const x of k.kinderen) { if (x.naam === naam) uit.push(x); else alle(x, naam, uit); }
  return uit;
};
const op = (k, ...pad) => pad.reduce((x, naam) => x?.kinderen.find((y) => y.naam === naam), k);
const inhoud = (k, ...pad) => net(op(k, ...pad)?.tekst);

function leesCamt(tekst) {
  const uit = [];
  const wortel = boom(tekst);
  for (const a of ['Stmt', 'Rpt', 'Ntfctn'].flatMap((n) => alle(wortel, n))) {
    const rekening = inhoud(a, 'Acct', 'Id', 'IBAN');
    for (const n of a.kinderen.filter((k) => k.naam === 'Ntry')) {
      const status = inhoud(n, 'Sts', 'Cd') || inhoud(n, 'Sts');
      if (status && status !== 'BOOK') continue; // nog niet geboekt: kan nog verdwijnen
      if (inhoud(n, 'RvslInd') === 'true') continue;
      const datum = (inhoud(n, 'BookgDt', 'Dt') || inhoud(n, 'BookgDt', 'DtTm') || inhoud(n, 'ValDt', 'Dt') || inhoud(n, 'ValDt', 'DtTm')).slice(0, 10);
      const delen = alle(n, 'TxDtls');
      for (const [i, d] of (delen.length ? delen : [n]).entries()) {
        const bedrag = op(d, 'Amt') ?? op(d, 'AmtDtls', 'TxAmt', 'Amt') ?? (delen.length < 2 ? op(n, 'Amt') : null);
        if (!bedrag || !/Ccy\s*=\s*["']EUR["']/.test(bedrag.eig)) continue;
        const strd = alle(d, 'Strd').map((s) => inhoud(s, 'CdtrRefInf', 'Ref')).filter(Boolean);
        uit.push({
          af: (inhoud(d, 'CdtDbtInd') || inhoud(n, 'CdtDbtInd')) !== 'CRDT', cent: Math.round(Number(net(bedrag.tekst)) * 100), datum, rekening, nr: String(i),
          ref: inhoud(d, 'Refs', 'AcctSvcrRef') || inhoud(n, 'AcctSvcrRef') || inhoud(d, 'Refs', 'TxId') || inhoud(n, 'NtryRef') || inhoud(d, 'Refs', 'EndToEndId'),
          naam: inhoud(d, 'RltdPties', 'Dbtr', 'Nm') || inhoud(d, 'RltdPties', 'Dbtr', 'Pty', 'Nm'),
          gestructureerd: strd.map(cijfers).find((c) => c.length === 12) ?? null,
          tekst: net([...strd, ...alle(d, 'Ustrd').map((u) => net(u.tekst))].join(' ')),
        });
      }
    }
  }
  return uit;
}

/** De mededelingen van twaalf cijfers in een vrije tekst, met of zonder streepjes. */
const kandidaten = (tekst) => [...tekst.matchAll(/(?<!\d)(\d{3})\W{0,3}(\d{4})\W{0,3}(\d{5})(?!\d)/g)].map((m) => m.slice(1).join(''));

/**
 * @param {string} tekst
 * @returns {{soort: 'CODA'|'CAMT', stortingen: Array<{cent, datum, naam, tekst, nummers: string[], sleutel: string}>}|null}
 *   null als het geen van de twee is
 */
export function leesBankbestand(tekst) {
  const t = tekst.replace(/^\uFEFF/, '');
  let soort;
  let ruw;
  if (/<(\w+:)?(BkToCstmrStmt|BkToCstmrAcctRpt|BkToCstmrDbtCdtNtfctn)[\s>]/.test(t)) {
    soort = 'CAMT';
    ruw = leesCamt(t);
  } else {
    const regels = t.split(/\r\n|\n|\r/).filter((r) => r.trim()).map((r) => r.padEnd(128));
    if (!regels.length || !/^0000/.test(regels[0]) || !regels.some((r) => r.startsWith('1')) || regels.some((r) => r.length > 130)) return null;
    soort = 'CODA';
    ruw = leesCoda(regels);
  }
  const gezien = new Map();
  const stortingen = ruw
    .filter((v) => !v.af && v.cent > 0 && /^\d{4}-\d{2}-\d{2}$/.test(v.datum ?? ''))
    .map((v) => {
      const nummers = [...new Set([...(v.gestructureerd?.length === 12 ? [v.gestructureerd] : []), ...kandidaten(v.tekst)])];
      // Waaraan de app dezelfde storting herkent als je het bestand nog eens oplaadt.
      const basis = [v.rekening, v.ref, v.nr, v.datum, v.cent, v.gestructureerd ?? v.tekst].join('|');
      const keer = (gezien.get(basis) ?? 0) + 1;
      gezien.set(basis, keer);
      return { cent: v.cent, datum: v.datum, naam: v.naam, tekst: v.tekst, nummers, sleutel: `${basis}|${keer}` };
    });
  return { soort, stortingen };
}

/** Een onomkeerbaar kenmerk van de sleutel: dat is het enige wat de app van de storting zelf bewaart. */
export async function kenmerkVan(sleutel) {
  const som = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`teamassist|${sleutel}`));
  return [...new Uint8Array(som)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Legt de stortingen naast de leden.
 * @param {Array} stortingen  met `kenmerk`
 * @param {Array} leden       zoals /api/admin/lidgeld ze geeft
 * @returns {{nieuw, volledig, alVerwerkt, onbekend}}  `nieuw` en `volledig` met `lid`; bij `volledig` was er
 *   niets meer te betalen, dus is het misschien al met de hand aangeduid
 */
export function koppel(stortingen, leden) {
  const opNummer = new Map(leden.map((l) => [cijfers(l.mededeling), l]));
  const gekend = new Set(leden.flatMap((l) => l.betalingen.map((b) => b.kenmerk)).filter(Boolean));
  const uit = { nieuw: [], volledig: [], alVerwerkt: 0, onbekend: [] };
  const erbij = new Map();
  for (const s of stortingen) {
    if (gekend.has(s.kenmerk)) { uit.alVerwerkt += 1; continue; }
    const lid = s.nummers.map((n) => opNummer.get(n)).find(Boolean);
    if (!lid) { uit.onbekend.push(s); continue; }
    const voordien = lid.betaald_cent + (erbij.get(lid.id) ?? 0);
    erbij.set(lid.id, (erbij.get(lid.id) ?? 0) + s.cent);
    (voordien >= (lid.bedrag_cent ?? 0) ? uit.volledig : uit.nieuw).push({ ...s, lid });
  }
  return uit;
}
