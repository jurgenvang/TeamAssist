// Beschikbaarheden (tot 0.103.0: Aanduidingen): het scherm van een official (0.38.0, uit YOAssist).
//
// Drie secties, in de volgorde van wat er van je verwacht wordt: wat vastligt
// (aangeduid), wat nog een antwoord vraagt, en onderaan wat je al beantwoordde.
// Een ouder vult in namens zijn kind: de keuze bovenaan, en elke oproep geeft
// `namens` mee. Dat het mag, beslist de backend (namens.js); hier enkel kiezen.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { belLink } from '../contact.js';
import { sectieVoor, forfaitTekst, grensMaand, internationaal } from '../officials-hulp.js';
import { kaart as gedeeldeKaart, sectieKop, gegroepeerd } from '../kaart.js';
import { vraagTekst, zeg } from '../vraag.js';

const staat = {
  ik: null, // { id, naam, fluit, mentor }
  kinderen: [], // [{ id, naam, fluit, mentor }]
  namens: null, // null = mezelf
  rol: 'fluiten', // of 'mentor' (S128)
  wedstrijden: [],
  // Waar een wedstrijd staat, ligt vast per bezoek. Anders springt de kaart
  // die je net aantikte naar een andere sectie, en ben je kwijt waar je was.
  sectieVast: null,
  allesOpen: false,
};

/** Wie dit scherm kan gebruiken: de persoon zelf als official of mentor, en zijn kinderen die dat zijn. */
export function zetOfficialsPersonen(persoon, { fluit = false, mentor = false }, kinderen) {
  staat.ik = { id: persoon.id, naam: `${persoon.voornaam} ${persoon.achternaam}`.trim(), fluit, mentor };
  staat.kinderen = kinderen ?? [];
  // Wie zelf niet fluit of begeleidt, begint bij zijn eerste kind.
  staat.namens = fluit || mentor ? null : staat.kinderen[0]?.id ?? null;
}

/**
 * Voor wie Aanduidingen opent: vanuit Mijn agenda ('nog te beantwoorden voor
 * Max') meteen bij dat kind. null = mezelf. Enkel een keuze die er al is:
 * dat het mag, beslist de backend toch.
 */
export function kiesOfficial(id) {
  const kan = id ? staat.kinderen.some((k) => k.id === id) : staat.ik?.fluit || staat.ik?.mentor;
  if (!kan) return;
  staat.namens = id;
  staat.sectieVast = null;
}

/** Voor wie er nu gehandeld wordt, voor de andere schermen (vergoeding, voorkeuren). */
export function huidigNamens() {
  return staat.namens;
}

export function namensKeuzeHtml(id) {
  const keuzes = [
    ...(staat.ik?.fluit || staat.ik?.mentor ? [{ id: '', naam: `${staat.ik.naam} (ikzelf)` }] : []),
    ...staat.kinderen.map((k) => ({ id: k.id, naam: k.naam })),
  ];
  // Eén kind: niets te kiezen, maar het scherm zegt overal 'je' (S94).
  if (keuzes.length === 1 && keuzes[0].id) return `<p class="klein">Voor <b translate="no">${veilig(keuzes[0].naam)}</b></p>`;
  if (keuzes.length < 2) return '';
  return `<label class="veld"><span>Invullen voor</span><select id="${id}">${keuzes
    .map((k) => `<option value="${veilig(k.id)}" ${(staat.namens ?? '') === k.id ? 'selected' : ''}>${veilig(k.naam)}</option>`)
    .join('')}</select></label>`;
}

const metNamens = (pad) => (staat.namens ? `${pad}${pad.includes('?') ? '&' : '?'}namens=${encodeURIComponent(staat.namens)}` : pad);

/** Als wat deze persoon hier iets invult: één van beide, of allebei. */
const rollenVan = (id) => {
  const p = id ? staat.kinderen.find((k) => k.id === id) : staat.ik;
  // Een kind zonder vlaggen komt van een oudere server: dat was altijd een official.
  return p ? [p.fluit !== false && 'fluiten', p.mentor && 'mentor'].filter(Boolean) : [];
};

