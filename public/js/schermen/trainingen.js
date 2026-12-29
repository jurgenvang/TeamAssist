// Periodes, trainingsreeksen en de sjablonen. De zalen zelf: zaalbeheer.js.

import { api, apiRuw, foutUit } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';
import { bewaarStarts } from './trainingsstart.js';
import { bevestig } from '../vraag.js';

const DAGNAMEN = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

export async function laadPeriodes() {
  const uitkomst = await api('/api/admin/periodes');
  if (uitkomst.status !== 200) return;
  el('periodeslijf').innerHTML = uitkomst.body.periodes
    .map(
      (p) => `<tr>
        <td>${veilig(p.naam)}</td>
        <td>${veilig(p.van)} — ${veilig(p.tot)}</td>
        <td>${veilig(p.soort)}</td>
        <td>${veilig(p.doelgroep)}</td>
        <td class="ploegen">${p.bron === 'club' ? 'handmatig' : 'opgehaald'}</td>
        <td>${
          p.bron === 'club'
            ? `<button type="button" class="stil" data-periode-verwijderen="${p.id}">Verwijderen</button>`
            : ''
        }</td>
      </tr>`
    )
    .join('') || '<tr><td colspan="6" class="klein">Nog geen vakanties of examens.</td></tr>';

  for (const knop of el('periodeslijf').querySelectorAll('[data-periode-verwijderen]')) {
    knop.addEventListener('click', async () => {
      if (!(await bevestig('Deze periode verwijderen?', { ja: 'Verwijderen', gevaar: true }))) return;
      const uit = await api('/api/admin/periodes/verwijderen', 'POST', { id: Number(knop.dataset.periodeVerwijderen) });
      if (uit.status === 200) await laadPeriodes();
      else toon('periodesplan', `Dat lukte niet: ${uit.body?.fout}`, true);
    });
  }
}

export async function maakPeriode() {
  const body = {
    naam: el('periodenaam').value.trim(),
    van: el('periodevan').value,
    tot: el('periodetot').value,
    soort: el('periodesoort').value,
    doelgroep: el('periodedoelgroep').value,
  };
  if (!body.naam || !body.van || !body.tot) {
    toon('periodesplan', 'Naam, van en tot zijn verplicht.', true);
    return;
  }
  const uit = await api('/api/admin/periodes', 'POST', body);
  toon('periodesplan', uit.status === 200 ? 'Aangemaakt.' : `Dat lukte niet: ${uit.body?.fout}`, uit.status !== 200);
  if (uit.status === 200) {
    el('periodenaam').value = '';
    el('periodevan').value = '';
    el('periodetot').value = '';
    await laadPeriodes();
  }
}

export async function synchroniseerVakanties() {
  const vak = el('periodesplan');
  vak.hidden = false;
  vak.textContent = 'Ophalen bij OpenHolidays …';

  const proef = await api('/api/admin/periodes/sync', 'POST');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${proef.body?.fout}`;
    return;
  }
  const samenvatting = `${proef.body.gevonden} gevonden, ${proef.body.nieuw} nieuw, ${proef.body.ongewijzigd} ongewijzigd.`;
  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd. ${samenvatting}`;
    return;
  }
  const echt = await api('/api/admin/periodes/sync?uitvoeren=1', 'POST');
  vak.textContent = echt.status === 200 ? `Klaar. ${samenvatting}` : `Uitvoeren lukte niet: ${echt.body?.fout}`;
  await laadPeriodes();
}

export async function synchroniseerFeestdagen() {
  const vak = el('periodesplan');
  vak.hidden = false;
  vak.textContent = 'Feestdagen ophalen bij OpenHolidays …';

  const proef = await api('/api/admin/periodes/feestdagen-sync', 'POST');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${proef.body?.fout}`;
    return;
  }
  const samenvatting = `${proef.body.gevonden} gevonden, ${proef.body.nieuw} nieuw, ${proef.body.ongewijzigd} ongewijzigd.`;
  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd. ${samenvatting}`;
    return;
  }
  const echt = await api('/api/admin/periodes/feestdagen-sync?uitvoeren=1', 'POST');
  vak.textContent = echt.status === 200 ? `Klaar. ${samenvatting}` : `Uitvoeren lukte niet: ${echt.body?.fout}`;
  await laadPeriodes();
}

