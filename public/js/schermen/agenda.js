// Mijn agenda (T21): de trainingen en wedstrijden van je ploeg, de
// wedstrijden die je fluit en je taken bij een wedstrijd, in één lijst per
// dag — voor een ouder die van het hele gezin, met de voornaam bij elk item.
// Bovenaan wie je wil zien en wat nog wacht (0.59.0, gezin.js).
//
// Elke activiteit is de gedeelde kaart (kaart.js), met een label voor het
// type. De rand zegt hoe het ervoor staat, zoals in YOAssist: geel = nog niet
// ingevuld, groen = je komt (of het ligt vast), rood = je komt niet.
//
// Wat hier kan, per type (beslist met Jurgen, 10 november 2026):
//  - training en wedstrijd: aanwezig of afwezig opgeven, met een reden bij
//    afwezig; een uitsluiting door de coach blijft zichtbaar;
//  - fluiten en taak: enkel tonen en een probleem melden. Beschikbaarheid
//    opgeven blijft in Beschikbaarheden; bovenaan staat hoeveel er nog wacht.
// Daaronder, voor wie een ploeg begeleidt, een lijst per functie (T23): de
// trainingen en wedstrijden van die ploeg, met een link naar de aanwezigheid.
// Een gezin ziet elke activiteit één keer (S70, 0.97.0), met een regel per persoon. Wie al
// antwoordde, staat er op één regel, met *Wijzigen*.
//
// Een botsing tussen spelen en fluiten berekent de backend (routes/agenda.js);
// hier staat ze enkel bij beide kaarten.

import { api, netstand } from '../api.js';
import { el, meldKort, veilig } from '../hulp.js';
import { grensMaand } from '../officials-hulp.js';
import { taakHtml, taakIcoon, TAAKVOLGORDE } from '../iconen.js';
import { kaart, gegroepeerd, sectieKop, statusRegel, afspraakRegel, notaRegel, gaatNietDoor, dagTitel } from '../kaart.js';
import { bondKaart, kiesOfficial } from './aanduidingen.js';
import { koppelAfwezig, openAfwezig, toonAfwezig } from './afwezig.js';
import { koppelBlijven, toonBlijf } from './blijven.js';
import { keuzeHtml, maandHtml, maandPlus, maandagVan, plus, weekHtml, WEERGAVEN } from './agenda-weergave.js';
import { koppelBussen, volgBussen } from './bus.js';
import { schakelVervoer, vervoerKnop } from './vervoer.js';
import { REDENEN, MAX_SAMEN, redenKeuzes, wieTekst, personenIn, filterHtml, vanSoort, soortenIn, wachtendHtml, samenTekst, zonderPloegTekst, metTaken, perActiviteit } from './gezin.js';
import { bevestig, vraagTekst, zeg } from '../vraag.js';

// `alles`: in welke lijsten toont iemand ook wat later komt? Per lijst apart:
// wie zijn eigen agenda verder openklapt, vraagt niet om die van zijn ploegen.
// `wie`: van wie van het gezin (null = iedereen). `samen`: het formulier om
// meerdere tegelijk te beantwoorden, of null als het dicht is.
// `soort` (S41): trainingen, wedstrijden, … (null = alles); niet onthouden, zodat niemand morgen iets mist.
// `weergave` (S21): lijst, week of maand, met waar je in de week of maand staat.
const staat = { gegevens: null, alles: new Set(), afwezig: null, wie: null, soort: null, filter: false, samen: null, weergave: null, maandag: null, maand: null, dag: null, open: new Set(), wijs: null, wijzig: null };
/** De kaart waar iemand vanuit een bericht naartoe kwam (S48), krijgt een rand. */
const merk = (sleutel) => ({ sleutel, wijs: staat.wijs === sleutel ? 'ja' : null });

const FUNCTIES = { COACH: 'Als coach', COORD: 'Als coördinator', PLOEGV: 'Als ploegverantwoordelijke' };
let naarAanwezigheid = () => {};
let naarAanduidingen = () => {};

/** De toestand voor de rand van de kaart, uit wat er van dit item gekend is. */
export function toestandVan(it) {
  if (it.soort === 'fluiten' || it.soort === 'taak') return 'ja';
  if (gaatNietDoor(it)) return 'weg';
  if (it.uitgesloten || it.opgave_status === 'afwezig') return 'nee';
  if (it.geselecteerd === false) return null; // hoeft er niet te zijn
  if (it.opgave_status === 'aanwezig') return it.inschrijving?.wacht ? null : 'ja';
  // Geel vraagt om een antwoord, en dat kan hier niet meer (0.58.0).
  // Inschrijven is een aanbod (C44): wie niets zegt, komt niet, en daar hoeft niemand op te wachten.
  return it.antwoord_kan === false || it.inschrijving ? null : 'open';
}

/** De rand van een kaart voor meer dan één: geel zolang er iemand niet antwoordde, rood als niemand komt. */
export function toestandSamen(leden) {
  const alle = leden.map(toestandVan);
  return ['weg', 'open', 'ja', 'nee'].find((x) => alle.includes(x)) ?? null;
}

/** Bij welke ploeg volgend seizoen (C45), eens de club het bekendmaakte. */
export function volgendHtml(v) {
  if (!v?.wie?.length) return '';
  return `<h2>${`Volgend seizoen (${veilig(v.seizoen)})`}</h2>${v.wie.map((w) => `<p>${w.ik ? `Je speelt bij <b translate="no">${veilig(w.ploeg)}</b>.` : `<b translate="no">${veilig(w.naam)}</b> speelt bij <b translate="no">${veilig(w.ploeg)}</b>.`}</p>`).join('')}`;
}