const ROLKNOPPEN = [['fluiten', 'Fluiten'], ['mentor', 'Mentor']];

/** Fluiten en begeleiden zijn twee vragen: wie komt begeleiden, wil niet altijd zelf fluiten. */
export const rolKeuzeHtml = (rollen, gekozen) => (rollen.length < 2 ? '' : `<div class="keuzeknoppen" role="group" aria-label="Wat vul je in?">${ROLKNOPPEN.map(([k, t]) =>
  `<button type="button" data-rol="${k}" aria-pressed="${k === gekozen}">${t}</button>`).join('')}</div>`);

export async function laadAanduidingen() {
  el('aanduidingennamens').innerHTML = namensKeuzeHtml('aanduidingenvoor');
  const keuze = el('aanduidingenvoor');
  if (keuze) {
    keuze.addEventListener('change', () => {
      staat.namens = keuze.value || null;
      staat.sectieVast = null;
      laadAanduidingen();
    });
  }

  const rollen = rollenVan(staat.namens);
  if (rollen.length && !rollen.includes(staat.rol)) staat.rol = rollen[0];
  el('aanduidingenrol').innerHTML = rolKeuzeHtml(rollen, staat.rol);

  const uit = await api(metNamens(staat.rol === 'mentor' ? '/api/officials/mentor' : '/api/officials/wedstrijden'));
  const doel = el('aanduidingenlijst');
  if (uit.status !== 200) {
    doel.innerHTML = `<p class="melding fout">${veilig(uit.body?.fout)}</p>`;
    return;
  }
  staat.wedstrijden = [
    ...(uit.body.wedstrijden ?? []),
    // Wat de bond gaf, tussen de eigen aanduidingen: het ligt vast.
    ...(uit.body.bond ?? []).map((b) => ({ ...b, id: `bond-${b.guid}`, bond: true, toegewezen: true })),
  ].sort((a, b) => `${a.datum} ${a.uur}`.localeCompare(`${b.datum} ${b.uur}`));
  if (!staat.sectieVast) staat.sectieVast = new Map(staat.wedstrijden.map((w) => [w.id, sectieVoor(w)]));
  teken();
}

function teken() {
  const doel = el('aanduidingenlijst');
  if (!staat.wedstrijden.length) {
    doel.innerHTML = '<p class="melding">Er staan momenteel geen wedstrijden klaar. Zodra er iets is, verschijnt het hier.</p>';
    return;
  }
  // Een wedstrijd die er bij het openen nog niet was, krijgt alsnog een plaats.
  const sectieVan = (w) => staat.sectieVast.get(w.id) ?? sectieVoor(w);
  const aangeduid = staat.wedstrijden.filter((w) => sectieVan(w) === 'aangeduid');
  const open = staat.wedstrijden.filter((w) => sectieVan(w) === 'open');
  const beantwoord = staat.wedstrijden.filter((w) => sectieVan(w) === 'beantwoord');

  // De teller telt wél meteen mee: voortgang, zonder dat er iets beweegt.
  const nogOpen = staat.wedstrijden.filter((w) => sectieVoor(w) === 'open').length;
  const nuAangeduid = staat.wedstrijden.filter((w) => w.toegewezen).length;
  const mentor = staat.rol === 'mentor';
  const extra = nuAangeduid ? ` · ${nuAangeduid} keer aangeduid` : '';
  const delen = [
    // Op een mentor wacht niemand: geen teller die aanmaant.
    mentor ? '<p class="klein">Waar kan je een official begeleiden? De Youth Official Admin duidt daarna aan.</p>' : nogOpen
      ? `<p class="teller open"><b>${nogOpen}</b> nog te beantwoorden${extra}.</p>`
      : `<p class="teller klaar"><b>✓</b> Alles beantwoord${extra}.</p>`,
  ];

  const grens = grensMaand();
  const dichtbij = open.filter((w) => w.datum.slice(0, 7) < grens);
  const verder = open.length - dichtbij.length;
  delen.push(sectie('Je bent aangeduid', mentor ? 'Deze wedstrijden begeleid je. Lukt het niet, meld dat dan.' : 'Deze wedstrijden fluit je. Lukt het niet, meld dat dan.', aangeduid));
  delen.push(
    sectie(mentor ? 'Waar kan je komen?' : 'Nog te beantwoorden', '', staat.allesOpen ? open : dichtbij,
      verder
        ? `<button type="button" class="stil" data-meer>${staat.allesOpen ? 'Toon enkel deze en volgende maand' : `Toon ook wat later komt (${verder})`}</button>`
        : '')
  );
  delen.push(sectie('Je hebt geantwoord', 'Je kan dit nog wijzigen zolang je niet aangeduid bent.', beantwoord));
  doel.innerHTML = delen.join('');
}