// --- Wedstrijden per ploeg ---------------------------------------------------

function wedstrijdenSyncUrl(teamGuid, uitvoeren) {
  const vraag = new URLSearchParams();
  if (teamGuid) vraag.set('team', teamGuid);
  if (uitvoeren) vraag.set('uitvoeren', '1');
  const tekst = vraag.toString();
  return `/api/admin/wedstrijden/sync${tekst ? `?${tekst}` : ''}`;
}

export async function synchroniseerWedstrijden(teamGuid) {
  const vak = el('wedstrijdenplan');
  vak.hidden = false;
  vak.textContent = 'Ophalen bij de bond …';

  const proef = await api(wedstrijdenSyncUrl(teamGuid, false), 'POST');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${proef.body?.fout}`;
    return;
  }
  const t = proef.body.totalen;
  const samenvatting =
    `${proef.body.ploegen.length} ploegen: ${t.nieuw} nieuw, ${t.gewijzigd} gewijzigd, ` +
    `${t.uitslag_bijgewerkt} uitslagen bijgewerkt, ${t.verdwenen} niet meer bij de bond` +
    (t.zonder_moment ? `, ${t.zonder_moment} nog zonder datum of uur` : '');

  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd. ${samenvatting}`;
    return;
  }
  const echt = await api(wedstrijdenSyncUrl(teamGuid, true), 'POST');
  vak.textContent = echt.status === 200 ? `Klaar. ${samenvatting}` : `Uitvoeren lukte niet: ${echt.body?.fout}`;
}

// --- Trainingsreeksen per ploeg ---------------------------------------------

let huidigTeam = null;

/** '2026-09-01' → '1 september 2026' */
const jaarDag = (iso) => `${dagTitel(iso).split(' ').slice(1).join(' ')} ${iso.slice(0, 4)}`;

export async function toonReeksen(teamGuid) {
  huidigTeam = teamGuid;
  const uitkomst = await api(`/api/admin/trainingsreeksen?team=${encodeURIComponent(teamGuid)}`);
  if (uitkomst.status !== 200) return;

  const { begin, grenzen } = uitkomst.body;
  Object.assign(el('ploegstart'), { value: begin ?? '', min: grenzen.van, max: grenzen.tot });
  // Een nieuwe reeks begint gewoonlijk met de andere mee.
  el('reeksvan').value = begin ?? '';
  el('geenreeksen').hidden = uitkomst.body.reeksen.length > 0;
  el('reeksenlijf').closest('table').hidden = !uitkomst.body.reeksen.length;
  el('reeksenlijf').innerHTML = uitkomst.body.reeksen
    .map(
      (r) => `<tr>
        <td>${DAGNAMEN[r.weekdag]} ${veilig(r.begin)}-${veilig(r.einde)}</td>
        <td>${veilig(r.zaal_naam ?? r.locatie_tekst ?? '')}</td>
        <td>${veilig(jaarDag(r.van))} tot ${veilig(jaarDag(r.tot))}</td>
        <td class="enkel-beheer"><button type="button" data-genereer="${r.id}">Trainingen genereren</button></td>
        <td class="enkel-beheer"><button type="button" class="stil" data-stop="${r.id}">Stoppen</button></td>
      </tr>`
    )
    .join('');

  for (const knop of el('reeksenlijf').querySelectorAll('button[data-genereer]')) {
    knop.addEventListener('click', () => genereerVoorReeks(knop.dataset.genereer));
  }
  for (const knop of el('reeksenlijf').querySelectorAll('button[data-stop]')) {
    knop.addEventListener('click', async () => {
      if (!(await bevestig('Deze reeks stoppen? Bestaande trainingen blijven staan.', { ja: 'Stoppen' }))) return;
      await api('/api/admin/trainingsreeksen/stoppen', 'POST', { id: Number(knop.dataset.stop) });
      await toonReeksen(huidigTeam);
    });
  }
}

