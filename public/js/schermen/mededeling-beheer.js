// Belangrijk nieuws plaatsen, bij Dagelijks beheer (0.28.0).
//
// Altijd eerst een droogloop: 'Voorbereiden' toont hoeveel mensen het zouden
// krijgen, pas 'Plaatsen' doet het. Dit kan naar de hele club tegelijk gaan.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

function invoer() {
  const tot = el('mededelingtot').value;
  return {
    tekst: el('mededelinginvoer').value,
    link: el('mededelinginvoerlink').value,
    link_tekst: el('mededelinginvoerlinktekst').value,
    // datetime-local is plaatselijke tijd zonder zone; new Date() leest het
    // als plaatselijk, toISOString() maakt er UTC van — zoals de backend het
    // bewaart.
    geldig_tot: tot ? new Date(tot).toISOString() : '',
    doelgroep: el('mededelingdoelgroep').value,
    ploegen: [...el('mededelingploeg').querySelectorAll('[data-ploeg]:checked')].map((v) => v.value),
    bericht: el('mededelingbericht').checked,
  };
}

function werkPloegkeuzeBij() {
  el('mededelingploeg').hidden = el('mededelingdoelgroep').value !== 'ploeg';
}

/** Een standaardeinde een week verder, in de vorm die datetime-local wil. */
function overEenWeek() {
  const d = new Date(Date.now() + 7 * 86400000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

let teams = [];
const naamVan = (guid) => { const t = teams.find((x) => x.guid === guid); return t ? t.naam_kort ?? t.naam : guid; };
const VOOR = { iedereen: 'iedereen', begeleiding: 'de begeleiding' };

/** Een dag en een uur zoals overal in de app; het jaar enkel als het niet dit jaar is. */
export function totWanneer(iso, nu = new Date()) {
  const d = new Date(iso);
  const jaar = d.getFullYear() !== nu.getFullYear() ? { year: 'numeric' } : {};
  return d.toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'long', ...jaar, hour: '2-digit', minute: '2-digit' });
}

/** Wat er nu staat, elk met zijn eigen knop om het weg te halen (C52, 0.93.0). */
export function huidigHtml(lijst, naam = naamVan) {
  if (!lijst.length) return '<p class="klein">Er staat nu geen nieuws.</p>';
  return lijst.map((m) => `<div class="nieuwsregel"><p><strong>Nu zichtbaar:</strong> ${veilig(m.tekst)}</p>
    <p class="klein">Tot ${veilig(totWanneer(m.geldig_tot))}, voor ${veilig(VOOR[m.doelgroep] ?? m.ploegen.map(naam).join(', '))}. ${m.weggeklikt} keer weggeklikt.
    <button type="button" class="alslink" data-nieuwsweg="${Number(m.id)}">Weghalen</button></p></div>`).join('');
}

/** Alle ploegen om aan te vinken, met per leeftijd een knop voor alle ploegen ervan. */
export function ploegenHtml(lijst) {
  const leeftijden = new Map();
  for (const t of lijst) {
    const n = Number(/\d{2}/.exec(t.categorie ?? '')?.[0]);
    if (n) leeftijden.set(n, (leeftijden.get(n) ?? 0) + 1);
  }
  const knoppen = [...leeftijden].filter(([, n]) => n > 1).sort(([a], [b]) => a - b)
    .map(([n, aantal]) => `<button type="button" class="stil" data-leeftijd="${n}">U${n} (${aantal})</button>`).join('');
  return `${knoppen ? `<div class="knoppen leeftijden" role="group" aria-label="Alle ploegen van een leeftijd">${knoppen}</div>` : ''}
    <div class="ploegkeuze">${lijst.map((t) => `<label class="vinkregel"><input type="checkbox" data-ploeg value="${veilig(t.guid)}" data-jaren="${Number(/\d{2}/.exec(t.categorie ?? '')?.[0]) || ''}"> <span>${veilig(t.naam_kort ?? t.naam)}</span></label>`).join('')}</div>`;
}

export async function laadMededelingBeheer() {
  if (!el('mededelingtot').value) el('mededelingtot').value = overEenWeek();
  el('mededelingplaatsen').hidden = true;
  el('mededelingplan').hidden = true;

  const [huidig, ploegen] = await Promise.all([api('/api/admin/mededeling'), api('/api/admin/teams')]);
  teams = (ploegen.body?.teams ?? []).filter((p) => p.gevolgd);
  // Een storing is geen 'er staat nu geen nieuws': dan plaatst iemand het een tweede keer (0.95.1).
  el('mededelinghuidig').innerHTML = huidig.status === 200 ? huidigHtml(huidig.body.mededelingen)
    : `<p class="melding fout">Ophalen lukte niet: ${veilig(huidig.body?.fout ?? 'probeer het straks opnieuw')}</p>`;
  el('mededelingploeg').innerHTML = ploegenHtml(teams);
  werkPloegkeuzeBij();
}