function sectie(titel, uitleg, items, staart = '') {
  if (!items.length && !staart) return '';
  return `${sectieKop(titel, items.length, uitleg)}${gegroepeerd(items, kaart, { per: 'maand' })}${staart}`;
}

const bereik = (o) => (o.gsm
  ? `<span class="contact"><a href="${belLink(o.gsm)}" title="${veilig(o.gsm)} — bellen">bel</a>
          <a href="https://wa.me/${internationaal(o.gsm)}" target="_blank" rel="noopener noreferrer" title="${veilig(o.gsm)} — WhatsApp">wa</a></span>`
  : '');

function refsRegel(w) {
  const delen = [];
  // De scheidsrechters van de bond. Bij U10/U12 duidt de bond niemand aan.
  if (w.cat_groep !== 'U10U12' || w.vbl_aantal > 0) {
    const vbl = w.vbl_namen_gewist && w.vbl_aantal > 0 ? [`${w.vbl_aantal} van de bond`] : w.vbl_refs ?? [];
    if (vbl.length) delen.push(`<span class="vbl-regel">Basketbal Vlaanderen: ${vbl.map(veilig).join(', ')}</span>`);
  }
  // De eigen plaatsen als REF1 en REF2, zoals iedereen erover spreekt.
  const club = w.club_refs ?? [];
  for (let i = 0; i < w.nodig; i += 1) {
    const o = club[i];
    if (!o) {
      delen.push(`<span class="ref-plaats leeg"><span class="ref-nr">REF${i + 1}</span>nog gezocht</span>`);
      continue;
    }
    // Een nummer staat er enkel bij een collega met wie je samen fluit, en
    // enkel als die het deelt — dat beslist de backend.
    const contact = bereik(o) || (o.gsm_ontbreekt ? '<span class="contact klein">nog geen gsm-nummer</span>' : '');
    delen.push(`<span class="ref-plaats gevuld${o.ik_zelf ? ' ik' : ''}"><span class="ref-nr">REF${i + 1}</span>${veilig(o.naam)}${contact}</span>`);
  }
  // Wie hem begeleidt (S128). Staat er niemand, dan zegt de kaart niets: een mentor moet niet.
  if (w.mentor && !w.mentor.ik_zelf) delen.push(`<span class="ref-plaats gevuld"><span class="ref-nr">MENTOR</span>${veilig(w.mentor.naam)}${bereik(w.mentor)}</span>`);
  return delen.length ? `<div class="wed-refs">${delen.join('')}</div>` : '';
}

/** Een aanduiding van de bond (V43): enkel tonen, met een eigen label en achtergrond. */
export function bondKaart(w, extra = {}) {
  return gedeeldeKaart({
    soort: 'bond', label: true, datum: w.datum, uur: w.uur, ploeg: w.ploeg, tegenstander: w.tegenstander,
    cat: w.cat_label, locatie: w.locatie, blad: w.wedstrijdblad, toestand: 'ja', ...extra,
    acties: `<div class="vast"><span><span class="aangeduid-merk">Aangeduid</span></span>
      <span>Door Basketbal Vlaanderen. Lukt het niet, laat het dan aan de bond weten.</span></div>`,
  });
}

