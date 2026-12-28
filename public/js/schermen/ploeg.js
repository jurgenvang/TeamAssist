// Eén ploeg (0.58.0), in delen: Programma, Spelers, Bericht (0.70.0) en Instellingen.
//
// Tot 0.58.0 stond alles van een ploeg onder elkaar, onder de lijst van ploegen:
// op een telefoon vier tot vijf schermen, met de trainingen, waarvoor een coach
// komt, helemaal onderaan. Nu vervangt de ploeg de lijst, en de aanwezigheid de
// ploeg: telkens één ding, met een knop terug.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { stap, stapKlaar } from '../terug.js';
import { gegroepeerd, afspraakRegel, gaatNietDoor } from '../kaart.js';
import { lijst } from './agenda.js';
import { activiteitKaart, onthoud, gekendeTraining, toonAanwezigheid } from './aanwezigheid-beheer.js';
import { openWijzigen } from './training-wijzigen.js';
import { laadSpelers, koppelSpelers } from './ploeg-spelers.js';
import { toonBericht } from './ploeg-bericht.js';
import { openNota } from './nota.js';
import { beheerKaart, openVorm, tikActiviteit } from './activiteiten.js';
import { schakelVervoer, vervoerKnop } from './vervoer.js';
import { toonReeksen } from './trainingen.js';

const DELEN = ['programma', 'spelers', 'bericht', 'instellingen'];
const staat = { ploeg: null, deel: 'programma', programma: null, alles: false, scroll: 0 };

export const huidigePloeg = () => staat.ploeg?.guid ?? null;

/** Welke laag staat er: de lijst, de ploeg, of de aanwezigheid bij één activiteit? */
function toonLaag(laag) {
  el('ploegenoverzicht').hidden = laag !== 'lijst';
  el('ploegscherm').hidden = laag !== 'ploeg';
  el('aanwezigheidscherm').hidden = laag !== 'aanwezigheid';
}

export function toonPloegenlijst() {
  staat.ploeg = null;
  toonLaag('lijst');
}

/** @param {{guid, naam}} ploeg  @param {boolean} terug  is er een lijst om naar terug te keren?
 *  @param {boolean} ploegwerking  staat die module uit, dan blijft enkel wie erin zit (0.84.0) */
export async function openPloeg(ploeg, { terug = true, ploegwerking = true } = {}) {
  staat.ploeg = ploeg;
  staat.alles = false;
  staat.programma = null;
  el('ploegnaam').textContent = ploeg.naam_kort || ploeg.naam;
  el('ploegterug').hidden = !terug;
  for (const id of ['programmamelding', 'instellingenmelding', 'reeksenmelding', 'wedstrijdenplan', 'sjabloonplan']) el(id).hidden = true;
  el('programmalijst').innerHTML = '';
  // Pas zichtbaar als het programma zegt dat je het mag.
  el('deelknopbericht').hidden = true;
  el('spelerslijst').innerHTML = '';
  toonLaag('ploeg');
  staat.ploegwerking = ploegwerking;
  el('ploegdelen').hidden = !ploegwerking;
  await toonDeel(ploegwerking ? 'programma' : 'spelers');
}

async function toonDeel(deel) {
  staat.deel = deel;
  for (const d of DELEN) el(`deel-${d}`).hidden = d !== deel;
  for (const knop of el('ploegdelen').querySelectorAll('button')) knop.setAttribute('aria-current', String(knop.dataset.deel === deel));
  const team = staat.ploeg.guid;
  // Elk deel laadt pas als het opengaat, en dan vers.
  if (deel === 'programma') await laadProgramma();
  if (deel === 'spelers') {
    const vandaag = new Date().toLocaleDateString('sv-SE');
    await laadSpelers(team, {
      tellen: staat.ploegwerking,
      ploeg: staat.ploeg.naam_kort || staat.ploeg.naam,
      dagen: () => (staat.programma?.trainingen ?? []).filter((t) => t.datum >= vandaag && ['gepland', 'verplaatst'].includes(t.status)).map((t) => t.datum).sort(),
    });
  }
  if (deel === 'bericht') toonBericht(team);
  if (deel === 'instellingen') await Promise.all([laadInstellingen(), toonReeksen(team)]);
}