/** Haalt de agenda op, en zegt of er iets te tonen is. */
export async function laadAgenda() {
  const blok = el('agendablok');
  const uit = await api('/api/mij/agenda');
  // Ook voor wie nu nog in geen enkele ploeg zit, en dus geen agenda heeft (C45).
  const straks = volgendHtml(uit.body?.volgend_seizoen);
  toonBlijf(uit.body?.blijf);
  el('volgendseizoen').innerHTML = straks;
  el('volgendseizoen').hidden = !straks;
  if (uit.status !== 200 || !uit.body.tonen) {
    blok.hidden = true;
    // Bij een fout is het niet geweten: dan liever niets beweren.
    return uit.status === 200 ? false : null;
  }
  blok.hidden = false;
  staat.gegevens = uit.body;
  staat.weergave ??= uit.body.weergave ?? 'lijst';
  toonAfwezig(uit.body);
  teken();
  haalVoorStraks(uit.body);
  return true;
}

/**
 * De aanwezigheid van vandaag alvast ophalen voor wie een ploeg begeleidt (C34): in de
 * zaal zelf is er soms geen internet, en dan is het te laat.
 */
export function voorStraks({ begeleiding = [], ploegwerking }, vandaag, max = 3) {
  if (!ploegwerking) return [];
  const items = begeleiding.filter((b) => b.functie === 'COACH').flatMap((b) => b.agenda)
    .filter((it) => it.datum === vandaag && !gaatNietDoor(it) && ['training', 'wedstrijd'].includes(it.soort)).slice(0, max);
  if (!items.length) return [];
  // Ook de ploeg en haar programma: zonder die is er geen weg naar de lijst.
  return [...new Set(['/api/ploegen', ...items.flatMap((it) => [
    `/api/admin/trainingen?team=${encodeURIComponent(it.team)}`, `/api/admin/wedstrijden?team=${encodeURIComponent(it.team)}`,
    `/api/admin/aanwezigheid?soort=${it.soort}&activiteit=${Number(it.id)}`,
  ])])];
}

let alGehaald = false;
function haalVoorStraks(gegevens) {
  if (alGehaald || !netstand().net) return;
  alGehaald = true;
  for (const pad of voorStraks(gegevens, new Date().toLocaleDateString('sv-SE'))) api(pad);
}

/** Eén lijst per dag: deze en volgende maand, met een knop voor wat later komt. */
export function lijst(sleutel, items, tekenItem, alles) {
  const grens = grensMaand();
  const dichtbij = items.filter((it) => it.datum.slice(0, 7) < grens);
  const later = items.length - dichtbij.length;
  const zichtbaar = alles ? items : dichtbij;
  const inhoud = zichtbaar.length
    ? gegroepeerd(zichtbaar, tekenItem)
    : `<p class="melding">${later ? 'Deze en volgende maand staat er niets gepland.' : 'Er staat voorlopig niets gepland.'}</p>`;
  const meer = later
    ? `<button type="button" class="stil" data-meer="${veilig(sleutel)}">${alles ? 'Toon enkel deze en volgende maand' : `Toon ook wat later komt (${later})`}</button>`
    : '';
  return inhoud + meer;
}

/** Kan of kon hier geantwoord worden? Enkel dan heeft 'alles is beantwoord' zin. */
const isVraag = (it) => it.antwoord_kan === true && !it.inschrijving && !gaatNietDoor(it) && !it.uitgesloten && it.geselecteerd !== false;

/** Wat nog wacht op een antwoord: van wie er gekozen is, deze en volgende maand. */
export function openstaand(agenda, wie, grens = grensMaand()) {
  return agenda.filter((it) => (!wie || it.voor.id === wie) && it.datum.slice(0, 7) < grens && isVraag(it) && !it.opgave_status);
}

/** Hetzelfde voor wat er nu op het scherm staat: enkel wat je ziet, beantwoord je samen. */
/** De weg naar Beschikbaarheden voor een official, ook als er niets te beantwoorden valt (S107). */
export function fluitTeller(o) {
  const naar = `<button type="button" class="alslink" data-naar-aanduidingen="${o.ik ? '' : veilig(o.id)}">naar Beschikbaarheden</button>`;
  if (!o.aantal) return `<p class="teller klaar"><b>✓</b> <span>${o.ik ? 'Niets te beantwoorden als youth official' : `Niets te beantwoorden voor ${veilig(wieTekst(o))} als youth official`} — ${naar}</span></p>`;
  return `<p class="teller open"><b>${o.aantal}</b>
    <span>te fluiten: kan ${o.ik ? 'je' : veilig(wieTekst(o))}? —
    ${naar}</span></p>`;
}

const teAntwoorden = () => openstaand(staat.gegevens.agenda.filter(vanSoort(staat.soort)), staat.wie);

/** Alles opnieuw, en de bussen van vandaag volgen (S120): hun regels zijn mee hertekend. */
function teken() {
  tekenAgenda();
  volgBussen();
}

