// De aanwezigheid bij één training of wedstrijd: wie antwoordde wat, wie is er,
// iemand uitsluiten, de selectie en de taken. De lijst van activiteiten zelf
// staat sinds 0.58.0 in ploeg.js.

import { api, netstand } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { toonHerinner } from './herinner.js';
import { taakHtml } from '../iconen.js';
import { dagTitel, kaart, wedstrijdblad, statusRegel, notaRegel, gaatNietDoor } from '../kaart.js';
import { bevestig, vraagTekst } from '../vraag.js';
import { koppelWisselschema, toonWisselschema } from './wisselschema.js';

let huidigeActiviteit = null; // { soort, id }

// Wat de lijsten van de ploeg al ophaalden, zodat de aanwezigheid de
// activiteit zelf kan tonen zonder een extra oproep.
const gekend = { training: new Map(), wedstrijd: new Map() };

/** Een training of wedstrijd van de ploeg als gedeelde kaart (T21). */
export function activiteitKaart(soort, a, { knop = true, wijzigen = false, nota = false, label = false, extra = '', onder = '' } = {}) {
  const ploeg = a.naam_kort || a.ploeg_naam || '';
  const bond = soort === 'wedstrijd' && a.bij_bond === 0 ? '<p class="gaat-niet-door">niet meer bij de bond</p>' : '';
  const eigen = soort === 'wedstrijd' && a.bron === 'handmatig' ? '<p class="klein">door de club toegevoegd</p>' : '';
  return kaart({
    soort,
    label,
    datum: a.datum,
    uur: a.begin,
    ploeg: soort === 'training' ? `Training ${ploeg}`.trim() : ploeg,
    tegenstander: soort === 'wedstrijd' ? a.tegenstander : null,
    thuis: soort === 'wedstrijd' ? a.thuis === 1 : null,
    locatie: soort === 'training' ? a.zaal ?? a.locatie_tekst : a.locatie_tekst,
    blad: soort === 'wedstrijd' && a.wedstrijd_guid ? wedstrijdblad(a.wedstrijd_guid) : null,
    uitslag: a.uitslag,
    toestand: gaatNietDoor(a) || a.bij_bond === 0 ? 'weg' : null,
    inhoud: statusRegel(a) + bond + eigen + (gaatNietDoor(a) || a.bij_bond === 0 ? '' : extra) + notaRegel(a),
    // Eén knop op de kaart, de rest achter Meer (S74, 0.97.0): drie links per kaart lazen als een lijst.
    acties: knop
      ? `<div class="vast"><span class="vast-knoppen"><button type="button" data-aanwezigheid="${soort}" data-id="${a.id}">Aanwezigheid${soort === 'wedstrijd' ? ' en selectie' : ''} →</button>${wijzigen || nota ? `<details class="kaartmeer"><summary>Meer</summary><span class="vast-knoppen">${wijzigen ? `<button type="button" data-training-wijzigen="${a.id}">Afgelasten of verplaatsen</button>` : ''}${nota ? `<button type="button" data-nota="${soort}" data-id="${a.id}">${a.nota ? 'Nota wijzigen' : 'Nota toevoegen'}</button>` : ''}</span></details>` : ''}</span></div>${nota ? '<div data-notavak hidden></div>' : ''}${wijzigen ? '<div data-wijzigvak hidden></div>' : ''}${onder}`
      : '',
  });
}

/** Onthoudt de activiteiten van een lijst, voor de kop van de aanwezigheid. */
export function onthoud(soort, lijst) {
  for (const a of lijst) gekend[soort].set(a.id, a);
}

/** De training zoals ze in de lijst staat, voor het formulier om ze te wijzigen. */
export const gekendeTraining = (id) => gekend.training.get(id);

const REDENEN = { ziek: 'ziek', gekwetst: 'gekwetst', ander: 'andere reden' };
const STANDEN = [['aanwezig', 'Aanwezig', 'ja', 'Er'], ['te_laat', 'Te laat', 'laat', 'Laat'], ['afwezig', 'Afwezig', 'nee', 'Niet']];

