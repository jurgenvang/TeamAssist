// Beheer → Configuratie → Nieuw seizoen (0.67.0): zien wat er meekomt, starten,
// en daarna wat er nog moet gebeuren. De backend beslist of het mag.

import { api } from '../api.js';
import { el, veilig, toon } from '../hulp.js';
import { bevestig } from '../vraag.js';

const DAGMAAND = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const datum = (iso) => DAGMAAND.format(new Date(`${iso}T00:00:00Z`));
const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;

/** Wat er voor het lopende seizoen nog te doen is. Zuiver, voor de tests. */
export function seizoenStappen({ stand: s }) {
  return [
    { klaar: s.ploegen, tekst: 'Ploegen ophalen bij de bond', waar: 'Ploegen' },
    { klaar: s.gevolgd > 0, tekst: 'Aanvinken welke ploegen de app volgt', waar: 'Ploegen', extra: s.gevolgd ? `${s.gevolgd} gevolgd` : '' },
    { klaar: s.leden, tekst: 'Spelers en staf ophalen', waar: 'Ploegen', extra: s.leden ? '' : 'pas als de bond de nieuwe ploegen kent' },
    { klaar: s.vakanties, tekst: 'Schoolvakanties ophalen', waar: 'Zaalbeheer' },
    { klaar: s.zaaluren, tekst: 'Zalen en hun uren', waar: 'Zaalbeheer' },
    { klaar: s.gevolgd > 0 && !s.zonder_training, tekst: 'Trainingen', waar: 'Trainingen plannen', extra: s.zonder_training ? `${aantal(s.zonder_training, 'ploeg', 'ploegen')} zonder training` : '' },
    { klaar: s.gevolgd > 0 && !s.zonder_coach, tekst: 'Coaches', waar: 'Personen', extra: s.zonder_coach ? `${aantal(s.zonder_coach, 'ploeg', 'ploegen')} zonder coach` : '' },
  ];
}

const keuze = (naam, tekst, uitleg, aan) =>
  `<label class="vinkje"><input type="checkbox" data-mee="${naam}"${aan ? ' checked' : ''}><span>${tekst}<br><span class="klein">${uitleg}</span></span></label>`;