function tekenAgenda() {
  const { agenda, te_beantwoorden: teBeantwoorden, gezin, eigen, begeleiding = [], kinderen = [], zonder_ploeg: zonderPloeg = [] } = staat.gegevens;
  const personen = personenIn(agenda, teBeantwoorden, kinderen);
  if (!personen.some((p) => p.id === staat.wie)) staat.wie = null;
  const { wie } = staat;
  const van = (id) => !wie || id === wie;
  // Een ploeg die je begeleidt, hoort bij jezelf en niet bij een kind.
  const ploegen = !wie || personen.find((p) => p.id === wie).ik ? begeleiding : [];
  const vanWie = agenda.filter((it) => van(it.voor.id));
  const soorten = soortenIn([...vanWie, ...ploegen.flatMap((b) => b.agenda)]);
  // Een kind zonder wedstrijden: dan liever alles dan een lege lijst.
  if (soorten.length < 2 || !soorten.includes(staat.soort)) staat.soort = null;
  const past = vanSoort(staat.soort);
  const mijne = metTaken(vanWie.filter(past), agenda);
  const open = teAntwoorden();
  if (!open.length) staat.samen = null;

  const filter = filterHtml({ personen, wie, soorten, soort: staat.soort, open: staat.filter });
  const delen = [`<div class="agendabalk">${filter.knop}${keuzeHtml(staat.weergave)}</div>${filter.vak}`];
  delen.push(...zonderPloeg.filter((p) => p.id === wie).map((p) => `<p class="klein">${veilig(zonderPloegTekst(p))}</p>`));
  const tellers = [];
  // 'Alles is beantwoord' geldt voor alles, dus niet terwijl een soort gekozen is.
  tellers.push(wachtendHtml(open, { vraagt: !staat.soort && mijne.some((it) => isVraag(it) && it.datum.slice(0, 7) < grensMaand()), samen: staat.samen, metNaam: gezin && !wie }));
  tellers.push(...teBeantwoorden.filter((o) => van(o.id) && (!staat.soort || staat.soort === 'fluiten')).map(fluitTeller));
  if (tellers.some(Boolean)) delen.push(`<div class="tellers">${tellers.join('')}</div>`);

  if (staat.weergave !== 'lijst') {
    el('agendalijst').innerHTML = delen.join('') + kalender(gezin && !wie ? perActiviteit(mijne) : mijne, ploegen.map((b) => ({ ...b, agenda: b.agenda.filter(past) })), gezin && !wie);
    return;
  }
  // Met een soort gekozen valt een deel zonder die soort weg, in plaats van 'niets gepland' te zeggen.
  if (eigen && (!staat.soort || mijne.length)) delen.push(lijst('eigen', gezin && !wie ? perActiviteit(mijne) : mijne, (it) => item(it, gezin && !wie), staat.alles.has('eigen')));
  for (const b of ploegen) {
    const items = b.agenda.filter(past);
    if (staat.soort && !items.length) continue;
    delen.push(sectieKop(FUNCTIES[b.functie] ?? b.functie), lijst(b.functie, items, (it) => ploegItem(it, staat.gegevens.ploegwerking), staat.alles.has(b.functie)));
  }
  el('agendalijst').innerHTML = delen.join('');
}

/**
 * Welke kaart hoort bij 'wedstrijd:34' (S48)? Eerst wat van het gezin zelf is: spelen,
 * fluiten of een taak. Anders die van een ploeg die je begeleidt.
 */
export function kaartBij({ agenda = [], begeleiding = [] }, activiteit) {
  const [soort, nr] = String(activiteit ?? '').split(':');
  const id = Number(nr);
  const eigen = agenda.find((it) => it.soort === soort && it.id === id)
    ?? agenda.find((it) => soort === 'wedstrijd' && it.wedstrijd_id === id);
  if (eigen) return { it: eigen, sleutel: eigen.sleutel };
  for (const b of begeleiding) {
    const it = b.agenda.find((x) => x.soort === soort && x.id === id);
    if (it) return { it, sleutel: `ploeg-${soort}-${id}`, functie: b.functie };
  }
  return null;
}

/** Vanuit een bericht naar de kaart in de agenda (S48, 0.93.0). False als ze er niet (meer) staat. */
export async function toonInAgenda(activiteit) {
  await laadAgenda();
  const doel = staat.gegevens && kaartBij(staat.gegevens, activiteit);
  if (!doel) return false;
  // Een filter of de maand mag de kaart niet verbergen. De keuze van de weergave blijft bewaard.
  Object.assign(staat, { wie: null, soort: null, samen: null, weergave: 'lijst', wijs: doel.sleutel });
  if (doel.it.datum.slice(0, 7) >= grensMaand()) staat.alles.add(doel.functie ?? 'eigen');
  teken();
  const vak = el('agendalijst').querySelector(`[data-sleutel="${CSS.escape(doel.sleutel)}"]`);
  if (!vak) return false;
  vak.scrollIntoView({ block: 'center' });
  return true;
}

/** Week of maand: alles samen, ook van de ploegen die je begeleidt, maar niets dubbel. */
function kalender(mijne, begeleiding, metNaam) {
  const gezien = new Set(mijne.map((it) => `${it.soort}-${it.id}`));
  // Een coach met een kind in zijn ploeg ziet hier één kaart: dan horen zijn knoppen daarbij.
  const vanPloeg = new Map(!staat.gegevens.ploegwerking ? [] : begeleiding.flatMap((b) => b.agenda).map((it) => [`${it.soort}-${it.id}`, it]));
  const ploeg = [];
  for (const it of begeleiding.flatMap((b) => b.agenda)) {
    const sleutel = `${it.soort}-${it.id}`;
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    ploeg.push({ ...it, sleutel: `ploeg-${sleutel}`, begeleid: true });
  }
  const items = [...mijne.map((it) => ({ ...it, staf: vanPloeg.get(`${it.soort}-${it.id}`) })), ...ploeg].sort((a, b) => `${a.datum} ${a.uur}`.localeCompare(`${b.datum} ${b.uur}`));
  const vandaag = new Date().toLocaleDateString('sv-SE');
  const tekenItem = (it) => (it.begeleid ? ploegItem(it, staat.gegevens.ploegwerking) : item(it, metNaam));
  if (staat.weergave === 'week') {
    staat.maandag ??= maandagVan(vandaag);
    return weekHtml(items, { maandag: staat.maandag, vandaag, teken: tekenItem, open: staat.open, wie: (it) => (metNaam && it.voor ? (it.leden ?? [it]).map((l) => wieTekst(l.voor)).join(', ') : null) });
  }
  staat.maand ??= vandaag.slice(0, 7);
  return maandHtml(items, { maand: staat.maand, vandaag, dag: staat.dag, teken: tekenItem });
}

/** Wat een begeleider met een training of wedstrijd van zijn ploeg kan doen (S103: ook een training afgelasten of verplaatsen). */
const stafKnoppen = (it) => `<div class="vast"><span class="vast-knoppen"><button type="button" data-naar-aanwezigheid="${veilig(it.soort)}" data-id="${Number(it.id)}" data-team="${veilig(it.team)}">Aanwezigheid${it.soort === 'wedstrijd' ? ' en selectie' : ''} →</button>${
  it.wijzigen ? `<button type="button" data-training-wijzigen="${Number(it.id)}">Afgelasten of verplaatsen</button>` : ''}</span></div>${it.wijzigen ? '<div data-wijzigvak hidden></div>' : ''}`;