/** Wat de speler of ouder zelf liet weten, als tekst. */
export function antwoordTekst(s) {
  if (s.uitgesloten) return `uitgesloten${s.uitgesloten_reden ? `: ${s.uitgesloten_reden}` : ''}`;
  if (s.opgave_status === 'aanwezig') return 'komt';
  if (s.opgave_status !== 'afwezig') return 'geen antwoord';
  const reden = s.opgave_toelichting || REDENEN[s.opgave_reden] || s.opgave_reden;
  return `komt niet${reden ? `: ${reden}` : ''}`;
}

/**
 * Eén speler op één regel (S55, 0.93.0): links de naam met zijn antwoord, rechts drie
 * knoppen om aan te tikken wie er is. Zo past een ploeg van twaalf op één scherm. Uitsluiten
 * is zeldzaam en ernstig: dat zit achter een tik op de naam.
 */
export function spelerRij(s, mag) {
  const naam = `${veilig(s.voornaam)} ${veilig(s.achternaam)}`;
  const soort = s.uitgesloten || s.opgave_status === 'afwezig' ? 'nee' : s.opgave_status === 'aanwezig' ? 'ja' : '';
  const tekst = `<span>${naam}</span><span class="klein" data-kleur="${soort}">${veilig(antwoordTekst(s))}</span>`;
  return `<li class="aanwezig-rij" data-persoon="${veilig(s.id)}">
    ${mag.uitsluiten ? `<button type="button" class="aanwezig-naam" data-speler-meer aria-expanded="false">${tekst}</button>` : `<div class="aanwezig-naam">${tekst}</div>`}
    ${mag.vaststellen ? `<div class="aanwezig-knoppen" role="group" aria-label="${naam}">${STANDEN.map(
      ([waarde, heel, kleur, kort]) => `<button type="button" class="keuze" data-keuze="${kleur}" data-stand="${waarde}" aria-label="${heel}" title="${heel}" aria-pressed="${s.vaststelling_status === waarde}">${kort}</button>`
    ).join('')}</div>` : s.vaststelling_status ? `<p class="klein">Vastgesteld: ${veilig(s.vaststelling_status.replace('_', ' '))}</p>` : ''}
    ${mag.uitsluiten ? `<div class="aanwezig-meer" hidden><button type="button" class="alslink" data-uitsluiten="${s.uitgesloten ? 'terug' : 'uit'}">${s.uitgesloten ? 'Uitsluiting terugdraaien' : 'Uitsluiten'}</button></div>` : ''}
  </li>`;
}

/** 'Komt 8, komt niet 2, geen antwoord 3. Er zijn er 9.' */
export function samenvatting(spelers) {
  const tel = (f) => spelers.filter(f).length;
  const niet = tel((s) => s.uitgesloten || s.opgave_status === 'afwezig');
  const wel = tel((s) => !s.uitgesloten && s.opgave_status === 'aanwezig');
  const vast = tel((s) => s.vaststelling_status);
  const er = tel((s) => s.vaststelling_status === 'aanwezig' || s.vaststelling_status === 'te_laat');
  return `Antwoorden: ${wel} komt, ${niet} komt niet, ${spelers.length - wel - niet} zonder antwoord.` +
    (vast ? ` Aangetikt: ${er} aanwezig, ${vast - er} afwezig, ${spelers.length - vast} nog niet.` : '');
}

let spelers = [];
let selectie = null;

/** Zoveel spelers laat de bond toe op het wedstrijdblad. */
export const HOOGSTENS_OP_BLAD = 12;

/** 'al 3 van de 5 keer erbij' (S79, 0.97.0): de coach verdeelt zelf, de app telt. */
export const beurtTekst = (id, { van = 0, keer = {} } = {}) => (van ? `al ${keer[id] ?? 0} van de ${van} keer erbij` : '');

/** Wat verandert er tegenover wat bewaard is? */
export function selectieVerschil(had, nu) {
  return { bij: nu.filter((id) => !had.includes(id)), weg: had.filter((id) => !nu.includes(id)) };
}