// --- Programma ---------------------------------------------------------------

/** 'Komt 8 · niet 2 · geen antwoord 3': wat een coach op voorhand wil weten. */
export function antwoordRegel(a, spelers) {
  if (!spelers) return '';
  const { ja = 0, nee = 0 } = a ?? {};
  const open = Math.max(0, spelers - ja - nee);
  return `<p class="antwoorden"><span data-kleur="ja">Komt <b>${ja}</b></span> <span data-kleur="nee">Niet <b>${nee}</b></span> <span>Geen antwoord <b>${open}</b></span></p>`;
}

/**
 * Trainingen en wedstrijden door elkaar, op datum. Wat nog komt eerst, wat voorbij
 * is dichtgeklapt eronder, het laatste bovenaan.
 */
export function programmaHtml({ trainingen = [], wedstrijden = [], activiteiten = [], mag = {}, vraagt = {}, spelers = 0, antwoorden = [] }, { vandaag, nu = new Date(), alles = false }) {
  const per = new Map(antwoorden.map((a) => [`${a.soort}-${a.id}`, a]));
  const items = [...trainingen.map((a) => ({ ...a, soort: 'training' })), ...wedstrijden.map((a) => ({ ...a, soort: 'wedstrijd' })), ...activiteiten.map((a) => ({ ...a, soort: 'activiteit' }))]
    .sort((a, b) => `${a.datum} ${a.begin}`.localeCompare(`${b.datum} ${b.begin}`));
  const teken = (a) => (a.soort === 'activiteit' ? beheerKaart(a) : activiteitKaart(a.soort, a, {
    label: true,
    // Kan deze training nog gewijzigd worden? De route kijkt het zelf ook na.
    wijzigen: a.soort === 'training' && mag.wijzigen === true && new Date(`${a.datum}T${a.begin}:00`) > nu,
    nota: mag.bericht === true && a.datum >= vandaag && !gaatNietDoor(a),
    // Een ploeg die niets vraagt, heeft ook geen 'geen antwoord'.
    extra: a.datum >= vandaag ? afspraakRegel(a) + (vraagt[a.soort] ? antwoordRegel(per.get(`${a.soort}-${a.id}`), spelers) : '') + (a.soort === 'wedstrijd' ? vervoerKnop(a) : '') : '',
  }));
  const voorbij = items.filter((a) => a.datum < vandaag).reverse();
  return lijst('programma', items.filter((a) => a.datum >= vandaag), teken, alles) +
    (voorbij.length ? `<details class="voorbij"><summary>Voorbij <span class="aantal">${voorbij.length}</span></summary>${gegroepeerd(voorbij, teken)}</details>` : '');
}

function tekenProgramma() {
  const open = el('programmalijst').querySelector('details.voorbij')?.open;
  el('programmalijst').innerHTML = programmaHtml(staat.programma, { vandaag: new Date().toLocaleDateString('sv-SE'), alles: staat.alles });
  if (open) el('programmalijst').querySelector('details.voorbij').open = true;
}

export async function laadProgramma() {
  const team = staat.ploeg?.guid;
  if (!team) return;
  const vraag = `team=${encodeURIComponent(team)}`;
  const [t, w, x] = await Promise.all([api(`/api/admin/trainingen?${vraag}`), api(`/api/admin/wedstrijden?${vraag}`), api(`/api/admin/activiteiten?${vraag}`)]);
  if (team !== huidigePloeg()) return; // intussen een andere ploeg gekozen
  const mis = [t, w].find((r) => r.status !== 200);
  if (mis) {
    // Een halve lijst zou eruitzien als 'er is geen training'.
    el('programmalijst').innerHTML = `<p class="melding fout">Dat lukte niet: ${veilig(String(mis.body?.fout ?? mis.status))}</p>`;
    return;
  }
  staat.programma = { ...t.body, wedstrijden: w.body.wedstrijden ?? [], activiteiten: x.body?.activiteiten ?? [] };
  // Een ploegverantwoordelijke mag dit niet, en krijgt dan ook de knop niet.
  el('actnieuw').hidden = x.body?.maken !== true;
  onthoud('training', staat.programma.trainingen ?? []);
  onthoud('wedstrijd', staat.programma.wedstrijden);
  el('deelknopbericht').hidden = staat.programma.mag?.bericht !== true;
  // Een open vak hoort bij de vorige ploeg.
  el('losblok').hidden = staat.programma.mag?.wijzigen !== true && x.body?.maken !== true;
  el('lostraining').hidden = staat.programma.mag?.wijzigen !== true;
  el('losvak').hidden = true;
  tekenProgramma();
}