/** Zoals het formulier de training verwacht. */
export function teWijzigen({ begeleiding = [] }, id) {
  const it = begeleiding.flatMap((b) => b.agenda).find((x) => x.soort === 'training' && x.id === id && x.wijzigen);
  return it ? { id, datum: it.datum, begin: it.uur, einde: it.einde, zaal_id: it.zaal_id, zaal: it.locatie, locatie_tekst: it.locatie_tekst, status: it.status } : null;
}

/**
 * Een training of wedstrijd van een ploeg die iemand begeleidt. Geen knoppen
 * aanwezig/afwezig: een coach geeft zijn eigen aanwezigheid niet op.
 */
export function ploegItem(it, ploegwerking = true) {
  return kaart({
    soort: it.soort,
    label: true,
    datum: it.datum,
    uur: it.uur,
    ploeg: it.soort === 'training' ? `Training ${it.ploeg}` : it.ploeg,
    tegenstander: it.tegenstander,
    thuis: it.soort === 'wedstrijd' ? it.thuis : null,
    locatie: it.locatie,
    blad: it.wedstrijdblad,
    uitslag: it.uitslag,
    forfait: it.forfait,
    toestand: gaatNietDoor(it) ? 'weg' : null,
    inhoud: statusRegel(it) + afspraakRegel(it) + notaRegel(it),
    data: merk(`ploeg-${it.soort}-${it.id}`),
    acties: !ploegwerking ? '' : `${stafKnoppen(it)}${vervoerKnop(it)}`,
  });
}

/** Wat enkel deze persoon aangaat: valt er iets samen? Met een naam als de kaart voor meer dan één is. */
function samenloop(it, metNaam) {
  const naam = !metNaam ? '' : it.voor.ik ? '<b>Jij</b> · ' : `<b translate="no">${veilig(wieTekst(it.voor))}</b> · `;
  return (it.botsingen?.length ? `<p class="botsing">${naam}<span>Past moeilijk samen met ${it.botsingen.map(veilig).join(' en ')}. Laat de club weten als het niet lukt.</span></p>` : '')
    + (it.tegelijk ?? []).map((t) => `<p class="tegelijk">${naam}<span>Tegelijk met <b translate="no">${veilig(t.wie)}</b>: ${veilig(t.wat)}${t.waar ? `, <span translate="no">${veilig(t.waar)}</span>` : ''}</span></p>`).join('');
}

/** Eén knop voor het hele gezin: van elk kind hoort erbij wie het brengt. */
function vervoerSamen(leden) {
  const met = leden.filter((l) => l.vervoer);
  if (!met.length) return leden[0];
  return { ...leden[0], vervoer: { ...met[0].vervoer, met: met.map((l) => l.vervoer.met).find(Boolean) ?? null, gezin: met.flatMap((l) => l.vervoer.gezin ?? []) } };
}

const isErbij = (it) => it.geselecteerd !== false && !it.uitgesloten;

export function item(it, gezin) {
  const leden = it.leden ?? [it];
  const inhoud = [];
  if (it.soort === 'taak') inhoud.push(`<div class="taakvakken los"><span class="taakvak${it.voor.ik ? ' ik' : ''}">${taakHtml(it.taak_naam)}</span></div>`);
  if (it.soort === 'activiteit') inhoud.push(activiteitTekst(it));
  inhoud.push(statusRegel(it));
  // Wie er niet bij is, hoeft geen uur te onthouden.
  if (it.soort === 'wedstrijd' && leden.some((l) => isErbij(l) && l.opgave_status !== 'afwezig')) inhoud.push(afspraakRegel(it));
  inhoud.push(notaRegel(it));
  inhoud.push(...[...leden, ...(it.taken ?? []).filter((t) => !leden.some((l) => l.voor.id === t.voor.id))].map((l, i, alle) => samenloop(l, alle.length > 1)));
  if (it.bond) return bondKaart(it, { voor: gezin ? wieTekst(it.voor) : null, inhoud: inhoud.join('') });
  return kaart({
    soort: it.mentor ? 'mentor' : it.soort,
    label: true,
    datum: it.datum,
    uur: it.uur,
    ploeg: it.soort === 'training' ? `Training ${it.ploeg}` : it.ploeg,
    tegenstander: it.tegenstander,
    thuis: it.soort === 'wedstrijd' || it.soort === 'taak' ? it.thuis : null,
    cat: it.cat_label,
    locatie: it.locatie,
    blad: it.wedstrijdblad,
    uitslag: it.uitslag,
    forfait: it.forfait,
    voor: gezin && !it.leden ? wieTekst(it.voor) : null,
    toestand: toestandSamen(leden),
    data: merk(it.sleutel),
    inhoud: inhoud.join(''),
    acties: (it.leden ? gezinsrijen(leden) : acties(it, { kort: gezin })) + takenHtml(it, leden.some(isErbij) ? vervoerKnop(vervoerSamen(leden)) : '')
      + (it.staf ? stafKnoppen(it.staf) : ''),
  });
}

/** Tot wanneer ze duurt en wat de club erbij schreef (S4). */
const activiteitTekst = (it) => `${it.tot || it.einde ? `<p class="klein">tot ${it.tot ? `en met ${veilig(dagTitel(it.tot))}${it.einde ? `, ${veilig(it.einde)}` : ''}` : veilig(it.einde)}</p>` : ''}${it.uitleg ? `<p class="act-uitleg" translate="no">${veilig(it.uitleg)}</p>` : ''}${inschrijfRegel(it)}`;