/** Hoeveel er aangevinkt zijn, met een waarschuwing boven twaalf. Tegenhouden doet de app niet: een oefenwedstrijd kan met meer. */
export const telTekst = (n) => `${n === 1 ? '1 speler' : `${n} spelers`} gekozen.${n > HOOGSTENS_OP_BLAD ? ` Op het wedstrijdblad van de bond mogen er hoogstens ${HOOGSTENS_OP_BLAD}.` : ''}`;

const gekozen = () => [...el('selectielijf').querySelectorAll('input:checked')].map((i) => i.value);
const tekenTelling = () => {
  const n = gekozen().length;
  el('selectietelling').textContent = telTekst(n);
  el('selectietelling').dataset.teveel = n > HOOGSTENS_OP_BLAD ? '1' : '0';
};

const melding = (uit) => toon('aanwezigheidmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);

export async function toonAanwezigheid(soort, activiteitId) {
  huidigeActiviteit = { soort, id: activiteitId };
  // Van de vorige activiteit mag niets blijven staan terwijl deze laadt: een tik
  // zou dan bij de verkeerde horen.
  el('aanwezigheidlijf').innerHTML = '';
  el('aanwezigheidmelding').hidden = true;
  el('aanwezigheidiedereen').hidden = true;
  toonHerinner(soort, activiteitId, 0);
  el('aanwezigheidsamenvatting').textContent = '';
  el('selectieblok').hidden = true;
  el('selectiemelding').hidden = true;
  el('taakblok').hidden = true;
  el('slangblok').hidden = true;
  // De activiteit zelf bovenaan (T21): anders zie je niet waarover deze lijst gaat.
  el('aanwezigheidkop').textContent = soort === 'training' ? 'Aanwezigheid — training' : 'Aanwezigheid — wedstrijd';
  const activiteit = gekend[soort].get(activiteitId);
  el('aanwezigheidactiviteit').innerHTML = activiteit ? activiteitKaart(soort, activiteit, { knop: false }) : '';

  const uitkomst = await api(`/api/admin/aanwezigheid?soort=${soort}&activiteit=${activiteitId}`);
  if (huidigeActiviteit.soort !== soort || huidigeActiviteit.id !== activiteitId) return;
  if (uitkomst.status !== 200) {
    melding(uitkomst);
    return;
  }
  const b = uitkomst.body;
  spelers = b.spelers;
  el('aanwezigheidsamenvatting').textContent = samenvatting(spelers);
  el('aanwezigheidiedereen').hidden = !b.iedereen;
  toonHerinner(soort, activiteitId, b.herinneren);
  el('aanwezigheidlijf').innerHTML = spelers.length
    ? spelers.map((s) => spelerRij(s, b.mag)).join('')
    : '<li class="klein">Deze ploeg heeft geen spelers.</li>';

  // Selectie: enkel bij een wedstrijd waar de ploeg selecteert.
  if (soort === 'wedstrijd' && b.selectie?.aan && b.mag.selectie) {
    el('selectieblok').hidden = false;
    selectie = b.selectie;
    // Eens gepubliceerd geldt elke wijziging meteen (S80, 0.97.0): dan is er nog één knop.
    el('selectiepubliceren').hidden = selectie.gepubliceerd;
    el('selectiebewaren').classList.toggle('stil', !selectie.gepubliceerd);
    el('selectiestatus').textContent = selectie.gepubliceerd
      ? 'Gepubliceerd: elke speler kreeg bericht en ziet het in Mijn agenda. Wijzig je nog iets, dan krijgt enkel wie erbij komt of wegvalt bericht.'
      : 'Klad: enkel de begeleiding ziet dit tot je publiceert.';
    el('selectielijf').innerHTML = b.spelers
      .map(
        (s) => `<label class="vinkregel">
          <input type="checkbox" value="${veilig(s.id)}" ${b.selectie.geselecteerd.includes(s.id) ? 'checked' : ''}>
          <span>${veilig(s.voornaam)} ${veilig(s.achternaam)} <span class="klein">${veilig([antwoordTekst(s), beurtTekst(s.id, b.selectie)].filter(Boolean).join(' · '))}</span></span>
        </label>`
      )
      .join('');
    tekenTelling();
  }

  toonWisselschema({
    wedstrijd: activiteitId, spelers, selectie: b.selectie, aan: b.slang,
    titel: activiteit ? `${activiteit.naam_kort || activiteit.ploeg_naam || ''} – ${activiteit.tegenstander ?? '?'}, ${dagTitel(activiteit.datum)} ${activiteit.begin ?? ''}` : '',
  });

  // Taken (T1): enkel bij een wedstrijd, en enkel als er taakslots bestaan.
  // Een wedstrijd van een ploeg met een onbekende categorie heeft er geen —
  // dan blijft dit blok gewoon weg in plaats van een lege tabel te tonen.
  if (b.mag.selectie) await toonTaken(soort, activiteitId);
}

/**
 * Wie is er? Meteen zichtbaar en meteen bewaard; een tweede tik haalt het weer
 * weg. Lukt het bewaren niet (slechte ontvangst in een zaal), dan springt de
 * knop terug: een scherm dat iets anders toont dan de databank is erger dan een
 * foutmelding.
 */
async function tikAan(rij, knop) {
  const { soort, id } = huidigeActiviteit;
  const s = spelers.find((x) => x.id === rij.dataset.persoon);
  if (!s) return;
  const oud = s.vaststelling_status ?? null;
  const nieuw = oud === knop.dataset.stand ? null : knop.dataset.stand;
  const zet = (stand) => {
    s.vaststelling_status = stand;
    for (const k of rij.querySelectorAll('[data-stand]')) k.setAttribute('aria-pressed', String(k.dataset.stand === stand));
    el('aanwezigheidsamenvatting').textContent = samenvatting(spelers);
  };
  zet(nieuw);
  el('aanwezigheidmelding').hidden = true;
  const knoppen = [...rij.querySelectorAll('[data-stand]')];
  for (const k of knoppen) k.disabled = true; // twee snelle tikken zouden elkaar inhalen
  const uit = await api('/api/admin/aanwezigheid/vaststellen', 'POST', { soort, activiteit_id: id, persoon_id: s.id, status: nieuw })
    .catch(() => ({ status: 0 }));
  for (const k of knoppen) k.disabled = false;
  if (uit.status === 200) return;
  zet(oud);
  melding(uit);
}

async function sluitUit(rij, knop) {
  const { soort, id } = huidigeActiviteit;
  const uitsluiten = knop.dataset.uitsluiten === 'uit';
  let reden = null;
  if (uitsluiten) {
    reden = await vraagTekst('Reden voor uitsluiting (verplicht). De speler ziet ze.', { ja: 'Uitsluiten' });
    if (!reden?.trim()) return; // geannuleerd, of geen reden: de route zou dit toch weigeren
  }
  const uit = await api('/api/admin/aanwezigheid/uitsluiten', 'POST', {
    soort, activiteit_id: id, persoon_id: rij.dataset.persoon, uitgesloten: uitsluiten, reden,
  });
  if (uit.status === 200) await toonAanwezigheid(soort, id);
  else melding(uit);
}

async function iedereen() {
  const { soort, id } = huidigeActiviteit;
  el('iedereenaanwezig').disabled = true;
  const uit = await api('/api/admin/aanwezigheid/iedereen', 'POST', { soort, activiteit_id: id }).catch(() => ({ status: 0 }));
  el('iedereenaanwezig').disabled = false;
  if (!netstand().net && soort === 'training') {
    // Zonder internet: per speler in de wachtrij, met dezelfde regel als de server.
    for (const s of spelers.filter((x) => !x.vaststelling_status)) {
      await api('/api/admin/aanwezigheid/vaststellen', 'POST', { soort, activiteit_id: id, persoon_id: s.id, status: s.opgave_status === 'afwezig' ? 'afwezig' : 'aanwezig' });
    }
    return toonAanwezigheid(soort, id);
  }
  if (uit.status !== 200) {
    melding(uit);
    return;
  }
  await toonAanwezigheid(soort, id);
  toon('aanwezigheidmelding', uit.body.aantal ? 'Ingevuld. Tik nu enkel aan wie er niet is of te laat komt.' : 'Iedereen was al aangetikt.');
}

export function koppelAanwezigheid() {
  el('aanwezigheidlijf').addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    const rij = knop?.closest('[data-persoon]');
    if (!rij) return;
    if ('spelerMeer' in knop.dataset) {
      const meer = rij.querySelector('.aanwezig-meer');
      meer.hidden = !meer.hidden;
      knop.setAttribute('aria-expanded', String(!meer.hidden));
    } else if (knop.dataset.stand) tikAan(rij, knop);
    else if (knop.dataset.uitsluiten) sluitUit(rij, knop);
  });
  el('iedereenaanwezig').addEventListener('click', iedereen);
  el('selectielijf').addEventListener('change', tekenTelling);
  koppelWisselschema();
}