/** De eerste vaste training als voorbeeld: meestal is het uur of de zaal hetzelfde. */
export function voorbeeldTraining({ trainingen = [], zalen = [] }) {
  const t = trainingen.find((x) => x.zaal_id && zalen.some((z) => z.id === x.zaal_id)) ?? {};
  return { datum: '', begin: t.begin ?? '', einde: t.einde ?? '', zaal_id: t.zaal_id ?? zalen[0]?.id ?? null, status: 'gepland' };
}

async function naWijziging(tekst) {
  await laadProgramma();
  toon('programmamelding', tekst);
  el('programmamelding').scrollIntoView({ block: 'center' });
}

// --- Instellingen --------------------------------------------------------------

const TERMIJNEN = [[0, 'tot het begint'], [1, 'tot 1 uur ervoor'], [2, 'tot 2 uur ervoor'], [6, 'tot 6 uur ervoor'], [12, 'tot 12 uur ervoor'],
  [24, 'tot 1 dag ervoor'], [48, 'tot 2 dagen ervoor'], [72, 'tot 3 dagen ervoor']];

/** De keuzes, met wat er in de databank staat er altijd bij, ook als het er niet tussen hoort. */
export function termijnOpties(waarde) {
  const alle = waarde === null || TERMIJNEN.some(([u]) => u === waarde) ? TERMIJNEN : [...TERMIJNEN, [waarde, `tot ${waarde} uur ervoor`]].sort((a, b) => a[0] - b[0]);
  return `<option value=""${waarde === null ? ' selected' : ''}>niet vragen</option>` +
    alle.map(([u, tekst]) => `<option value="${u}"${u === waarde ? ' selected' : ''}>${tekst}</option>`).join('');
}

const AFSPRAKEN = [[0, 'geen uur tonen'], [15, '15 minuten vooraf'], [30, '30 minuten vooraf'], [45, '45 minuten vooraf'], [60, '1 uur vooraf'], [75, '1 uur en 15 minuten vooraf'], [90, '1 uur en 30 minuten vooraf']];

/** Zoals termijnOpties: wat er al staat, blijft kiesbaar. */
export function afspraakOpties(waarde) {
  const alle = AFSPRAKEN.some(([m]) => m === waarde) ? AFSPRAKEN : [...AFSPRAKEN, [waarde, `${waarde} minuten vooraf`]].sort((a, b) => a[0] - b[0]);
  return alle.map(([m, tekst]) => `<option value="${m}"${m === waarde ? ' selected' : ''}>${tekst}</option>`).join('');
}

