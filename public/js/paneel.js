// Panelen: wat het naammenu opent (zoals in YOAssist).
//
// Een scherm uit het naammenu is een paneel over de pagina heen, niet een
// sectie eronder: tot 0.40.0 hing Mijn voorkeuren onderaan het tabblad dat
// openstond, en bleef het staan als je daarna Mijn berichten opende — het
// leek alsof er niets gebeurde. Nu staat er altijd hoogstens één paneel open,
// met een × om te sluiten; Escape of een tik ernaast sluit ook.

import { el } from './hulp.js';
import { stap, stapKlaar } from './terug.js';

let open = null;
let vandaan = null; // waar je was, om er weer naartoe te gaan
const bijSluiten = new Map();

/** Op een breed scherm staat de fiche naast de lijst van Personen, en blijft die lijst bruikbaar (C42, 0.93.0). */
const naast = (id) => id === 'persoon' && document.body.dataset?.tab === 'personen' && window.matchMedia?.('(min-width: 68rem)').matches === true;

/** Opent het paneel met dit id en sluit wat er openstond. */
export function openPaneel(id) {
  if (open && open !== id) sluitPaneel();
  if (!open) vandaan = document.activeElement ?? null;
  if (open !== id) stap('paneel', sluitPaneel);
  const paneel = el(id);
  paneel.hidden = false;
  paneel.scrollTop = 0;
  const erNaast = naast(id);
  paneel.classList?.toggle('naast', erNaast);
  // Naast de lijst staat de fiche in dat scherm zelf; anders ligt ze over de pagina, zoals elk paneel.
  const plek = erNaast ? el('tab-personen') : id === 'persoon' ? document.querySelector?.('main') : null;
  if (plek && paneel.parentElement !== plek) plek.append(paneel);
  el('paneelachtergrond').hidden = erNaast;
  if (erNaast) document.body.classList.remove('paneel-open');
  else document.body.classList.add('paneel-open');
  open = id;
  // Wie niet met de muis werkt, begint in het paneel en niet erachter (C22, 0.88.0).
  const kop = paneel.querySelector?.('.paneel-kop h2');
  if (kop) {
    kop.tabIndex = -1;
    kop.focus({ preventScroll: true });
  }
}

/** Tab blijft in het paneel: wat erachter staat, is niet te bedienen. */
function houBinnen(e) {
  if (!open || e.key !== 'Tab' || el(open).classList?.contains('naast')) return;
  const kan = [...el(open).querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent);
  if (!kan.length) return;
  const [eerste, laatste] = [kan[0], kan.at(-1)];
  const nu = document.activeElement;
  const terug = e.shiftKey && (nu === eerste || !kan.includes(nu));
  if (!terug && (e.shiftKey || nu !== laatste)) return;
  e.preventDefault();
  (terug ? laatste : eerste).focus();
}

export function sluitPaneel() {
  if (!open) return;
  const id = open;
  stapKlaar('paneel');
  el(id).hidden = true;
  el('paneelachtergrond').hidden = true;
  document.body.classList.remove('paneel-open');
  open = null;
  // Uit het naammenu is die knop intussen verborgen: dan naar de knop van het menu.
  if (vandaan && vandaan !== document.body) (vandaan.offsetParent ? vandaan : el('naammenuknop'))?.focus?.({ preventScroll: true });
  vandaan = null;
  bijSluiten.get(id)?.();
}

/** Sluit een paneel dat naast de lijst staat; een gewoon paneel ligt over de tabbalk en sluit zichzelf. */
export function sluitNaast() {
  if (open && el(open).classList?.contains('naast')) sluitPaneel();
}

export function paneelOpen() {
  return open;
}

/** Iets dat moet gebeuren als dit paneel sluit (bv. de lijst eronder verversen). */
export function bijSluitenVan(id, doe) {
  bijSluiten.set(id, doe);
}

/** Eén keer, bij het starten: de ×-knoppen, Escape en de achtergrond. */
export function koppelPanelen() {
  for (const knop of document.querySelectorAll('.paneel [data-sluit]')) {
    knop.addEventListener('click', sluitPaneel);
  }
  el('paneelachtergrond').addEventListener('click', sluitPaneel);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') sluitPaneel();
    else houBinnen(e);
  });
}