const NIET_KORT = { jong: 'nog geen 18', lidnummer: 'geen lidnummer', andereclub: 'lid van een andere club' };

/** De keuzelijst bij een taak: de ouders van de ploeg eerst, met hoe vaak iemand dit seizoen al een taak had. */
export function kandidaatOpties(kandidaten, taak = null) {
  // Wie ze volgens de bond niet mag doen, blijft zichtbaar met de reden (S130): anders zoekt een coach naar een naam die er niet staat.
  const waarom = (p) => NIET_KORT[p.niet?.[taak === 'ploegafgevaardigde' ? taak : 'tafel']];
  const optie = (p) => `<option value="${veilig(p.id)}"${waarom(p) ? ' disabled' : ''}>${veilig(p.voornaam)} ${veilig(p.achternaam)}${waarom(p) ? ` (${waarom(p)})` : p.keer ? ` (al ${p.keer} keer)` : ''}</option>`;
  const groep = (naam, lijst) => (lijst.length ? `<optgroup label="${naam}">${lijst.map(optie).join('')}</optgroup>` : '');
  const ouders = kandidaten.filter((p) => p.ouder);
  if (!ouders.length) return kandidaten.map(optie).join('');
  return groep('Ouders van deze ploeg', ouders) + groep('Andere leden', kandidaten.filter((p) => !p.ouder));
}

