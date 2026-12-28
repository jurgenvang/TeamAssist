// Andere activiteiten maken en opvolgen (S4, 0.88.0): een ploegfeest, een stage, een
// vergadering. Op twee plaatsen hetzelfde vak: bij het programma van een ploeg (de
// coach, voor zijn ploeg) en bij Dagelijks beheer (clubbreed of voor een groep).
//
// Twee stappen: eerst zien wie het krijgt, dan pas bewaren.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { kaart, dagTitel, gegroepeerd, gaatNietDoor, statusRegel } from '../kaart.js';
import { bevestig, zeg } from '../vraag.js';

const meervoud = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const GROEPEN = [['ploegen', 'Eén of meer ploegen'], ['iedereen', 'De hele club'], ['begeleiding', 'De begeleiding van alle ploegen'], ['officials', 'De officials']];

/** @param {{clubbreed, ploegen, team}} o  zonder clubbreed is het altijd voor `team` */
export function formulier(a = {}, { clubbreed = false, ploegen = [], vandaag = '' } = {}) {
  const v = (x) => veilig(x ?? '');
  const groep = a.doelgroep ?? 'ploegen';
  return `<div class="velden">
      <label>Naam <input type="text" data-veld="naam" maxlength="80" value="${v(a.naam)}" placeholder="bv. Ploegfeest"></label>
      <label>Dag <input type="date" data-veld="datum" min="${v(vandaag)}" value="${v(a.datum)}"></label>
      <label>Laatste dag (als het langer duurt) <input type="date" data-veld="tot" min="${v(vandaag)}" value="${v(a.tot)}"></label>
      <label>Van <input type="time" data-veld="begin" value="${v(a.begin)}"></label>
      <label>Tot (niet verplicht) <input type="time" data-veld="einde" value="${v(a.einde)}"></label>
      <label>Plaats (niet verplicht) <input type="text" data-veld="plaats" maxlength="200" value="${v(a.plaats)}"></label>
    </div>
    <label class="veld"><span>Uitleg (niet verplicht)</span><textarea data-veld="uitleg" rows="3" maxlength="1500">${v(a.uitleg)}</textarea></label>
    ${clubbreed ? `<label class="veld"><span>Voor wie</span><select data-veld="doelgroep">${GROEPEN.map(([k, t]) => `<option value="${k}"${k === groep ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <fieldset data-ploegkeuze${groep === 'ploegen' ? '' : ' hidden'}><legend>Welke ploegen</legend>${ploegen.map((p) => `<label class="vinkregel"><input type="checkbox" data-ploeg="${v(p.guid)}"${a.ploegen?.includes(p.guid) ? ' checked' : ''}> ${v(p.naam)}</label>`).join('')}</fieldset>` : ''}
    <details${a.plaatsen || a.inschrijven_tot || a.prijs ? ' open' : ''}><summary>Inschrijven, plaatsen en prijs</summary>
      <div class="velden">
        <label>Aantal plaatsen <input type="number" data-veld="plaatsen" min="1" max="1000" step="1" inputmode="numeric" value="${v(a.plaatsen)}"></label>
        <label>Laatste dag om in te schrijven <input type="date" data-veld="inschrijven_tot" min="${v(vandaag)}" value="${v(a.inschrijven_tot)}"></label>
        <label>Prijs <input type="text" data-veld="prijs" maxlength="60" value="${v(a.prijs)}" placeholder="bv. € 45"></label>
      </div>
      <p class="klein">Zijn alle plaatsen weg, dan komt de volgende op de wachtlijst. Valt er iemand weg, dan schuift de eerste vanzelf op en krijgt die een bericht. Ook begeleiding die inschrijft, neemt een plaats in. Betalen gebeurt niet in de app.</p>
    </details>
    <label class="vinkregel"><input type="checkbox" data-veld="antwoord"${a.antwoord === 0 ? '' : ' checked'}> Vragen wie er komt</label>
    <label class="vinkregel"><input type="checkbox" data-veld="bericht" checked> Een bericht sturen</label>
    <p class="gaat-niet-door" data-fout hidden></p>
    <div class="knoppen"><button type="button" data-bekijk>Bekijken</button><button type="button" class="stil" data-sluitvak>Sluiten</button></div>
    <p class="klein">Je ziet eerst wie het krijgt. Er vertrekt nog niets.</p>`;
}

export function voorbeeld(p, wat = 'Bewaren') {
  return `${p.vervallen ? `<p class="botsing">${meervoud(p.vervallen, 'antwoord vervalt', 'antwoorden vervallen')}: het is een andere dag, dus iedereen antwoordt opnieuw.</p>` : ''}
    ${p.krijgenPlaats ? `<p>${meervoud(p.krijgenPlaats, 'persoon schuift', 'personen schuiven')} van de wachtlijst op en ${p.krijgenPlaats === 1 ? 'krijgt' : 'krijgen'} een bericht.</p>` : ''}
    ${p.naarWachtlijst ? `<p class="botsing">${meervoud(p.naarWachtlijst, 'persoon verliest zijn plaats', 'personen verliezen hun plaats')} en ${p.naarWachtlijst === 1 ? 'komt' : 'komen'} op de wachtlijst, met een bericht.</p>` : ''}
    <p><b>Voor:</b> ${meervoud(p.mensen, 'persoon', 'personen')}${p.mensen ? ', jijzelf niet meegeteld' : ' behalve jijzelf'}.</p>
    ${p.bericht ? `<div class="bericht"><b>${veilig(p.bericht.onderwerp)}</b>\n${veilig(p.bericht.inhoud)}</div>` : '<p class="klein">Er vertrekt geen bericht. De activiteit staat wel in ieders agenda.</p>'}
    <p class="gaat-niet-door" data-fout hidden></p>
    <div class="knoppen"><button type="button" data-voeruit>${wat}${p.bericht && p.mensen ? ' en verwittigen' : ''}</button><button type="button" class="stil" data-terug>Terug</button></div>`;
}

export function uitslag(b, wat = 'De activiteit is bewaard.') {
  const x = b.berichten;
  if (!x) return wat;
  if (x.omgeleid) return `${wat} De berichten gingen naar het testadres, niet naar de mensen zelf.`;
  return `${wat} ${meervoud(x.verstuurd, 'persoon is', 'personen zijn')} verwittigd.${x.uitgesteld ? ` Bij ${x.uitgesteld} vertrekt een mail later, want de daggrens is bereikt.` : ''}${x.niet ? ` ${meervoud(x.niet, 'persoon kreeg', 'personen kregen')} geen bericht${x.reden ? ` (${x.reden})` : ''}.` : ''}`;
}

const VOOR = { iedereen: 'de hele club', begeleiding: 'de begeleiding', officials: 'de officials' };

const metInschrijving = (a) => a.plaatsen != null || Boolean(a.inschrijven_tot);

/** Hoe vol zit het (C44)? */
function inschrijfStand(a) {
  const delen = [];
  if (metInschrijving(a)) delen.push(a.plaatsen ? `<b>${Math.min(a.ja, a.plaatsen)} van ${a.plaatsen}</b> plaatsen bezet${a.ja > a.plaatsen ? `, ${a.ja - a.plaatsen} op de wachtlijst` : ''}` : `<b>${a.ja}</b> ingeschreven`);
  if (a.inschrijven_tot) delen.push(`inschrijven tot en met ${veilig(dagTitel(a.inschrijven_tot))}`);
  if (a.prijs) delen.push(veilig(a.prijs));
  return delen.length ? `<p class="klein">${delen.join(' · ')}</p>` : '';
}

/** De kaart voor wie ze beheert: met de tellingen en de knoppen. */
export function beheerKaart(a) {
  const weg = gaatNietDoor(a);
  return kaart({
    soort: 'activiteit', label: true, datum: a.datum, uur: a.begin, ploeg: a.naam, locatie: a.plaats, toestand: weg ? 'weg' : null,
    inhoud: `${a.tot ? `<p class="klein">tot en met ${veilig(dagTitel(a.tot))}</p>` : ''}${statusRegel(a)}<p class="klein">Voor ${veilig(VOOR[a.doelgroep] ?? a.ploegnamen.join(', '))}</p>
      ${inschrijfStand(a)}${a.antwoord && !weg && !metInschrijving(a) ? `<p class="antwoorden"><span data-kleur="ja">Komt <b>${a.ja}</b></span> <span data-kleur="nee">Niet <b>${a.nee}</b></span></p>` : ''}`,
    acties: `<div class="vast"><span class="vast-knoppen">${a.antwoord ? `<button type="button" data-act-wie="${a.id}">Wie komt er?</button>` : ''}${a.wijzigen ? `<button type="button" data-act-wijzig="${a.id}">Wijzigen</button><button type="button" data-act-weg="${a.id}">Afgelasten</button>` : ''}</span></div><div data-actvak="${a.id}" hidden></div>`,
  });
}

export function wieHtml({ komt, niet, open, wacht = [], inschrijven = false }) {
  const rij = (kop, namen) => (namen.length ? `<p><b>${kop} (${namen.length}):</b> ${namen.map(veilig).join(', ')}</p>` : '');
  // Bij inschrijven staan ze in volgorde: genummerd leest dat als een lijst.
  const lijst = (kop, namen) => (namen.length ? `<p><b>${kop} (${namen.length}):</b></p><ol class="inschrijflijst">${namen.map((n) => `<li>${veilig(n)}</li>`).join('')}</ol>` : '');
  return `${inschrijven ? lijst('Ingeschreven', komt) + lijst('Wachtlijst', wacht) : rij('Komt', komt)}${rij('Komt niet', niet)}${open.length ? `<details><summary>Geen antwoord (${open.length})</summary><p class="klein">${open.map(veilig).join(', ')}</p></details>` : ''}` || '<p class="klein">Niemand.</p>';
}

/** Het formulier in `vak`. `klaar(tekst)` als er iets bewaard is. */
export function openVorm(vak, a, { team = null, clubbreed = false, ploegen = [], klaar }) {
  let gevraagd = { ...a };
  const vandaag = new Date().toLocaleDateString('sv-SE');
  const teken = () => {
    vak.className = 'wijzigvak';
    vak.innerHTML = formulier(gevraagd, { clubbreed, ploegen, vandaag });
    vak.hidden = false;
  };
  const lees = () => {
    const w = {};
    for (const x of vak.querySelectorAll('[data-veld]')) w[x.dataset.veld] = x.type === 'checkbox' ? x.checked : x.value;
    w.ploegen = clubbreed ? [...vak.querySelectorAll('[data-ploeg]')].filter((x) => x.checked).map((x) => x.dataset.ploeg) : a?.id ? a.ploegen : [team];
    return { ...w, id: a?.id ?? null, doelgroep: w.doelgroep ?? a?.doelgroep ?? 'ploegen' };
  };
  vak.onchange = (e) => {
    if (e.target.dataset.veld === 'doelgroep') vak.querySelector('[data-ploegkeuze]').hidden = e.target.value !== 'ploegen';
  };
  vak.onclick = async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    e.stopPropagation();
    if ('sluitvak' in knop.dataset) vak.hidden = true;
    else if ('terug' in knop.dataset) teken();
    else {
      const uitvoeren = 'voeruit' in knop.dataset;
      let vraag = gevraagd;
      if (!uitvoeren) {
        vraag = lees();
        gevraagd = { ...vraag, antwoord: vraag.antwoord ? 1 : 0 };
      } else vraag = { ...gevraagd, antwoord: gevraagd.antwoord === 1 };
      for (const k of vak.querySelectorAll('button')) k.disabled = true;
      const uit = await api('/api/admin/activiteiten', 'POST', { ...vraag, uitvoeren }).catch(() => ({ status: 0 }));
      if (!knop.isConnected) return;
      if (uit.status !== 200) {
        for (const k of vak.querySelectorAll('button')) k.disabled = false;
        const p = vak.querySelector('[data-fout]');
        p.textContent = `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`;
        p.hidden = false;
      } else if (uitvoeren) {
        vak.hidden = true;
        klaar(uitslag(uit.body));
      } else vak.innerHTML = voorbeeld(uit.body);
    }
  };
  teken();
}

/** De knoppen op beheerKaart(). Geeft true als de tik voor een activiteit was. */
export async function tikActiviteit(knop, { activiteiten, ploegen = [], clubbreed = false, klaar }) {
  const { actWie, actWijzig, actWeg } = knop.dataset;
  const id = Number(actWie ?? actWijzig ?? actWeg);
  if (!id) return false;
  const a = activiteiten.find((x) => x.id === id);
  const vak = knop.closest('article').querySelector('[data-actvak]');
  if (!vak.hidden && vak.dataset.wat === Object.keys(knop.dataset)[0]) {
    vak.hidden = true;
    return true;
  }
  vak.dataset.wat = Object.keys(knop.dataset)[0];
  vak.onclick = null;
  if (actWijzig) openVorm(vak, a, { clubbreed, ploegen, klaar });
  else if (actWie) {
    const uit = await api(`/api/admin/activiteiten/wie?id=${id}`).catch(() => ({ status: 0 }));
    vak.className = 'wijzigvak';
    vak.innerHTML = uit.status === 200 ? wieHtml(uit.body) : `<p class="melding fout">Dat lukte niet: ${veilig(uit.body?.fout ?? 'geen verbinding')}</p>`;
    vak.hidden = false;
  } else {
    knop.disabled = true;
    const plan = await api('/api/admin/activiteiten/afgelasten', 'POST', { id });
    if (plan.status !== 200) await zeg(plan.body?.fout ?? 'Dat lukte niet.');
    else if ((await bevestig(`"${a.naam}" gaat niet door? ${meervoud(plan.body.mensen, 'persoon krijgt', 'personen krijgen')} daar bericht van.`, { ja: 'Gaat niet door', gevaar: true }))) {
      const uit = await api('/api/admin/activiteiten/afgelasten', 'POST', { id, uitvoeren: true });
      if (uit.status === 200) klaar(uitslag(uit.body, 'De activiteit is afgelast.'));
      else await zeg(uit.body?.fout ?? 'Dat lukte niet.');
    }
    knop.disabled = false;
  }
  return true;
}

// --- Dagelijks beheer: clubbreed ----------------------------------------------

let stand = null;

export async function laadClubActiviteiten() {
  const uit = await api('/api/admin/activiteiten').catch(() => ({ status: 0 }));
  if (uit.status !== 200) return toon('clubactmelding', `Ophalen lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  stand = uit.body;
  el('clubactlijst').innerHTML = stand.activiteiten.length ? gegroepeerd(stand.activiteiten, beheerKaart, { per: 'maand' }) : '<p class="klein">Er staat niets gepland.</p>';
}

async function naBewaren(tekst) {
  await laadClubActiviteiten();
  toon('clubactmelding', tekst);
}

export function koppelClubActiviteiten() {
  const opties = () => ({ clubbreed: true, ploegen: stand?.ploegen ?? [], klaar: naBewaren });
  el('clubactnieuw').addEventListener('click', () => {
    el('clubactmelding').hidden = true;
    openVorm(el('clubactvak'), { doelgroep: 'iedereen' }, opties());
  });
  el('clubactlijst').addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (knop && stand) tikActiviteit(knop, { ...opties(), activiteiten: stand.activiteiten });
  });
}
