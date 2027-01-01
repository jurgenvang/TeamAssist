// Een QR-code tekenen, zonder bibliotheek en zonder dienst van buitenaf (C66, 0.104.0).
//
// Enkel wat een betaalcode nodig heeft: bytes, foutcorrectie M en versie 1 tot 13. Dat is ook de grens
// van de Europese standaard voor betalingen (EPC069-12). De opbouw volgt ISO/IEC 18004.

import { veilig } from './hulp.js';

const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22]; // per blok
const BLOKKEN = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9];
const ALLES = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532]; // codewoorden samen

const maal = (x, y) => { // in GF(2^8), met 0x11D
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
};

function deler(graad) {
  const uit = new Array(graad).fill(0);
  uit[graad - 1] = 1;
  let wortel = 1;
  for (let i = 0; i < graad; i += 1) {
    for (let j = 0; j < graad; j += 1) uit[j] = maal(uit[j], wortel) ^ (uit[j + 1] ?? 0);
    wortel = maal(wortel, 2);
  }
  return uit;
}

function rest(data, d) {
  const uit = new Array(d.length).fill(0);
  for (const b of data) {
    const f = b ^ uit.shift();
    uit.push(0);
    d.forEach((c, i) => { uit[i] ^= maal(c, f); });
  }
  return uit;
}

/** De codewoorden van de tekst, met de foutcorrectie ertussen gevlochten. */
function codewoorden(bytes) {
  const v = ALLES.findIndex((n, i) => bytes.length * 8 + 4 + (i + 1 < 10 ? 8 : 16) <= (n - ECC[i] * BLOKKEN[i]) * 8) + 1;
  if (!v) throw new Error('te lang voor een betaalcode');
  const ruimte = ALLES[v - 1] - ECC[v - 1] * BLOKKEN[v - 1];
  const bits = [];
  const voeg = (getal, n) => { for (let i = n - 1; i >= 0; i -= 1) bits.push((getal >>> i) & 1); };
  voeg(4, 4);
  voeg(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) voeg(b, 8);
  voeg(0, Math.min(4, ruimte * 8 - bits.length));
  voeg(0, (8 - (bits.length % 8)) % 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let vul = 0xec; data.length < ruimte; vul ^= 0xec ^ 0x11) data.push(vul);

  const aantal = BLOKKEN[v - 1];
  const d = deler(ECC[v - 1]);
  const kort = Math.floor(ruimte / aantal);
  const lang = ruimte % aantal; // zoveel blokken, achteraan, hebben er één meer
  const blokken = [];
  for (let i = 0, k = 0; i < aantal; i += 1) {
    const stuk = data.slice(k, k += kort + (i >= aantal - lang ? 1 : 0));
    blokken.push({ stuk, ecc: rest(stuk, d) });
  }
  const uit = [];
  for (let i = 0; i <= kort; i += 1) for (const b of blokken) if (i < b.stuk.length) uit.push(b.stuk[i]);
  for (let i = 0; i < ECC[v - 1]; i += 1) for (const b of blokken) uit.push(b.ecc[i]);
  return { v, woorden: uit };
}

const MASKERS = [
  (x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3),
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
];

/** Hoe moeilijk leesbaar: lange strepen, vlakken, valse hoeken en te veel zwart of wit. */
function straf(m) {
  const n = m.length;
  let punten = 0;
  const lijnen = [...m, ...m.map((_, i) => m.map((rij) => rij[i]))];
  for (const lijn of lijnen) {
    const tekst = lijn.map(Number).join('');
    for (const s of tekst.match(/0+|1+/g)) if (s.length >= 5) punten += s.length - 2;
    for (let i = 0; i + 11 <= n; i += 1) if (['10111010000', '00001011101'].includes(tekst.slice(i, i + 11))) punten += 40;
  }
  for (let y = 0; y + 1 < n; y += 1) for (let x = 0; x + 1 < n; x += 1) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) punten += 3;
  const zwart = m.flat().filter(Boolean).length;
  return punten + Math.floor(Math.abs(zwart * 20 - n * n * 10) / (n * n)) * 10;
}

/** De code als vierkant van true (zwart) en false. */
export function qrVlak(tekst) {
  const { v, woorden } = codewoorden([...new TextEncoder().encode(tekst)]);
  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const vast = Array.from({ length: n }, () => new Array(n).fill(false));
  const zet = (x, y, aan) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = Boolean(aan); vast[y][x] = true; } };

  for (let i = 0; i < n; i += 1) { zet(6, i, i % 2 === 0); zet(i, 6, i % 2 === 0); }
  const ver = (x, y) => Math.max(Math.abs(x), Math.abs(y));
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let y = -4; y <= 4; y += 1) for (let x = -4; x <= 4; x += 1) zet(cx + x, cy + y, ver(x, y) !== 2 && ver(x, y) !== 4);
  }
  if (v > 1) {
    const plekken = v < 7 ? [6, n - 7] : [6, (n - 1) / 2, n - 7];
    for (const cy of plekken) for (const cx of plekken) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === n - 7) || (cx === n - 7 && cy === 6)) continue;
      for (let y = -2; y <= 2; y += 1) for (let x = -2; x <= 2; x += 1) zet(cx + x, cy + y, ver(x, y) !== 1);
    }
  }
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i += 1) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i += 1) {
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      zet(a, b, (bits >>> i) & 1);
      zet(b, a, (bits >>> i) & 1);
    }
  }
  const soort = (masker) => {
    let r = masker; // foutcorrectie M is 00
    for (let i = 0; i < 10; i += 1) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bits = ((masker << 10) | r) ^ 0x5412;
    const bit = (i) => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i += 1) zet(8, i, bit(i));
    zet(8, 7, bit(6)); zet(8, 8, bit(7)); zet(7, 8, bit(8));
    for (let i = 9; i < 15; i += 1) zet(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i += 1) zet(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i += 1) zet(8, n - 15 + i, bit(i));
    zet(8, n - 8, true);
  };
  soort(0);

  let i = 0;
  for (let rechts = n - 1; rechts >= 1; rechts -= 2) {
    if (rechts === 6) rechts = 5;
    for (let stap = 0; stap < n; stap += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = rechts - j;
        const y = ((rechts + 1) & 2) === 0 ? n - 1 - stap : stap;
        if (!vast[y][x] && i < woorden.length * 8) { m[y][x] = Boolean((woorden[i >>> 3] >>> (7 - (i & 7))) & 1); i += 1; }
      }
    }
  }
  const draai = (masker) => { for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (!vast[y][x] && MASKERS[masker](x, y) === 0) m[y][x] = !m[y][x]; };
  let beste = 0;
  let minst = Infinity;
  for (let k = 0; k < 8; k += 1) {
    draai(k); soort(k);
    const s = straf(m);
    if (s < minst) { minst = s; beste = k; }
    draai(k);
  }
  draai(beste); soort(beste);
  return m;
}

/** Als SVG: altijd zwart op wit met een rand van vier vakjes, ook in donkere modus. Anders leest een bankapp hem niet. */
export function qrSvg(tekst, naam = 'QR-code') {
  const m = qrVlak(tekst);
  const n = m.length + 8;
  const pad = m.map((rij, y) => rij.map((aan, x) => (aan ? `M${x + 4},${y + 4}h1v1h-1z` : '')).join('')).join('');
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${veilig(naam)}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${pad}" fill="#000"/></svg>`;
}