/** Inschrijven (C44): hoeveel plaatsen, tot wanneer, en of je er een hebt. */
export function inschrijfRegel(it) {
  const i = it.inschrijving;
  if (!i && !it.prijs) return '';
  const delen = [];
  if (i?.plaatsen) delen.push(i.vrij === 0 ? 'Volzet' : `Nog ${i.vrij} van ${i.plaatsen} plaatsen vrij`);
  if (i?.tot) delen.push(i.open ? `Inschrijven kan tot en met ${veilig(dagTitel(i.tot))}` : 'Inschrijven kan niet meer');
  if (it.prijs) delen.push(`Prijs: <span translate="no">${veilig(it.prijs)}</span>`);
  return delen.map((d) => `<p class="klein">${d}</p>`).join('');
}

function inschrijfKnoppen(it) {
  const i = it.inschrijving;
  const s = it.opgave_status;
  if (s === 'aanwezig') {
    return `<div class="vast"><span><span class="aangeduid-merk${i.wacht ? ' merk-wacht' : ''}">${i.wacht ? `Wachtlijst, nummer ${i.wacht}` : 'Ingeschreven'}</span></span>
      <span class="vast-knoppen"><button type="button" data-schrijf-uit="${veilig(it.sleutel)}">Uitschrijven</button></span></div>`;
  }
  if (!i.open) return '';
  return `<div class="wed-acties">
      <button type="button" class="keuze" data-keuze="ja" data-schrijf-in="${veilig(it.sleutel)}" aria-pressed="false">${i.vrij === 0 ? 'Wachtlijst' : 'Inschrijven'}</button>
      <button type="button" class="keuze" data-keuze="nee" data-opgave="${veilig(it.sleutel)}" aria-pressed="${s === 'afwezig'}">Ik kom niet</button>
    </div>`;
}

/** In- of uitschrijven, en dan opnieuw ophalen: intussen kan een ander de laatste plaats hebben. */
async function schrijf(it, aan) {
  if (!aan && !(await bevestig(it.inschrijving.wacht ? `Van de wachtlijst voor ${it.ploeg} gaan?` : `Uitschrijven voor ${it.ploeg}? Je plaats gaat naar de volgende op de wachtlijst.`, { ja: 'Uitschrijven' }))) return;
  if (aan && it.prijs && !(await bevestig(it.voor.ik ? `Je schrijft je in voor ${it.ploeg}. Prijs: ${it.prijs}. Betalen gebeurt niet in de app.` : `Je schrijft ${wieTekst(it.voor)} in voor ${it.ploeg}. Prijs: ${it.prijs}. Betalen gebeurt niet in de app.`, { ja: 'Inschrijven' }))) return;
  const uit = await api('/api/aanwezigheid/opgave', 'POST', { soort: 'activiteit', activiteit_id: it.id, persoon_id: it.voor.id, status: aan ? 'aanwezig' : 'afwezig' }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) return zeg(uit.body?.fout ?? 'Dat lukte niet: geen verbinding.');
  await laadAgenda();
  const { plaats } = uit.body;
  meldKort(!aan ? 'Je bent uitgeschreven.' : plaats > 0 ? `Alle plaatsen zijn weg. Je staat op de wachtlijst, nummer ${plaats}. Komt er een plaats vrij, dan krijg je een bericht.` : 'Je bent ingeschreven.');
}

/**
 * De taken en het vervoer bij een wedstrijd, elk in een eigen vak op één rij (0.99.3, Jurgen).
 * Doet iemand de taak, dan volstaat het icoon met de naam; anders staat er welke taak het is.
 * Altijd in dezelfde volgorde, zodat een taak niet verspringt als iemand ze neemt.
 */
export function takenHtml(it, erbij = '') {
  const eigen = it.taken ?? [];
  const vakken = gaatNietDoor(it) ? [] : [
    ...eigen.map((t) => ({ naam: t.taak_naam, wie: t.voor.ik ? null : wieTekst(t.voor), ik: t.voor.ik })),
    // Wat het gezin zelf doet, staat er al.
    ...(it.geregelde_taken ?? []).filter((t) => !eigen.some((e) => e.taak_naam === t.naam)),
    ...(it.vrije_taken ?? []).map((t) => ({ ...t, vrij: true })),
  ].sort((a, b) => TAAKVOLGORDE.indexOf(a.naam) - TAAKVOLGORDE.indexOf(b.naam));
  if (!vakken.length && !erbij) return '';
  const vak = (t) => {
    if (!t.vrij) return `<span class="taakvak${t.ik ? ' ik' : ''}" title="${veilig(t.naam)}">${taakIcoon(t.naam)}${t.ik ? '<b>Jij</b>' : `<b translate="no">${veilig(t.wie)}</b>`}</span>`;
    const binnen = `${taakHtml(t.naam, { erna: ' <span class="stand">nog niemand</span>', kort: true })}`;
    return t.id ? `<button type="button" class="stil taakvak" title="${veilig(t.naam)}" data-taak-neem="${Number(t.id)}" data-naam="${veilig(t.naam)}">${binnen}</button>` : `<span class="taakvak leeg" title="${veilig(t.naam)}">${binnen}</span>`;
  };
  return `<div class="taakvakken">${vakken.some((t) => t.vrij && t.id) ? '<p class="klein">Kan jij een taak doen? Tik erop.</p>' : ''}${vakken.map(vak).join('')}${erbij}${vakken.length ? eigen.map((t) => acties(t)).join('') : ''}</div>`;
}

/** Een regel per persoon. De termijn is voor iedereen dezelfde, en staat er dus één keer onder. */
export function gezinsrijen(leden) {
  if (gaatNietDoor(leden[0])) return '';
  const vraagt = leden.filter((l) => isErbij(l) && !l.inschrijving);
  const uitleg = vraagt.map(termijn).find(Boolean) ?? '';
  return `<div class="gezinsrijen">${leden.map((l) => {
    const wat = acties(l, { kort: true, uitleg: false });
    return `<div class="gezinsrij"><span class="voor-label"${l.voor.ik ? '' : ' translate="no"'}>${veilig(wieTekst(l.voor))}</span><div>${wat || (l.antwoord_tot ? '<p class="klein">geen antwoord</p>' : '')}</div></div>`;
  }).join('')}</div>${uitleg}`;
}