async function toonTaken(soort, activiteitId) {
  const blok = el('taakblok');
  if (soort !== 'wedstrijd') {
    blok.hidden = true;
    return;
  }

  const uit = await api(`/api/admin/wedstrijdtaken?wedstrijd_id=${activiteitId}`);
  if (uit.status !== 200 || !uit.body?.taken?.length) {
    blok.hidden = true;
    return;
  }

  blok.hidden = false;
  el('taakmelding').hidden = true;

  el('taaklijf').innerHTML = uit.body.taken
    .map(
      (t) => `<tr>
        <td>${taakHtml(t.taak_naam)}</td>
        <td class="ploegen">${
          t.persoon_naam
            ? veilig(t.persoon_naam) +
              (t.probleem_gemeld
                ? ` — <strong>probleem gemeld</strong>${t.probleem_reden ? `: ${veilig(t.probleem_reden)}` : ''}`
                : '')
            : 'nog niemand'
        }${t.let_op ? `<br><span class="klein">Let op: ${veilig(t.let_op)}.</span>` : ''}</td>
        <td>
          <select data-taak-keuze="${t.id}"></select>
          <button type="button" class="stil" data-taak-toewijzen="${t.id}">Bewaren</button>
        </td>
      </tr>`
    )
    .join('');

  // De kandidatenlijst is elk actief clublid — zo is T1 uitgeklaard, geen
  // beperking tot ouders van spelers in dat team. Zij staan wel bovenaan, wie het
  // minst deed eerst (S79, 0.97.0).
  const personen = await api(`/api/admin/wedstrijdtaken/kandidaten?wedstrijd_id=${activiteitId}`);
  const kandidaten = personen.body?.kandidaten ?? [];

  for (const keuze of el('taaklijf').querySelectorAll('[data-taak-keuze]')) {
    const taakId = Number(keuze.dataset.taakKeuze);
    const taak = uit.body.taken.find((t) => t.id === taakId);
    keuze.innerHTML = `<option value="">${taak?.persoon_id ? '— niemand —' : '— kies —'}</option>${kandidaatOpties(kandidaten, taak?.taak)}`;
    if (taak?.persoon_id) keuze.value = taak.persoon_id;
    // Eén taak per persoon bij dezelfde wedstrijd (0.98.6).
    for (const o of keuze.options) o.disabled ||= Boolean(o.value) && uit.body.taken.some((t) => t.id !== taakId && t.persoon_id === o.value);
  }

  for (const knop of el('taaklijf').querySelectorAll('[data-taak-toewijzen]')) {
    knop.addEventListener('click', async () => {
      const taakId = Number(knop.dataset.taakToewijzen);
      const keuze = el('taaklijf').querySelector(`[data-taak-keuze="${taakId}"]`);
      const had = uit.body.taken.find((t) => t.id === taakId)?.persoon_id;
      const persoonId = keuze?.value || null;
      if (!persoonId && !had) return;
      const res = await api('/api/admin/wedstrijdtaken/toewijzen', 'POST', {
        wedstrijdtaak_id: taakId,
        persoon_id: persoonId,
      });
      if (res.status === 200) {
        await toonTaken('wedstrijd', activiteitId);
        if (res.body.let_op) toon('taakmelding', res.body.let_op);
      }
      else toon('taakmelding', res.body?.fout, true);
    });
  }
}