async function laadInstellingen() {
  const team = huidigePloeg();
  const uit = await api(`/api/admin/ploeg/instellingen?team=${encodeURIComponent(team)}`);
  if (team !== huidigePloeg()) return;
  el('ploeginstellingen').hidden = uit.status !== 200;
  if (uit.status !== 200) {
    toon('instellingenmelding', `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
    return;
  }
  el('termijntraining').innerHTML = termijnOpties(uit.body.antwoord_training);
  el('termijnwedstrijd').innerHTML = termijnOpties(uit.body.antwoord_wedstrijd);
  el('selectieaan').checked = uit.body.selectie;
  el('afspraakminuten').innerHTML = afspraakOpties(uit.body.afspraak);
  el('herinneringaan').checked = uit.body.herinnering;
}

async function bewaarInstellingen() {
  const uren = (id) => (el(id).value === '' ? null : Number(el(id).value));
  const uit = await api('/api/admin/ploeg/instellingen', 'POST', {
    team: huidigePloeg(),
    antwoord_training: uren('termijntraining'),
    antwoord_wedstrijd: uren('termijnwedstrijd'),
    selectie: el('selectieaan').checked,
    herinnering: el('herinneringaan').checked,
    afspraak: Number(el('afspraakminuten').value),
  });
  toon('instellingenmelding', uit.status === 200 ? 'Bewaard.' : `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, uit.status !== 200);
}

// --- Aanwezigheid ----------------------------------------------------------------

export async function openAanwezigheid(soort, id, { metStap = true } = {}) {
  if (metStap) stap('aanwezigheid', sluitAanwezigheid);
  staat.scroll = window.scrollY;
  toonLaag('aanwezigheid');
  await toonAanwezigheid(soort, id);
  el('aanwezigheidterug').scrollIntoView({ block: 'center' });
}

async function sluitAanwezigheid() {
  stapKlaar('aanwezigheid');
  toonLaag('ploeg');
  // De antwoorden of de selectie kunnen intussen anders zijn.
  await laadProgramma();
  window.scrollTo(0, staat.scroll);
}

export function koppelPloeg({ terug }) {
  koppelSpelers();
  el('ploegterug').addEventListener('click', terug);
  el('aanwezigheidterug').addEventListener('click', sluitAanwezigheid);
  el('ploegdelen').addEventListener('click', (e) => {
    const knop = e.target.closest('button[data-deel]');
    if (knop) toonDeel(knop.dataset.deel);
  });
  el('ploeginstellingenbewaren').addEventListener('click', bewaarInstellingen);
  // Wie met een selectie werkt, moet zijn lijst kunnen maken voor de dag zelf.
  el('selectieaan').addEventListener('change', () => {
    const keuze = el('termijnwedstrijd');
    if (!el('selectieaan').checked || keuze.value === '' || Number(keuze.value) >= 48) return;
    keuze.value = '48';
    toon('instellingenmelding', 'Het antwoorden voor een wedstrijd staat nu op 2 dagen ervoor, zodat je op tijd weet wie kan. Pas het aan als je dat anders wil, en bewaar.');
  });
  el('lostraining').addEventListener('click', () => {
    // De melding van een vorige wijziging gaat over iets anders.
    el('programmamelding').hidden = true;
    openWijzigen(el('losvak'), voorbeeldTraining(staat.programma), { zalen: staat.programma.zalen ?? [], team: huidigePloeg(), klaar: naWijziging });
  });
  el('actnieuw').addEventListener('click', () => {
    el('programmamelding').hidden = true;
    openVorm(el('losvak'), {}, { team: huidigePloeg(), klaar: naWijziging });
  });
  el('programmalijst').addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.vervoer) schakelVervoer(knop, laadProgramma);
    else if (await tikActiviteit(knop, { activiteiten: staat.programma.activiteiten, klaar: naWijziging })) return;
    else if (knop.dataset.meer) {
      staat.alles = !staat.alles;
      tekenProgramma();
    } else if (knop.dataset.nota) {
      const { nota: soort } = knop.dataset;
      const id = Number(knop.dataset.id);
      const a = (soort === 'training' ? staat.programma.trainingen : staat.programma.wedstrijden).find((x) => x.id === id);
      openNota(knop.closest('article').querySelector('[data-notavak]'), { soort, id, nota: a?.nota ?? '', klaar: naWijziging });
    } else if (knop.dataset.aanwezigheid) openAanwezigheid(knop.dataset.aanwezigheid, Number(knop.dataset.id));
    else if (knop.dataset.trainingWijzigen) {
      openWijzigen(knop.closest('article').querySelector('[data-wijzigvak]'), gekendeTraining(Number(knop.dataset.trainingWijzigen)), {
        zalen: staat.programma.zalen ?? [],
        klaar: naWijziging,
      });
    }
  });
}
