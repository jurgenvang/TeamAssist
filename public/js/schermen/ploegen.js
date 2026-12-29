// Ploegen: de lijst, het aanvinken, de synchronisatie en de ledenlijst.

import { api, apiRuw } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { stap, stapKlaar } from '../terug.js';
import { bewaarAlsBestand } from '../bestand.js';
import { toonOpkomst } from './opkomst.js';
import { leesBestand } from './trainingen.js';
import { openPloeg, openAanwezigheid, toonPloegenlijst, huidigePloeg } from './ploeg.js';
import { laadSpelers } from './ploeg-spelers.js';
import { bevestig } from '../vraag.js';

// Vanuit Mijn agenda (T23): welke activiteit moet er opengaan zodra de lijst
// er staat? Het tabblad laadt zichzelf bij het openen; twee keer laden of
// wachten op het eerste zou een wedloop geven, dus gaat de vraag vooraf mee.
let gevraagd = null;

/** @param {{team: string, soort: 'training'|'wedstrijd', id: number}} doel */
export function vraagAanwezigheid(doel) {
  gevraagd = doel;
}

/** Vanuit Aandacht (S59, 0.93.0): die ploeg moet openstaan zodra het tabblad er is. */
export function vraagPloeg(team) {
  gevraagd = { team };
}

export async function laadPloegen() {
  // De lijst komt er opnieuw: wat er openstond, is dicht.
  stapKlaar('aanwezigheid');
  stapKlaar('ploeg');
  const doel = gevraagd;
  gevraagd = null;
  // /api/ploegen, niet /api/admin/teams: die vraagt systeem.beheren, en dan
  // bleef dit tabblad leeg voor een coach die geen beheerder is.
  const uitkomst = await api('/api/ploegen');
  const ploegen = uitkomst.body?.teams ?? [];
  const mag = uitkomst.body?.mag ?? {};
  const magBeheren = mag.beheren === true;

  el('ploegenbeheer').hidden = !magBeheren;
  // Wat enkel een beheerder kan (volgen, reeksen aanmaken, ophalen bij de
  // bond), staat er voor een coach niet: de knop zou een 403 geven. De klasse
  // enkel-beheer volgt `beheer`; met `personen` is een naam ook een knop.
  el('tab-ploegen').dataset.beheer = magBeheren ? '1' : '0';
  el('tab-ploegen').dataset.personen = mag.personen === true ? '1' : '0';
  toonOpkomst(ploegen.length > 1 && mag.ploegwerking !== false);
  // Bij een storing zegt het scherm dat: tot 0.95.0 stond er enkel een lege tabel (0.95.1).
  const mis = uitkomst.status !== 200;
  toon('ploegenleeg', mis ? `Ophalen lukte niet: ${uitkomst.body?.fout ?? 'probeer het straks opnieuw'}` : 'Je begeleidt dit seizoen geen enkele ploeg.', mis);
  el('ploegenleeg').hidden = !mis && ploegen.length > 0;

  el('ploegenlijf').innerHTML = ploegen
    .map(
      (p) => `<tr>
        <td class="enkel-beheer"><input type="checkbox" aria-label="${veilig(p.naam_kort || p.naam)} volgen" data-guid="${veilig(p.guid)}" ${p.gevolgd ? 'checked' : ''}></td>
        <td>${veilig(p.categorie ?? '?')}</td>
        <td><button type="button" class="alslink" data-toon="${veilig(p.guid)}">${veilig(p.naam_kort || p.naam)}</button></td>
        <td class="ploegen">${p.bij_bond ? '' : 'niet meer bij de bond'}</td>
      </tr>`
    )
    .join('');

  // Wie maar één ploeg begeleidt, hoeft ze niet eerst aan te tikken, en heeft dan
  // ook geen lijst om naar terug te keren.
  const enige = !magBeheren && ploegen.length === 1;
  const open = (guid, opties) => openPloeg(ploegen.find((p) => p.guid === guid), { terug: !enige, ploegwerking: mag.ploegwerking !== false, ...opties });
  for (const knop of el('ploegenlijf').querySelectorAll('button[data-toon]')) {
    knop.addEventListener('click', async () => {
      // Van de ene ploeg naar de andere, met de lijst ernaast: dat is één stap terug, geen twee.
      stapKlaar('ploeg');
      stap('ploeg', laadPloegen);
      await open(knop.dataset.toon);
      window.scrollTo(0, 0);
    });
  }
  if (doel && ploegen.some((p) => p.guid === doel.team)) {
    // Pas na het programma: de aanwezigheid toont de activiteit die daar in staat.
    await open(doel.team);
    // Zonder eigen stap: de terugknop brengt je meteen weer bij Mijn agenda.
    if (doel.soort) await openAanwezigheid(doel.soort, doel.id, { metStap: false });
  } else if (enige) await open(ploegen[0].guid);
  else toonPloegenlijst();

  for (const vinkje of el('ploegenlijf').querySelectorAll('input[type=checkbox]')) {
    vinkje.addEventListener('change', async () => {
      const gewild = vinkje.checked;
      vinkje.disabled = true;
      const uit = await api('/api/admin/teams/gevolgd', 'POST', {
        guid: vinkje.dataset.guid,
        gevolgd: gewild,
      });
      vinkje.disabled = false;

      if (uit.status === 200) {
        toon('ploegenplan', `${vinkje.dataset.guid}: ${gewild ? 'gevolgd' : 'niet meer gevolgd'}.`);
        return;
      }
      // Mislukt het, dan springt het vinkje terug: een scherm dat iets anders
      // toont dan de databank is erger dan een foutmelding.
      vinkje.checked = !gewild;
      toon('ploegenplan', `Dat lukte niet (${uit.status}): ${uit.body?.fout ?? 'geen uitleg'}.`, true);
    });
  }
}