/** Tot wanneer antwoorden kan, of dat het niet meer kan. Leeg als er niets te vragen valt. */
function termijn(it) {
  const s = it.opgave_status;
  if (it.antwoord_kan === false) {
    // Een ploeg die niets vraagt, krijgt ook geen uitleg over een termijn.
    if (!it.antwoord_tot) return '';
    return `<p class="klein">In de app antwoorden kan niet meer. ${s ? 'Is er iets veranderd? ' : ''}Laat het de coach weten.</p>`;
  }
  // Enkel als het vroeger sluit dan de dag zelf: anders is het geen nieuws.
  const [totDag, totUur] = (it.antwoord_tot ?? '').split(' ');
  return totDag && totDag < it.datum ? `<p class="klein">Antwoorden kan tot ${veilig(dagTitel(totDag))} om ${veilig(totUur)}.</p>` : '';
}

/** @param {boolean} [o.kort]  wie al antwoordde, op één regel  @param {boolean} [o.uitleg]  de termijn erbij */
export function acties(it, { kort = false, uitleg = true } = {}) {
  if (it.soort === 'fluiten') {
    return `<div class="vast"><span><span class="aangeduid-merk">${it.mentor ? 'Aangeduid als mentor' : 'Aangeduid'}</span></span>
      <span>Aanwezig op het terrein om ${veilig(it.opkomst ?? it.uur)}.</span>
      <span class="vast-knoppen"><button type="button" data-probleem="${veilig(it.sleutel)}">Probleem melden</button></span></div>`;
  }
  if (it.soort === 'taak') {
    // Een taak melden kan enkel wie ze zelf heeft (wedstrijdtaken.js): een
    // ouder doet het niet namens zijn kind.
    if (it.probleem_gemeld) return '<p class="gaat-niet-door">Probleem gemeld bij de begeleiding.</p>';
    return it.voor.ik
      ? `<div class="vast"><span class="vast-knoppen">${it.teruggeven ? `<button type="button" data-taak-terug="${Number(it.id)}">Teruggeven</button>` : ''}
          <button type="button" data-probleem="${veilig(it.sleutel)}">Probleem melden</button></span></div>`
      : '';
  }
  if (gaatNietDoor(it)) return '';
  if (it.soort === 'activiteit' && it.antwoord_kan === false) return '';
  if (it.inschrijving) return inschrijfKnoppen(it);
  if (it.uitgesloten) {
    return `<div class="vast"><span><span class="aangeduid-merk merk-afwezig">Niet opgeroepen</span></span>
      ${it.uitgesloten_reden ? `<span>${veilig(it.uitgesloten_reden)}</span>` : ''}</div>`;
  }
  // De selectie, zodra ze gepubliceerd is (0.58.0).
  if (it.geselecteerd === false) {
    return `<p class="klein">${it.voor.ik ? 'Je' : veilig(wieTekst(it.voor))} staat deze keer niet op de selectie.</p>`;
  }
  const selectie = it.geselecteerd ? '<div class="vast"><span><span class="aangeduid-merk">Geselecteerd</span></span></div>' : '';
  const s = it.opgave_status;
  const tot = uitleg ? termijn(it) : '';
  const waarom = s === 'afwezig' && it.opgave_reden ? veilig(REDENEN[it.opgave_reden] ?? it.opgave_reden) : '';
  const regel = s ? `<span class="aangeduid-merk${s === 'afwezig' ? ' merk-afwezig' : ''}">${s === 'aanwezig' ? 'Komt' : 'Komt niet'}</span>${waarom ? ` <span>${waarom}</span>` : ''}` : '';
  // Hij doet iets bij deze wedstrijd: afzeggen gaat via zijn taak (0.98.6).
  if (it.doet_taak) return `${selectie}<p class="antwoordregel">${regel}</p>`;
  // Een ploeg die niets vraagt, zegt hier ook niets.
  if (it.antwoord_kan === false && !it.antwoord_tot) return selectie;
  if (it.antwoord_kan === false) return `${selectie}${regel ? `<p class="antwoordregel">${regel}</p>` : ''}${tot}`;
  if (kort && s && staat.wijzig !== it.sleutel && staat.afwezig !== it.sleutel) {
    return `${selectie}<p class="antwoordregel">${regel} <button type="button" class="alslink" data-wijzig="${veilig(it.sleutel)}">Wijzigen</button></p>${tot}`;
  }
  const reden = waarom ? `<p class="klein">Afwezig: ${waarom}</p>` : '';
  const vorm = staat.afwezig === it.sleutel
    ? `<div class="afwezig-vorm">
        <select data-reden aria-label="Reden">${redenKeuzes()}</select>
        <input type="text" data-toelichting placeholder="toelichting (bij een andere reden)">
        <button type="button" data-bevestig="${veilig(it.sleutel)}">Bevestigen</button>
        <button type="button" class="alslink" data-langer="${veilig(it.voor.id)}">Langer weg? Geef een periode op</button>
      </div>`
    : '';
  return `${selectie}<div class="wed-acties">
      <button type="button" class="keuze" data-keuze="ja" data-opgave="${veilig(it.sleutel)}" aria-pressed="${s === 'aanwezig'}">Aanwezig</button>
      <button type="button" class="keuze" data-keuze="nee" data-opgave="${veilig(it.sleutel)}" aria-pressed="${s === 'afwezig'}">Afwezig</button>
    </div>${reden}${vorm}${tot}`;
}

const zoek = (sleutel) => staat.gegevens.agenda.find((x) => x.sleutel === sleutel);