export function seizoenHtml(uit) {
  const { huidig, volgend, vorig, mee, nog, planning: plan } = uit;
  const stappen = seizoenStappen(uit).map((s) =>
    `<li>${s.klaar ? '✓' : '○'} ${s.klaar ? veilig(s.tekst) : `<b>${veilig(s.tekst)}</b>`}<span class="klein"> ` +
    `${s.klaar ? 'klaar' : `nog te doen, bij ${veilig(s.waar)}`}${s.extra ? ` · ${veilig(s.extra)}` : ''}</span></li>`).join('');

  let start = '';
  if (volgend?.bestaat) {
    start = `<h3>Seizoen ${veilig(volgend.naam)}</h3><p>Dit seizoen werd al gestart en staat klaar. Er wordt niets opnieuw overgenomen.</p>`;
  } else if (volgend && !uit.mag_starten) {
    start = `<h3>Seizoen ${veilig(volgend.naam)}</h3><p>Starten kan vanaf ${datum(uit.startbaar_vanaf)}. De ploegen en hun instellingen komen dan mee. Zaaluren, coördinatoren, trainingsuren en begeleiding kies je zelf.</p>`;
  } else if (volgend) {
    const verdwijnt = nog.trainingen + nog.wedstrijden > 0
      ? `<p class="melding fout">Er staan vanaf vandaag nog ${aantal(nog.wedstrijden, 'wedstrijd', 'wedstrijden')} en ${aantal(nog.trainingen, 'training', 'trainingen')} in ${veilig(huidig.naam)}. Na de start staan die in niemands agenda meer.</p>`
      : '';
    start =
      `<h3>Seizoen ${veilig(volgend.naam)} starten</h3>${verdwijnt}` +
      `<p>${aantal(mee.ploegen, 'ploeg komt', 'ploegen komen')} altijd mee, met hun instellingen. Spelers niet: die haal je op bij de bond` +
      `${mee.spelers_club ? `. ${aantal(mee.spelers_club, 'speler die', 'spelers die')} de club zelf toevoegde, voeg je opnieuw toe` : ''}.</p><p>Kies wat er nog meekomt:</p>` +
      keuze('zaaluren', `Zaaluren (${plan ? plan.zaaluren : mee.zaaluren})`, `Wanneer de club welke zaal heeft${plan ? ', zoals je het voor volgend seizoen plande' : ''}.`, true) +
      keuze('coordinatoren', `Coördinatoren (${mee.coordinatoren})`, 'Zij zien dan meteen dezelfde ploegen.', true) +
      (plan?.trainingen
        ? `<p class="melding">Je plande al ${aantal(plan.trainingen, 'training', 'trainingen')} voor ${veilig(volgend.naam)}. Die blijven klaarstaan. Pas ze na de start toe bij Trainingen plannen.</p>${plan.elders ? keuze('trainingsuren', `Trainingsuren buiten de zalen (${plan.elders})`, 'De vaste uren op een andere plaats, een jaar later.', true) : ''}`
        : keuze('trainingsuren', `Trainingsuren (${mee.trainingsuren})`, 'De vaste uren per ploeg, een jaar later. De trainingen zelf maak je daarna per ploeg aan.', false)) +
      keuze('begeleiding', `Coaches en ploegverantwoordelijken die de club zelf aanduidde (${mee.begeleiding})`, 'Zij krijgen toegang tot de gegevens van de nieuwe spelers in die ploeg. Coaches van de bond komen vanzelf.', false);
  }
  const knop = uit.mag_starten ? `<button type="button" id="seizoenstart">Seizoen ${veilig(volgend.naam)} starten</button>` : '';
  const terug = uit.mag_terug ? `<button type="button" class="stil" id="seizoenterug">Terug naar ${veilig(vorig.naam)}</button>` : '';
  return `<h3>Seizoen ${veilig(huidig.naam)}</h3><ul class="lijst seizoenstappen">${stappen}</ul>${start}<p>${knop} ${terug}</p>`;
}

async function wissel(pad, body, knop) {
  knop.disabled = true;
  const r = await api(pad, 'POST', body);
  // Elk scherm toont het actieve seizoen: opnieuw laden is hier het eerlijkst.
  if (r.status === 200) return location.reload();
  knop.disabled = false;
  toon('seizoenmelding', `Dat lukte niet: ${r.body?.fout}`, true);
}

export async function laadSeizoen() {
  const { status, body: uit } = await api('/api/admin/seizoen');
  if (status !== 200) return toon('seizoenmelding', `Laden lukte niet: ${uit?.fout ?? status}`, true);
  el('seizoenmelding').hidden = true;
  const lijf = el('seizoenlijf');
  lijf.innerHTML = seizoenHtml(uit);
  el('seizoenstart')?.addEventListener('click', async (e) => {
    if (!(await bevestig(`Seizoen ${uit.volgend.naam} starten? Iedereen in de club werkt vanaf dan in het nieuwe seizoen. Je kan nog terug tot de eerste leden antwoorden.`, { ja: 'Starten' }))) return;
    const mee = Object.fromEntries([...lijf.querySelectorAll('[data-mee]')].map((v) => [v.dataset.mee, v.checked]));
    wissel('/api/admin/seizoen/start', { seizoen: uit.volgend.code, ...mee }, e.target);
  });
  el('seizoenterug')?.addEventListener('click', async (e) => {
    if (!(await bevestig(`Terug naar ${uit.vorig.naam}? Iedereen ziet dan weer dat seizoen. ${uit.huidig.naam} blijft bewaard.`, { ja: 'Teruggaan' }))) return;
    wissel('/api/admin/seizoen/terug', { seizoen: uit.vorig.code }, e.target);
  });
}