// Twee stappen: eerst tonen wat er zou gebeuren, pas na bevestiging uitvoeren.
export async function synchroniseerPloegen() {
  const vak = el('ploegenplan');
  vak.hidden = false;
  vak.textContent = 'Ophalen bij de bond …';

  const proef = await api('/api/admin/teams/sync', 'POST');
  const plan = proef.body;
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${plan?.fout ?? proef.status}`;
    return;
  }

  const samenvatting =
    `${plan.nieuw.length} nieuw, ${plan.gewijzigd.length} gewijzigd, ` +
    `${plan.ongewijzigd.length} ongewijzigd, ${plan.verdwenen.length} niet meer bij de bond` +
    (plan.melding ? `\n\nLet op: ${plan.melding}` : '');

  if (!(await bevestig(`Dit zou er gebeuren:\n\n${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd. ${samenvatting}`;
    return;
  }

  const echt = await api('/api/admin/teams/sync?uitvoeren=1', 'POST');
  vak.textContent = echt.status === 200 ? `Klaar. ${samenvatting}` : 'Uitvoeren lukte niet.';
  await laadPloegen();
}

export async function synchroniseerLeden() {
  const vak = el('ledenplan');
  vak.hidden = false;
  vak.textContent = 'Ophalen bij de bond …';

  const proef = await api('/api/admin/leden/sync', 'POST');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${proef.body?.fout ?? proef.status}`;
    return;
  }

  vak.innerHTML = ledenplanHtml(proef.body);
  el('ledenuitvoeren').addEventListener('click', async (e) => {
    e.target.disabled = true;
    const echt = await api('/api/admin/leden/sync?uitvoeren=1', 'POST');
    vak.textContent = echt.status === 200
      ? `Klaar: ${ledentelling(echt.body)}.`
      : `Uitvoeren lukte niet: ${echt.body?.fout ?? echt.status}`;
  });
}

function ledentelling({ ploegen, totalen: t }) {
  return `${ploegen.length} ploegen, ${t.nieuw} nieuwe personen, ${t.koppelen} gekoppeld aan iemand die er al stond, ` +
    `${t.bijwerken} bijgewerkt, ${t.uit_ploeg} spelers en ${t.rollen_weg} coaches niet meer bij de bond`;
}

/**
 * Wat er zou gebeuren, per ploeg en met namen (0.49.0): enkel aantallen zeggen
 * niet of de bond gelijk heeft. Een ploeg zonder wijziging staat er niet bij.
 */