export async function bewaarSelectie() {
  if (!huidigeActiviteit || huidigeActiviteit.soort !== 'wedstrijd') return;
  const ids = gekozen();
  if (selectie?.gepubliceerd) {
    const { bij, weg } = selectieVerschil(selectie.geselecteerd, ids);
    if (!bij.length && !weg.length) return toon('selectiemelding', 'Er is niets veranderd.');
    const namen = (lijst) => lijst.map((id) => spelers.find((s) => s.id === id)).filter(Boolean).map((s) => `${s.voornaam} ${s.achternaam}`).join(', ');
    const zinnen = [bij.length && `Komt erbij: ${namen(bij)}.`, weg.length && `Valt weg: ${namen(weg)}.`].filter(Boolean).join(' ');
    if (!(await bevestig(`${zinnen} De rest van de ploeg krijgt geen bericht.`, { ja: 'Wijzigen' }))) return;
  }
  const uit = await api('/api/admin/selectie', 'POST', { wedstrijd_id: huidigeActiviteit.id, persoon_ids: ids });
  if (uit.status !== 200) {
    melding(uit);
    return;
  }
  await toonAanwezigheid('wedstrijd', huidigeActiviteit.id);
  toon('selectiemelding', `Bewaard: ${ids.length === 1 ? '1 speler' : `${ids.length} spelers`}.${uit.body.verwittigd ? ` ${uit.body.verwittigd === 1 ? 'Eén speler krijgt' : `${uit.body.verwittigd} spelers krijgen`} bericht.` : ''}`);
}

export async function publiceerSelectie() {
  if (!huidigeActiviteit || huidigeActiviteit.soort !== 'wedstrijd') return;
  // Publiceren gaat over wat bewaard is: wat je net aanvinkte, hoort daarbij.
  const ids = gekozen();
  if (!(await bevestig(`Deze selectie van ${ids.length === 1 ? '1 speler' : `${ids.length} spelers`} publiceren? Elke speler krijgt bericht of hij erbij is.${ids.length > HOOGSTENS_OP_BLAD ? ` Let op: op het wedstrijdblad mogen er hoogstens ${HOOGSTENS_OP_BLAD}.` : ''}`, { ja: 'Publiceren' }))) return;
  const { bij, weg } = selectieVerschil(selectie?.geselecteerd ?? [], ids);
  if (bij.length || weg.length) {
    const eerst = await api('/api/admin/selectie', 'POST', { wedstrijd_id: huidigeActiviteit.id, persoon_ids: ids });
    if (eerst.status !== 200) return melding(eerst);
  }
  const uit = await api('/api/admin/selectie/publiceren', 'POST', { wedstrijd_id: huidigeActiviteit.id });
  if (uit.status !== 200) {
    melding(uit);
    return;
  }
  await toonAanwezigheid('wedstrijd', huidigeActiviteit.id);
  toon('selectiemelding', 'Gepubliceerd. Elke speler krijgt bericht.');
}