export async function wijzigPloegstart() {
  const datum = el('ploegstart').value;
  if (!huidigTeam || !datum) return toon('reeksenmelding', 'Kies eerst een dag.', true);
  if (await bewaarStarts([{ team: huidigTeam, datum }], 'reeksenmelding')) await toonReeksen(huidigTeam);
}

async function genereerVoorReeks(reeksId) {
  const vak = el('reeksenmelding');
  vak.hidden = false;
  vak.textContent = 'Bezig …';

  const proef = await api(`/api/admin/trainingsreeksen/genereren?reeks=${reeksId}`, 'POST');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${proef.body?.fout}`;
    return;
  }
  const p = proef.body;
  const samenvatting =
    `${p.nieuw.length} nieuw of bijgewerkt, ${p.ongewijzigd.length} ongewijzigd, ` +
    `${p.behouden.length} handmatig gewijzigd (blijft staan), ` +
    `${p.overgeslagen_vakantie.length} vakantie, ${p.overgeslagen_sluiting.length} zaalsluiting`;

  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd. ${samenvatting}`;
    return;
  }
  const echt = await api(`/api/admin/trainingsreeksen/genereren?reeks=${reeksId}&uitvoeren=1`, 'POST');
  vak.textContent = echt.status === 200 ? `Klaar. ${samenvatting}` : `Uitvoeren lukte niet: ${echt.body?.fout}`;
}

export async function maakReeks() {
  if (!huidigTeam) return;
  const body = {
    team_guid: huidigTeam,
    weekdag: Number(el('reeksweekdag').value),
    begin: el('reeksbegin').value,
    einde: el('reekseinde').value,
    zaal_id: el('reekszaal').value || null,
    locatie_tekst: el('reekslocatie').value.trim() || null,
    van: el('reeksvan').value,
    tot: el('reekstot').value,
  };
  const uit = await api('/api/admin/trainingsreeksen', 'POST', body);
  toon('reeksenmelding', uit.status === 200 ? 'Reeks aangemaakt.' : `Dat lukte niet: ${uit.body?.fout}`, uit.status !== 200);
  if (uit.status === 200) await toonReeksen(huidigTeam);
}

// --- Zaaluren-sjabloon --------------------------------------------------