export function ledenplanHtml(plan) {
  const regel = (titel, namen) => (namen?.length ? `<li><b>${titel}:</b> ${namen.map(veilig).join(', ')}</li>` : '');
  const naam = (x) => `${x.naam_vbl}${x.soort === 'staf' ? ' (coach)' : ''}`;
  const delen = plan.ploegen.map((p) => {
    const regels = p.status === 'fout'
      ? regel('Mislukt', [p.melding])
      : regel('Nieuw', p.nieuw?.map(naam)) + regel('Gekoppeld aan iemand die er al stond', p.koppelen?.map(naam)) +
        regel('Bijgewerkt', p.bijwerken?.map((x) => `${naam(x)}: ${x.verschillen.join(', ')}`)) +
        regel('Niet meer als speler bij de bond', p.uit_ploeg?.map((x) => x.naam)) +
        regel('Niet meer als coach bij de bond', p.rollen_weg?.map((x) => x.naam)) +
        regel('Ontbreekt bij de bond, maar blijft staan', p.genegeerd_uit_ploeg?.map((x) => x.naam)) +
        regel('Overgeslagen, twijfel', p.twijfel?.map((x) => `${x.lid.naam_vbl}: ${x.reden}`));
    return regels ? `<p><b>${veilig(p.naam)}</b></p><ul class="lijst">${regels}</ul>` : '';
  }).join('');
  const vorig = plan.lijkt_op_vorig
    ? `<p class="melding fout"><b>Wacht misschien nog even.</b> ${Number(plan.lijkt_op_vorig)} % van de spelers zit in dezelfde ploeg als vorig seizoen. ` +
      'Vermoedelijk geeft de bond nog de indeling van vorig jaar. Kijk hieronder na voor je uitvoert.</p>'
    : '';
  return `${vorig}<p>Dit zou er gebeuren: ${veilig(ledentelling(plan))}. Er is nog niets gewijzigd.</p>
    ${delen || '<p>Geen enkele ploeg wijzigt.</p>'}
    <button type="button" id="ledenuitvoeren">Uitvoeren</button>`;
}

// --- Sjabloon: e-mail, telefoon en adres -------------------------------------

export async function downloadSjabloon() {
  if (!huidigePloeg()) return;
  const uit = await apiRuw(`/api/admin/sjabloon?team=${encodeURIComponent(huidigePloeg())}`, 'GET');
  if (uit.status !== 200) {
    toon('sjabloonplan', `Downloaden lukte niet (${uit.status}).`, true);
    return;
  }

  bewaarAlsBestand(uit.tekst, `sjabloon-${huidigePloeg().trim()}.csv`);
}

export async function uploadSjabloon() {
  if (!huidigePloeg()) return;
  const invoer = el('sjabloonbestand');
  const bestand = invoer.files?.[0];
  if (!bestand) {
    toon('sjabloonplan', 'Kies eerst een bestand.', true);
    return;
  }

  const vak = el('sjabloonplan');
  vak.hidden = false;
  vak.textContent = 'Bezig …';

  const tekst = await leesBestand(bestand);
  const pad = `/api/admin/sjabloon?team=${encodeURIComponent(huidigePloeg())}`;

  const proef = await apiRuw(pad, 'POST', tekst, 'text/csv');
  if (proef.status !== 200) {
    let melding = `Dat lukte niet (${proef.status}).`;
    try {
      melding = JSON.parse(proef.tekst)?.fout ?? melding;
    } catch {
      /* het antwoord was geen JSON; de generieke melding volstaat */
    }
    vak.textContent = melding;
    return;
  }

  const plan = JSON.parse(proef.tekst);
  const stukken = [
    `${plan.spelerwijzigingen.length} spelers zouden bijgewerkt worden`,
    `${plan.nieuweOuderkoppelingen.length} nieuwe ouderkoppelingen`,
  ];
  if (plan.rijfouten.length) {
    stukken.push(
      `${plan.rijfouten.length} rij(en) met een fout, worden overgeslagen:\n` +
        plan.rijfouten.map((f) => `  regel ${f.regel}: ${f.reden}`).join('\n')
    );
  }
  if (plan.overgeslagenOuders.length) {
    stukken.push(
      `${plan.overgeslagenOuders.length} bestaande ouderkoppeling(en) staan niet meer in het ` +
        'bestand — die blijven staan tenzij je ze zelf ontkoppelt op het persoonsscherm.'
    );
  }
  const samenvatting = stukken.join('\n\n');

  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd.\n\n${samenvatting}`;
    return;
  }

  const echt = await apiRuw(`${pad}&uitvoeren=1`, 'POST', tekst, 'text/csv');
  vak.textContent = echt.status === 200 ? `Klaar.\n\n${samenvatting}` : 'Uitvoeren lukte niet.';
  if (echt.status === 200) await laadSpelers(huidigePloeg());
}
