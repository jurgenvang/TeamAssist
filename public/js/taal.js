// De taal van het scherm (C11, 0.88.0).
//
// De schermen maken hun tekst in het Nederlands. Koos je Frans of Engels, dan vertaalt
// dit bestand wat er op de pagina komt, ook wat er later bij komt. Zo hoeft geen enkel
// scherm iets van talen te weten. Een toestel laadt enkel de woorden van zijn eigen taal.
//
// translate="no" houdt een stuk zoals het is: wat een coach of de club zelf schreef, en
// de schermen van het beheer.

const OPSLAG = 'teamassist-taal';
const GEKOZEN = 'teamassist-taal-gekozen';
const KENMERKEN = ['placeholder', 'aria-label', 'title', 'alt'];
const NIET = '[translate="no"], script, style, textarea';

const lees = (sleutel) => { try { return localStorage.getItem(sleutel); } catch { return null; } };
const zet = (sleutel, waarde) => {
  try { if (waarde) localStorage.setItem(sleutel, waarde); else localStorage.removeItem(sleutel); } catch { /* dan niet */ }
};

let taal = 'nl';
let vertaal = (t) => t;
let tekenKnoppen = () => {};

export const huidigeTaal = () => taal;

function tekst(knoop) {
  if (!knoop.parentElement || knoop.parentElement.closest(NIET)) return;
  const nieuw = vertaal(knoop.data, taal);
  if (nieuw !== knoop.data) knoop.data = nieuw;
}

function kenmerk(e, naam) {
  const oud = e.getAttribute(naam);
  if (!oud || e.closest('[translate="no"]')) return;
  const nieuw = vertaal(oud, taal);
  if (nieuw !== oud) e.setAttribute(naam, nieuw);
}

function boom(knoop) {
  if (knoop.nodeType === Node.TEXT_NODE) return tekst(knoop);
  if (knoop.nodeType !== Node.ELEMENT_NODE) return;
  for (const e of [knoop, ...knoop.querySelectorAll(KENMERKEN.map((k) => `[${k}]`).join())]) for (const k of KENMERKEN) kenmerk(e, k);
  const loop = document.createTreeWalker(knoop, NodeFilter.SHOW_TEXT);
  while (loop.nextNode()) tekst(loop.currentNode);
}

/** De pagina staat er in het Nederlands: vanaf nu in `nieuw`. */
async function begin(nieuw) {
  try {
    // Tegelijk, niet na elkaar: op een zwak net scheelt dat een halve seconde.
    const [deel, { REGELS }] = await Promise.all([import('./vertaal.js'), import(`./talen/${nieuw}.js`)]);
    deel.leer(nieuw, REGELS);
    ({ vertaal } = deel);
  } catch {
    return; // Geen woordenlijst (geen internet): dan Nederlands, en de app werkt.
  }
  taal = nieuw;
  document.documentElement.lang = nieuw;
  document.title = vertaal(document.title, nieuw);
  for (const wat of ['alert', 'confirm', 'prompt']) {
    const echt = window[wat].bind(window);
    window[wat] = (t, ...rest) => echt(String(t ?? '').split('\n').map((r) => vertaal(r, taal)).join('\n'), ...rest);
  }
  const wacht = new MutationObserver((lijst) => {
    for (const m of lijst) {
      if (m.type === 'childList') m.addedNodes.forEach(boom);
      else if (m.type === 'characterData') tekst(m.target);
      else kenmerk(m.target, m.attributeName);
    }
    // Wat we zelf net wijzigden, hoeft niet nog eens.
    wacht.takeRecords();
  });
  boom(document.body);
  wacht.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: KENMERKEN });
  tekenKnoppen();
}

/**
 * Naar een andere taal. Van het Nederlands weg kan meteen; terug of naar een derde
 * taal vraagt een nieuwe pagina, want het Nederlands staat er dan niet meer.
 */
export async function zetTaal(nieuw) {
  if (!['nl', 'fr', 'en'].includes(nieuw)) return;
  // Ook Nederlands bewaren (S99, 0.102.0): anders opent de app in de standaardtaal van de club.
  zet(OPSLAG, nieuw);
  if (nieuw === taal) return;
  if (taal === 'nl') return begin(nieuw);
  location.reload();
}

/** Bij het laden: wat dit toestel onthield. Wat bij je gegevens staat, wint daarna. */
export async function startTaal() {
  const t = lees(OPSLAG);
  if (t === 'fr' || t === 'en') await begin(t);
}

/** De standaardtaal van de club: enkel op een toestel waar nog niemand een taal koos. */
export async function standaardTaal(t) {
  if ((t === 'fr' || t === 'en') && taal === 'nl' && !lees(OPSLAG)) await begin(t);
}

/** Wie al bij het aanmelden koos, hoeft dat in de app niet opnieuw te doen. */
export function gekozenBijAanmelden() {
  const t = lees(GEKOZEN);
  zet(GEKOZEN, null);
  return t;
}

/** De knoppen op het aanmeldscherm. */
export function koppelTaalknoppen(vak) {
  const teken = () => { for (const k of vak.querySelectorAll('[data-taal]')) k.setAttribute('aria-pressed', String(k.dataset.taal === taal)); };
  vak.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-taal]');
    if (!k) return;
    zet(GEKOZEN, k.dataset.taal);
    await zetTaal(k.dataset.taal);
    teken();
  });
  tekenKnoppen = teken;
  teken();
}