export async function downloadCsv(pad, bestandsnaam, meldingId) {
  const uit = await apiRuw(pad, 'GET');
  if (uit.status !== 200) {
    toon(meldingId, `Downloaden lukte niet: ${foutUit(uit.tekst)}.`, true);
    return;
  }
  // De browser haalt de BOM weg bij het lezen, en zonder toont Excel é als Ã©.
  const blob = new Blob(['\uFEFF', uit.tekst.replace(/^\uFEFF/, '')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = bestandsnaam;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * De tekst van een CSV-bestand. Excel op Windows bewaart 'CSV' niet als UTF-8:
 * zonder terugval werd 'Coördinator' daar 'Co�rdinator' (0.52.0).
 */
export async function leesBestand(bestand) {
  const bytes = await bestand.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export async function downloadZaalsjabloon() {
  await downloadCsv('/api/admin/zalen/sjabloon', 'sjabloon-zaaluren.csv', 'zaalsjabloonplan');
}

export async function uploadZaalsjabloon() {
  const bestand = el('zaalsjabloonbestand').files?.[0];
  if (!bestand) {
    toon('zaalsjabloonplan', 'Kies eerst een bestand.', true);
    return;
  }
  const vak = el('zaalsjabloonplan');
  vak.hidden = false;
  vak.textContent = 'Bezig …';

  const tekst = await leesBestand(bestand);
  const proef = await apiRuw('/api/admin/zalen/sjabloon', 'POST', tekst, 'text/csv');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${foutUit(proef.tekst)}.`;
    return;
  }
  const plan = JSON.parse(proef.tekst);
  const stukken = [
    `${plan.nieuweZalen.length} nieuwe zalen: ${plan.nieuweZalen.join(', ') || '—'}`,
    `${plan.nieuweBlokken.length} nieuwe blokken`,
    `${plan.gewijzigdeBlokken.length} blokken met een ander aantal terreinen`,
    `${plan.ongewijzigd.length} ongewijzigd`,
  ];
  if (plan.rijfouten.length) {
    stukken.push(
      `${plan.rijfouten.length} rij(en) met een fout:\n` + plan.rijfouten.map((f) => `  regel ${f.regel}: ${f.reden}`).join('\n')
    );
  }
  if (plan.verdwenenBlokken.length) {
    stukken.push(`${plan.verdwenenBlokken.length} bestaand(e) blok(ken) staan niet meer in het bestand — blijven staan.`);
  }
  const samenvatting = stukken.join('\n\n');

  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd.\n\n${samenvatting}`;
    return;
  }
  const echt = await apiRuw('/api/admin/zalen/sjabloon?uitvoeren=1', 'POST', tekst, 'text/csv');
  vak.textContent = echt.status === 200 ? `Klaar.\n\n${samenvatting}` : `Uitvoeren lukte niet: ${foutUit(echt.tekst)}.`;
  if (echt.status === 200) await laadZalen();
}

// --- Trainingsuren-sjabloon ----------------------------------------------

export async function downloadReeksensjabloon() {
  await downloadCsv('/api/admin/trainingsreeksen/sjabloon', 'sjabloon-trainingsuren.csv', 'reeksensjabloonplan');
}

export async function uploadReeksensjabloon() {
  const bestand = el('reeksensjabloonbestand').files?.[0];
  if (!bestand) {
    toon('reeksensjabloonplan', 'Kies eerst een bestand.', true);
    return;
  }
  const vak = el('reeksensjabloonplan');
  vak.hidden = false;
  vak.textContent = 'Bezig …';

  const tekst = await leesBestand(bestand);
  const proef = await apiRuw('/api/admin/trainingsreeksen/sjabloon', 'POST', tekst, 'text/csv');
  if (proef.status !== 200) {
    vak.textContent = `Dat lukte niet: ${foutUit(proef.tekst)}.`;
    return;
  }
  const plan = JSON.parse(proef.tekst);
  const stukken = [
    `${plan.nieuweReeksen.length} nieuwe reeksen`,
    `${plan.ongewijzigd.length} ongewijzigd`,
  ];
  if (plan.onbekendeTeams.length) {
    stukken.push(
      `${plan.onbekendeTeams.length} rij(en) met een onbekend team (overgeslagen, geen fout):\n` +
        plan.onbekendeTeams.map((t) => `  regel ${t.regel}: '${t.team_naam}'`).join('\n')
    );
  }
  if (plan.onbekendeZalen.length) {
    stukken.push(
      `${plan.onbekendeZalen.length} rij(en) met een onbekende zaal:\n` +
        plan.onbekendeZalen.map((z) => `  regel ${z.regel}: '${z.zaal_naam}' (${z.team_naam})`).join('\n')
    );
  }
  if (plan.rijfouten.length) {
    stukken.push(
      `${plan.rijfouten.length} rij(en) met een fout:\n` + plan.rijfouten.map((f) => `  regel ${f.regel}: ${f.reden}`).join('\n')
    );
  }
  if (plan.verdwenenReeksen.length) {
    stukken.push(`${plan.verdwenenReeksen.length} bestaande reeks(en) staan niet meer in het bestand — blijven actief.`);
  }
  const samenvatting = stukken.join('\n\n');

  if (!(await bevestig(`${samenvatting}\n\nUitvoeren?`, { ja: 'Uitvoeren' }))) {
    vak.textContent = `Niets gewijzigd.\n\n${samenvatting}`;
    return;
  }
  const echt = await apiRuw('/api/admin/trainingsreeksen/sjabloon?uitvoeren=1', 'POST', tekst, 'text/csv');
  vak.textContent = echt.status === 200 ? `Klaar.\n\n${samenvatting}` : `Uitvoeren lukte niet: ${foutUit(echt.tekst)}.`;
}