function kaart(w) {
  if (w.bond) return bondKaart(w);
  const status = w.beschikbaarheid ?? '';
  let acties;
  if (w.forfait && !w.toegewezen) {
    acties = `<p class="gaat-niet-door">Gaat niet door: ${veilig(forfaitTekst(w.forfait))}.</p>`;
  } else if (w.toegewezen) {
    // Zoals in YOAssist: het ligt vast, dus geen keuzeknoppen meer — enkel wat
    // je vlak voor de wedstrijd nodig hebt.
    acties = `<div class="vast"><span><span class="aangeduid-merk">${staat.rol === 'mentor' ? 'Aangeduid als mentor' : 'Aangeduid'}</span></span>
      <span>Aanwezig op het terrein om ${veilig(w.opkomst ?? w.uur)}.</span>
      <span class="vast-knoppen"><button type="button" data-probleem="${w.id}">Probleem melden</button></span></div>`;
  } else {
    acties = `<div class="wed-acties">
      <button type="button" class="keuze" data-keuze="ja" data-wedstrijd="${w.id}" aria-pressed="${status === 'ja'}">Beschikbaar</button>
      <button type="button" class="keuze" data-keuze="nee" data-wedstrijd="${w.id}" aria-pressed="${status === 'nee'}">Niet beschikbaar</button></div>`;
  }
  return gedeeldeKaart({
    datum: w.datum,
    uur: w.uur,
    ploeg: w.ploeg,
    tegenstander: w.tegenstander ?? '?',
    cat: w.cat_label,
    locatie: w.locatie,
    blad: w.wedstrijdblad,
    uitslag: w.uitslag,
    forfait: w.forfait,
    data: { status, toegewezen: w.toegewezen ? '1' : '0' },
    inhoud: refsRegel(w),
    acties,
  });
}

async function kies(knop) {
  const w = staat.wedstrijden.find((x) => x.id === Number(knop.dataset.wedstrijd));
  if (!w) return;
  // Een tweede tik op dezelfde knop wist het antwoord: een vergissing kan
  // terug naar 'nog niet geantwoord'.
  const nieuw = w.beschikbaarheid === knop.dataset.keuze ? null : knop.dataset.keuze;
  for (const k of knop.parentElement.querySelectorAll('.keuze')) k.disabled = true;
  const uit = await api(staat.rol === 'mentor' ? '/api/officials/mentor' : '/api/officials/beschikbaarheid', 'POST', { wedstrijd_id: w.id, status: nieuw, namens: staat.namens });
  if (uit.status !== 200) {
    await zeg(uit.body?.fout);
    for (const k of knop.parentElement.querySelectorAll('.keuze')) k.disabled = false;
    return;
  }
  w.beschikbaarheid = nieuw;
  teken();
}

async function meldProbleem(id) {
  const bericht = await vraagTekst('Wat is er aan de hand? De beheerders krijgen dit te zien.', { ja: 'Melden', lang: true });
  if (!bericht || !bericht.trim()) return;
  const uit = await api('/api/officials/probleem', 'POST', { wedstrijd_id: id, bericht: bericht.trim(), namens: staat.namens });
  await zeg(uit.status === 200 ? 'Gemeld bij de beheerders.' : uit.body?.fout);
}

export function koppelAanduidingen() {
  el('aanduidingenrol').addEventListener('click', async (e) => {
    const rol = e.target.closest('[data-rol]')?.dataset.rol;
    if (!rol || rol === staat.rol) return;
    staat.rol = rol;
    staat.sectieVast = null;
    staat.allesOpen = false;
    await laadAanduidingen();
    el('aanduidingenrol').querySelector(`[data-rol="${rol}"]`)?.focus({ preventScroll: true });
  });
  el('aanduidingenlijst').addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.keuze) kies(knop);
    else if (knop.dataset.probleem) meldProbleem(Number(knop.dataset.probleem));
    else if (knop.hasAttribute('data-meer')) {
      staat.allesOpen = !staat.allesOpen;
      teken();
    }
  });
}