export async function bereidMededelingVoor() {
  const uit = await api('/api/admin/mededeling', 'POST', invoer());
  if (uit.status !== 200) {
    el('mededelingplaatsen').hidden = true;
    return toon('mededelingplan', uit.body?.fout ?? `Fout ${uit.status}`, true);
  }
  const b = uit.body;
  toon(
    'mededelingplan',
    invoer().bericht
      ? `Dit gaat als bericht naar ${b.ontvangers} ${b.ontvangers === 1 ? 'persoon' : 'personen'} met een account` +
          (b.zonder_mail ? ` (${b.zonder_mail} zonder e-mailadres: enkel de banner).` : '.') +
          ' De banner zien ze bovenaan tot de einddatum.'
      : 'Enkel de banner, zonder mail of Mijn berichten.'
  );
  el('mededelingplaatsen').hidden = false;
}

export async function plaatsMededeling() {
  if (!(await bevestig('Dit nieuws nu plaatsen?', { ja: 'Plaatsen' }))) return;
  const uit = await api('/api/admin/mededeling', 'POST', { ...invoer(), uitvoeren: true });
  if (uit.status !== 200) return toon('mededelingplan', uit.body?.fout ?? `Fout ${uit.status}`, true);
  const b = uit.body;
  toon(
    'mededelingplan',
    b.omgeleid
      ? 'Geplaatst. De berichten gingen enkel naar het testadres (Configuratie → Instellingen).'
      : `Geplaatst. ${b.verstuurd} verstuurd${b.uitgesteld ? `, ${b.uitgesteld} ${b.uitgesteld === 1 ? 'vertrekt' : 'vertrekken'} later (daggrens van de mails)` : ''}${b.mislukt ? `, ${b.mislukt} mislukt (zie logboek)` : ''}.`,
    Boolean(b.mislukt)
  );
  if (invoer().bericht) stuurMeldingen(b.id);
  el('mededelingplaatsen').hidden = true;
  el('mededelinginvoer').value = '';
  laadMededelingBeheer();
}

/** Ook als melding (S28): in rondes, want per verzoek kan de app maar een beperkt aantal toestellen aanspreken. */
async function stuurMeldingen(id) {
  let bereikt = 0;
  for (let na = ''; na !== null; ) {
    const uit = await api('/api/admin/mededeling/push', 'POST', { id, na }).catch(() => ({ status: 0 }));
    if (uit.status !== 200) break;
    bereikt += uit.body.bereikt;
    na = uit.body.na;
  }
  if (bereikt) el('mededelingplan').append(` Ook als melding bij ${bereikt} ${bereikt === 1 ? 'persoon' : 'personen'}.`);
}

async function trekIn(id) {
  if (!(await bevestig('Dit nieuws weghalen? Wie het als bericht kreeg, houdt dat bericht.', { ja: 'Weghalen' }))) return;
  await api('/api/admin/mededeling/intrekken', 'POST', { id });
  laadMededelingBeheer();
}

export function koppelMededelingBeheer() {
  el('mededelingdoelgroep').addEventListener('change', werkPloegkeuzeBij);
  el('mededelingvoorbereiden').addEventListener('click', bereidMededelingVoor);
  el('mededelingplaatsen').addEventListener('click', plaatsMededeling);
  el('mededelinghuidig').addEventListener('click', (e) => {
    const id = e.target.closest('[data-nieuwsweg]')?.dataset.nieuwsweg;
    if (id) trekIn(Number(id));
  });
  // Eén tik op U12 vinkt alle ploegen van die leeftijd aan, of weer uit.
  el('mededelingploeg').addEventListener('click', (e) => {
    const jaren = e.target.closest('[data-leeftijd]')?.dataset.leeftijd;
    if (!jaren) return;
    const vakken = [...el('mededelingploeg').querySelectorAll(`[data-jaren="${jaren}"]`)];
    const aan = !vakken.every((v) => v.checked);
    for (const v of vakken) v.checked = aan;
    el('mededelingplaatsen').hidden = true;
  });
  // Na elke wijziging aan het formulier opnieuw voorbereiden: anders zou
  // 'Plaatsen' iets anders kunnen versturen dan de droogloop toonde.
  for (const id of ['mededelinginvoer', 'mededelinginvoerlink', 'mededelinginvoerlinktekst', 'mededelingtot',
    'mededelingdoelgroep', 'mededelingploeg', 'mededelingbericht']) {
    el(id).addEventListener('input', () => { el('mededelingplaatsen').hidden = true; });
  }
}
