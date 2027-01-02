// De welkomstmail (0.53.0): naar een groep vanuit Beheer, of naar
// één persoon vanuit zijn fiche. Dezelfde route en hetzelfde voorbeeld.
//
// Altijd eerst voorbereiden: je ziet wie ze krijgt, wie niet en waarom, en de
// tekst zoals de eerste ontvanger hem krijgt. Pas daarna staat 'Versturen' er.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

const PAD = '/api/admin/welkom';
const mensen = (n) => `${n} ${n === 1 ? 'persoon' : 'personen'}`;

/** Wat er zou vertrekken. Zuiver, dus te testen zonder browser. */
export function planHtml(b) {
  const delen = [];
  if (b.account) delen.push('<p>Deze persoon meldde zich al eens aan.</p>');
  if (b.verwelkomd_op) delen.push('<p>Deze persoon kreeg de welkomstmail al. Je stuurt ze nu opnieuw.</p>');

  const n = b.ontvangers.length;
  if (n) {
    delen.push(`<p><b>${n === 1 ? `${veilig(b.ontvangers[0])} krijgt` : `${mensen(n)} krijgen`} de welkomstmail.</b></p>`);
    if (n > 1) delen.push(`<details><summary>Wie</summary><p class="klein">${b.ontvangers.map(veilig).join(', ')}</p></details>`);
  } else {
    delen.push('<p><b>Niemand in deze groep moet de welkomstmail nog krijgen.</b></p>');
  }

  const niet = [
    b.heeft_account && `${b.heeft_account} met een account`,
    b.al_verwelkomd && `${b.al_verwelkomd} die ze al ${b.al_verwelkomd === 1 ? 'kreeg' : 'kregen'}`,
    b.zonder_mail && `${b.zonder_mail} zonder e-mailadres`,
  ].filter(Boolean);
  if (niet.length) delen.push(`<p class="klein">Niet: ${niet.join(', ')}.</p>`);

  if (b.voorbeeld) {
    delen.push(`<details open><summary>${n > 1 ? `Voorbeeld: de mail aan ${veilig(b.voorbeeld.voor)}` : 'De mail'}</summary>
      ${b.voorbeeld.drietalig ? `<p class="klein">${b.voorbeeld.drietalig === 1 ? 'Eén ontvanger koos' : `${b.voorbeeld.drietalig} ontvangers kozen`} nog geen taal: die mail is in het Nederlands, het Frans en het Engels.</p>` : ''}
      <p class="mailvoorbeeld">${veilig(b.voorbeeld.tekst)}</p></details>`);
  }
  return delen.join('');
}

/** Wat er gebeurd is, in één zin. */
export function uitkomstTekst(b) {
  if (b.reden === 'modus uit') return { tekst: 'Er is niets verstuurd: berichten gaan nu naar niemand (Beheer → Club → Instellingen).', fout: true };
  if (b.reden === 'geen omleidadres') return { tekst: 'Er is niets verstuurd: berichten gaan enkel naar het testadres, maar er is er geen ingevuld (Beheer → Club → Instellingen).', fout: true };
  if (b.omgeleid) {
    return { tekst: 'Eén voorbeeld ging naar het testadres: berichten gaan nog niet naar de leden zelf. De ontvangers kregen niets, en tellen dus nog mee voor een volgende keer.', fout: false };
  }
  if (b.mislukt) {
    return { tekst: `${b.verstuurd} verstuurd, ${b.mislukt} mislukt (zie het logboek). Wie ze niet kreeg, zit er een volgende keer weer bij.`, fout: true };
  }
  return { tekst: b.uitgesteld ? `${b.verstuurd} verstuurd. ${b.uitgesteld} ${b.uitgesteld === 1 ? 'vertrekt' : 'vertrekken'} later, zodra de daggrens van de mails het toelaat.` : b.verstuurd ? `Verstuurd naar ${mensen(b.verstuurd)}.` : 'Er was niemand meer om de mail naar te sturen.', fout: false };
}

/**
 * Koppelt één blok: de knoppen `${id}voorbereiden` en `${id}versturen`, en het
 * vak `${id}plan`. `vraag` levert de body, of een zin als er iets ontbreekt.
 */
function koppelBlok(id, vraag) {
  const verstuurknop = el(`${id}versturen`);
  // Wat er voorbereid werd, en niets anders: wijzigt er intussen iets aan het
  // formulier, dan vertrekt nog altijd wat op het scherm staat.
  let klaar = null;

  el(`${id}voorbereiden`).addEventListener('click', async () => {
    klaar = null;
    verstuurknop.hidden = true;
    const body = vraag();
    if (typeof body === 'string') return toon(`${id}plan`, body, true);
    const uit = await api(PAD, 'POST', body);
    if (uit.status !== 200) return toon(`${id}plan`, uit.body?.fout, true);
    toon(`${id}plan`, '');
    el(`${id}plan`).innerHTML = planHtml(uit.body);
    if (uit.body.ontvangers.length) {
      klaar = { body, aantal: uit.body.ontvangers.length };
      verstuurknop.hidden = false;
    }
  });

  verstuurknop.addEventListener('click', async () => {
    if (!klaar || !(await bevestig(`De welkomstmail nu versturen naar ${mensen(klaar.aantal)}?`, { ja: 'Versturen' }))) return;
    const { body } = klaar;
    // Meteen weg: een tweede tik mag geen tweede mail geven.
    klaar = null;
    verstuurknop.hidden = true;
    toon(`${id}plan`, 'Bezig …');
    const uit = await api(PAD, 'POST', { ...body, uitvoeren: true });
    if (uit.status !== 200) return toon(`${id}plan`, uit.body?.fout, true);
    const u = uitkomstTekst(uit.body);
    toon(`${id}plan`, u.tekst, u.fout);
  });

  return () => {
    klaar = null;
    verstuurknop.hidden = true;
    el(`${id}plan`).hidden = true;
  };
}

export async function laadWelkom() {
  const uit = await api('/api/admin/teams');
  el('welkomploeg').innerHTML =
    '<option value="">— kies een ploeg —</option>' +
    (uit.body?.teams ?? [])
      .filter((p) => p.gevolgd)
      .map((p) => `<option value="${veilig(p.guid)}">${veilig(p.naam_kort ?? p.naam)}</option>`)
      .join('');
}

/**
 * @param {() => string|null} persoonId  wie er op de fiche openstaat
 * @returns {{sluitFiche: () => void}}  op te roepen als er een andere fiche opent
 */
export function koppelWelkom(persoonId) {
  const wis = koppelBlok('welkom', () => {
    const groep = el('welkomgroep').value;
    const team_guid = el('welkomploeg').value;
    if (groep === 'ploeg' && !team_guid) return 'Kies de ploeg.';
    return { groep, team_guid: groep === 'ploeg' ? team_guid : undefined, extra: el('welkomextra').value };
  });
  el('welkomgroep').addEventListener('change', () => {
    el('welkomploeg').hidden = el('welkomgroep').value !== 'ploeg';
  });
  // Zoals bij een mededeling: na een wijziging opnieuw voorbereiden.
  for (const id of ['welkomgroep', 'welkomploeg', 'welkomextra']) el(id).addEventListener('input', wis);

  return { sluitFiche: koppelBlok('persoonwelkom', () => ({ persoon_id: persoonId() })) };
}