async function geefOp(it, status, reden = null, toelichting = null) {
  const uit = await api('/api/aanwezigheid/opgave', 'POST', {
    soort: it.soort, activiteit_id: it.id, persoon_id: it.voor.id, status, reden, toelichting,
  });
  if (uit.status !== 200) {
    await zeg(uit.body?.fout);
    return;
  }
  it.opgave_status = status;
  it.opgave_reden = reden;
  staat.afwezig = null;
  staat.wijzig = null;
  teken();
  naarKnop(it.sleutel);
}

/** De knoppen zijn hertekend: de focus blijft bij dezelfde persoon. */
function naarKnop(sleutel) {
  const s = CSS.escape(sleutel);
  (el('agendalijst').querySelector(`[data-wijzig="${s}"]`) ?? el('agendalijst').querySelector(`[data-opgave="${s}"][aria-pressed="true"]`) ?? el('agendalijst').querySelector(`[data-opgave="${s}"]`))?.focus({ preventScroll: true });
}

async function geefSamenOp(status, reden = null, toelichting = null) {
  const items = teAntwoorden().filter((it) => staat.samen.gekozen.has(it.sleutel)).slice(0, MAX_SAMEN);
  const uit = await api('/api/aanwezigheid/opgaven', 'POST', {
    status, reden, toelichting, items: items.map((it) => ({ soort: it.soort, activiteit_id: it.id, persoon_id: it.voor.id })),
  }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    meldKort(`Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    return;
  }
  staat.samen = null;
  meldKort(samenTekst(uit.body), uit.body.overgeslagen.length > 0);
  // Opnieuw ophalen: wat overgeslagen werd, kan intussen anders zijn.
  await laadAgenda();
}

async function meldProbleem(it) {
  const tekst = await vraagTekst('Wat is er aan de hand? De begeleiding krijgt dit te zien.', { ja: 'Melden', lang: true });
  if (!tekst || !tekst.trim()) return;
  const uit = it.soort === 'fluiten'
    ? await api('/api/officials/probleem', 'POST', { wedstrijd_id: it.id, bericht: tekst.trim(), namens: it.voor.ik ? null : it.voor.id })
    : await api('/api/admin/wedstrijdtaken/probleem', 'POST', { wedstrijdtaak_id: it.id, reden: tekst.trim() });
  if (uit.status !== 200) {
    await zeg(uit.body?.fout);
    return;
  }
  meldKort('Gemeld.');
  // Na een probleem met een taak kan iemand weer zelf zeggen of hij komt (0.98.6).
  if (it.soort === 'taak') await laadAgenda();
  else teken();
}

async function taak(pad, id, gelukt) {
  const uit = await api(pad, 'POST', { wedstrijdtaak_id: id }).catch(() => ({ status: 0 }));
  // Ook na een weigering opnieuw ophalen: iemand anders was misschien net voor.
  await laadAgenda();
  // Geen lidnummer (S130): zeggen hoe je aansluit, in een venster dat blijft staan.
  if (uit.body?.aansluiten) {
    await zeg(`Dat lukte niet: ${uit.body.fout}.\nBen je al aangesloten, ook bij een andere club? Vul dan je lidnummer in bij Mijn gegevens.`, { link: uit.body.aansluiten, linknaam: 'Hoe sluit ik aan?' });
  } else if (uit.status === 200 && uit.body.let_op) await zeg(`${gelukt}\n${uit.body.let_op}`);
  else meldKort(uit.status === 200 ? gelukt : `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, uit.status !== 200);
  // De kaart is hertekend: wie met het toetsenbord werkt, blijft bij dezelfde taak.
  el('agendalijst').querySelector(`[data-taak-neem="${id}"], [data-taak-terug="${id}"]`)?.focus({ preventScroll: true });
}

/** Meteen tonen, en onthouden voor de volgende keer, ook op een ander toestel. */
function kiesWeergave(weergave) {
  if (!WEERGAVEN.some(([k]) => k === weergave)) return;
  staat.weergave = weergave;
  teken();
  el('agendalijst').querySelector(`[data-weergave="${weergave}"]`)?.focus({ preventScroll: true });
  api('/api/mij/voorkeuren', 'POST', { agenda_weergave: weergave }).catch(() => {});
}

export function koppelAgenda(opties = {}) {
  // Welke regel van de week openstaat: hertekenen na een antwoord mag ze niet sluiten.
  // `toggle` borrelt niet, dus in de vangfase.
  el('agendalijst').addEventListener('toggle', (e) => {
    const sleutel = e.target.dataset?.weekitem;
    if (sleutel) staat.open[e.target.open ? 'add' : 'delete'](sleutel);
  }, true);
  koppelAfwezig(laadAgenda);
  koppelBlijven();
  koppelBussen();
  naarAanwezigheid = opties.naarAanwezigheid ?? naarAanwezigheid;
  naarAanduidingen = opties.naarAanduidingen ?? naarAanduidingen;
  el('agendalijst').addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    const d = knop.dataset;
    if ('weergave' in d) kiesWeergave(d.weergave);
    else if ('blader' in d) {
      const n = Number(d.blader);
      if (staat.weergave === 'week') staat.maandag = plus(staat.maandag, 7 * n);
      else staat.maand = maandPlus(staat.maand, n);
      teken();
      // De knop is vervangen: de focus blijft waar ze was.
      el('agendalijst').querySelector(`[data-blader="${n}"]:not([disabled])`)?.focus({ preventScroll: true });
    } else if ('dag' in d) {
      staat.dag = staat.dag === d.dag ? null : d.dag;
      teken();
      el('agendalijst').querySelector(`[data-dag="${d.dag}"]`)?.focus({ preventScroll: true });
      if (staat.dag) el('maanddagkaarten').scrollIntoView({ block: 'nearest' });
    } else if (d.vervoer) schakelVervoer(knop, laadAgenda);
    else if ('filter' in d) {
      staat.filter = !staat.filter;
      teken();
      el('agendalijst').querySelector('[data-filter]')?.focus({ preventScroll: true });
    } else if ('wie' in d) {
      staat.wie = d.wie || null;
      staat.samen = null;
      teken();
      el('agendalijst').querySelector('[data-wie][aria-pressed="true"]')?.focus({ preventScroll: true });
    } else if ('soortkeuze' in d) {
      staat.soort = d.soortkeuze || null;
      staat.samen = null;
      teken();
      el('agendalijst').querySelector('[data-soortkeuze][aria-pressed="true"]')?.focus({ preventScroll: true });
    } else if ('samen' in d) {
      // Alles aangevinkt: meestal komt iemand, en het gaat om de uitzondering.
      staat.samen = staat.samen ? null : { gekozen: new Set(teAntwoorden().map((it) => it.sleutel)), afwezig: false };
      teken();
    } else if ('samenAlles' in d) {
      const open = teAntwoorden();
      staat.samen.gekozen = open.every((it) => staat.samen.gekozen.has(it.sleutel)) ? new Set() : new Set(open.map((it) => it.sleutel));
      teken();
    } else if ('samenJa' in d) {
      knop.disabled = true;
      geefSamenOp('aanwezig').finally(() => { knop.disabled = false; });
    } else if ('samenNee' in d) {
      staat.samen.afwezig = !staat.samen.afwezig;
      teken();
    } else if ('samenBevestig' in d) {
      const vorm = knop.closest('.afwezig-vorm');
      knop.disabled = true;
      geefSamenOp('afwezig', vorm.querySelector('[data-reden]').value, vorm.querySelector('[data-toelichting]').value.trim() || null)
        .finally(() => { knop.disabled = false; });
    } else if (knop.dataset.meer) {
      const sleutel = knop.dataset.meer;
      if (!staat.alles.delete(sleutel)) staat.alles.add(sleutel);
      teken();
    } else if (d.trainingWijzigen) {
      // Enkel een coach heeft dit nodig, dus pas bij de tik (S125, 0.109.0).
      const vak = knop.closest('article').querySelector('[data-wijzigvak]');
      import('./training-wijzigen.js').then(({ openWijzigen }) => openWijzigen(vak, teWijzigen(staat.gegevens, Number(d.trainingWijzigen)), {
        zalen: staat.gegevens.zalen ?? [],
        klaar: async (tekst) => { await laadAgenda(); meldKort(tekst); },
      }), () => zeg('Dit scherm kon niet laden. Kijk je verbinding na en tik er opnieuw op.'));
    } else if (knop.dataset.naarAanwezigheid) {
      naarAanwezigheid({ team: knop.dataset.team, soort: knop.dataset.naarAanwezigheid, id: Number(knop.dataset.id) });
    } else if (knop.dataset.schrijfIn || knop.dataset.schrijfUit) {
      const it = zoek(knop.dataset.schrijfIn ?? knop.dataset.schrijfUit);
      knop.disabled = true;
      if (it) schrijf(it, Boolean(knop.dataset.schrijfIn)).finally(() => { knop.disabled = false; });
    } else if (d.wijzig) {
      staat.wijzig = d.wijzig;
      teken();
      naarKnop(d.wijzig);
    } else if (knop.dataset.opgave) {
      const it = zoek(knop.dataset.opgave);
      if (!it) return;
      if (knop.dataset.keuze === 'ja') geefOp(it, 'aanwezig');
      // Bij een ploegfeest vraagt niemand waarom.
      else if (it.soort === 'activiteit') geefOp(it, 'afwezig');
      else {
        staat.afwezig = staat.afwezig === it.sleutel ? null : it.sleutel;
        teken();
      }
    } else if (knop.dataset.bevestig) {
      const it = zoek(knop.dataset.bevestig);
      const vorm = knop.closest('.afwezig-vorm');
      if (it && vorm) geefOp(it, 'afwezig', vorm.querySelector('[data-reden]').value, vorm.querySelector('[data-toelichting]').value.trim() || null);
    } else if (knop.dataset.langer) {
      staat.afwezig = null;
      teken();
      openAfwezig(knop.dataset.langer);
    } else if (knop.dataset.probleem) {
      const it = zoek(knop.dataset.probleem);
      if (it) meldProbleem(it);
    } else if (d.taakNeem) {
      if (!(await bevestig(`Jij doet ${d.naam} bij deze wedstrijd? De ploeg ziet dan je naam.`, { ja: 'Ik doe het' }))) return;
      knop.disabled = true;
      taak('/api/mij/taak/opnemen', Number(d.taakNeem), `Bedankt! ${d.naam} staat nu in je agenda.`);
    } else if (d.taakTerug) {
      if (!(await bevestig('Deze taak teruggeven? Dan kan iemand anders ze nemen.', { ja: 'Teruggeven' }))) return;
      knop.disabled = true;
      taak('/api/mij/taak/teruggeven', Number(d.taakTerug), 'De taak is weer vrij.');
    } else if ('naarAanduidingen' in knop.dataset) {
      kiesOfficial(knop.dataset.naarAanduidingen || null);
      naarAanduidingen();
    }
  });
  el('agendalijst').addEventListener('change', (e) => {
    const sleutel = e.target.dataset?.samenItem;
    if (!sleutel || !staat.samen) return;
    if (e.target.checked) staat.samen.gekozen.add(sleutel);
    else staat.samen.gekozen.delete(sleutel);
    // Hertekenen maakt de reden leeg en verliest de focus: beide terugzetten.
    const vorm = el('agendalijst').querySelector('.samen .afwezig-vorm');
    const oud = vorm && [vorm.querySelector('[data-reden]').value, vorm.querySelector('[data-toelichting]').value];
    teken();
    const nieuw = el('agendalijst').querySelector('.samen .afwezig-vorm');
    if (oud && nieuw) [nieuw.querySelector('[data-reden]').value, nieuw.querySelector('[data-toelichting]').value] = oud;
    [...el('agendalijst').querySelectorAll('[data-samen-item]')].find((x) => x.dataset.samenItem === sleutel)?.focus({ preventScroll: true });
  });
}
