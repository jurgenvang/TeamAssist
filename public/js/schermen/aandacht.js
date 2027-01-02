// Aandacht (0.93.0): wat er te doen is bij Beheer, wat er per ploeg ontbreekt, de eerste
// stappen van een nieuwe club, en zoeken in alle schermen van Beheer.
//
// Dit scherm doet zelf niets: elke regel brengt je naar het scherm waar het werk staat.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { TABBLADEN, plaatsVan, schermenInBeeld, zetBeheerTeller } from '../navigatie.js';
import { vraagPloeg } from './ploegen.js';
import { zoekPersonen } from './personen.js';

let gaNaar = () => {};

const aantal = (n, een, meer) => `${Number(n)} ${Number(n) === 1 ? een : meer}`;
/** Per onderwerp: de tekst, het tabblad en het deel dat opengaat. */
export const PUNTEN = {
  clubvragen: { tekst: (n) => aantal(n, 'vraag van een lid wacht op antwoord', 'vragen van leden wachten op antwoord'), tab: 'berichtenbeheer', deel: 'clubvragenblok' },
  oudervragen: { tekst: (n) => aantal(n, 'ouder om goed te keuren', 'ouders om goed te keuren'), tab: 'personen', deel: 'oudervragen' },
  aanmeldingen: { tekst: (n) => aantal(n, 'persoon raakt niet binnen', 'personen raken niet binnen'), tab: 'personen', deel: 'aanmeldingen' },
  mails: { tekst: (n) => aantal(n, 'persoon krijgt geen mails: het adres werd geweigerd', 'personen krijgen geen mails: hun adres werd geweigerd'), tab: 'personen', deel: 'bereik' },
  verkeerdadres: { tekst: (n) => aantal(n, 'e-mailadres is niet van de persoon bij wie het staat', 'e-mailadressen zijn niet van de persoon bij wie ze staan'), tab: 'personen' },
  officials: { tekst: (n) => aantal(n, 'probleem gemeld door een official', 'problemen gemeld door officials'), tab: 'cluboverzicht' },
  botsingen: { tekst: (n) => aantal(n, 'training botst met een thuiswedstrijd', 'trainingen botsen met een thuiswedstrijd'), tab: 'zaalbeheer' },
  appmeldingen: { tekst: (n) => aantal(n, 'nieuwe melding over de app', 'nieuwe meldingen over de app'), tab: 'techniek', deel: 'appmeldingenblok' },
  logboek: { tekst: (n) => aantal(n, 'probleem staat open in het logboek', 'problemen staan open in het logboek'), tab: 'logboek' },
};

export const STAPPEN = {
  club: ['De club kiezen: naam en nummer bij Basketbal Vlaanderen', 'configuratie', 'Instellingen'],
  huisstijl: ['Logo en kleuren van de club', 'configuratie', 'Huisstijl'],
  beheerder: ['Een tweede Club Admin, voor als jij er niet bent', 'personen'],
  ploegen: ['Ploegen ophalen bij de bond, en aanvinken welke je volgt', 'ploegen'],
  leden: ['Spelers en staf ophalen', 'ploegen'],
  coaches: ['Elke ploeg een coach geven', 'personen'],
  zalen: ['De zalen, met hun uren', 'zaalbeheer', 'Zalen'],
  trainingen: ['De vaste trainingen per ploeg', 'planning'],
  privacy: ['De privacyverklaring nalezen en publiceren', 'configuratie', 'Privacyverklaring'],
  backup: ['Elke nacht een backup', 'techniek', 'Backup'],
  berichten: ['Als laatste: berichten echt versturen', 'configuratie', 'Instellingen'],
};

const MIST = { coach: 'geen coach', spelers: 'geen spelers', trainingen: 'geen trainingen' };

const knop = (tekst, data) => `<button type="button" class="alslink" ${Object.entries(data).filter(([, w]) => w).map(([k, w]) => `data-${k}="${veilig(w)}"`).join(' ')}>${veilig(tekst)}</button>`;

export function aandachtHtml({ punten, ploegen, stappen }) {
  const delen = [];
  // Een club die nog moet beginnen, ziet de stappen eerst; daarna staan ze onderaan.
  const klaar = (stappen ?? []).filter((s) => s.klaar).length;
  let stappenHtml = '';
  if (stappen) {
    stappenHtml = `<h3>Eerste stappen</h3><p class="klein">${klaar} van ${stappen.length} klaar. In deze volgorde gaat het vlotst.</p>
      <ol class="stappen">${stappen.map((s) => {
        const [tekst, tab, deel] = STAPPEN[s.code];
        return `<li data-klaar="${s.klaar}">${knop(tekst, { tab, titel: deel })}${s.klaar ? ' <span class="klein">klaar</span>' : ''}</li>`;
      }).join('')}</ol><p><button type="button" class="stil" data-stappenweg>Niet meer tonen</button></p>`;
  }
  const eerst = klaar * 2 < (stappen?.length ?? 0);
  if (eerst) delen.push(stappenHtml);
  delen.push(`<h3>Wat vraagt aandacht</h3>${punten.length
    ? `<ul class="lijst-rijen">${punten.map((p) => `<li>${knop(PUNTEN[p.code].tekst(p.aantal), { tab: PUNTEN[p.code].tab, deel: PUNTEN[p.code].deel })}</li>`).join('')}</ul>`
    : '<p class="klein">Niets. Alles is in orde.</p>'}`);
  if (ploegen) {
    delen.push(`<h3>Wat ontbreekt per ploeg</h3>${ploegen.length
      ? `<ul class="lijst-rijen">${ploegen.map((p) => `<li>${knop(p.naam, { ploeg: p.guid })}<br><span class="klein">${[
        ...p.mist.map((m) => MIST[m]), p.zonder_adres && aantal(p.zonder_adres, 'speler zonder e-mailadres', 'spelers zonder e-mailadres'),
      ].filter(Boolean).join(' · ')}</span></li>`).join('')}</ul>
        ${ploegen.some((p) => p.zonder_adres) ? '<p class="klein">Een speler telt als zonder e-mailadres als ook geen ouder er een heeft.</p>' : ''}`
      : '<p class="klein">Elke gevolgde ploeg heeft een coach, spelers en trainingen, en iedereen is te bereiken.</p>'}`);
  }
  if (!eerst) delen.push(stappenHtml);
  return delen.join('');
}

export async function laadAandacht() {
  const uit = await api('/api/admin/aandacht');
  el('aandachtlijst').innerHTML = uit.status === 200 ? aandachtHtml(uit.body) : `<p class="melding fout">Dat lukte niet: ${veilig(uit.body?.fout)}</p>`;
  if (uit.status === 200) zetBeheerTeller(uit.body.punten.length);
}

/** Bij het starten: enkel het getal. Wie dit tabblad niet heeft, vraagt niets op. */
export async function werkTeller(rechten) {
  if (!TABBLADEN.find((t) => t.id === 'aandacht').recht.some((r) => Object.hasOwn(rechten ?? {}, r))) return;
  const uit = await api('/api/admin/aandacht?teller=1');
  if (uit.status === 200) zetBeheerTeller(uit.body.aantal);
}

// --- Zoeken in Beheer (S60) --------------------------------------------------

// Woorden waarmee iemand zoekt, maar die pas op het scherm staan als het geladen is.
export const ZOEKWOORDEN = {
  Instellingen: 'testadres omleiden berichten versturen adres van de app mailgrens afzender maildienst clubnaam bondaccount vertrekplaats opkuis',
  Huisstijl: 'logo kleur kleuren donker',
  Modules: 'aanzetten uitzetten onderdeel',
  Mails: 'wachtrij daggrens resend cloudflare',
  Activiteiten: 'feest stage kamp vergadering',
  Zalen: 'sporthal terrein blok uren',
  'Extern lezen': 'api sleutel',
  Tarieven: 'bedrag vergoeding',
  'Testgegevens wissen': 'leegmaken reset opnieuw beginnen verwijderen',
};

const plat = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** @param {{titel, tab, tekst}[]} bron  elk woord moet voorkomen; een treffer in de titel eerst */
export function zoekInBeheer(bron, vraag, hoogstens = 8) {
  const woorden = plat(vraag).split(' ').filter((w) => w.length > 1);
  if (!woorden.length) return [];
  const punt = (b) => woorden.reduce((som, w) => {
    const [titel, tekst] = [plat(b.titel), plat(b.tekst)];
    return som === null ? null : titel.includes(w) ? som + 2 : tekst.includes(w) ? som + 1 : null;
  }, 0);
  return bron.map((b) => ({ ...b, punt: punt(b) })).filter((b) => b.punt !== null).sort((a, b) => b.punt - a.punt).slice(0, hoogstens);
}

// Alles van Beheer, en wat van de officials in te stellen is: dat stond vroeger ook hier (S111).
const TE_DOORZOEKEN = (t) => t.id !== 'aandacht' && (t.groep === 'beheer' || t.id === 'yobeheer');

/** Alles wat openklapt in de schermen die deze persoon heeft. */
function verzamel() {
  const bron = [];
  for (const { id: tab, naam: titel } of schermenInBeeld().filter(TE_DOORZOEKEN)) {
    const sectie = el(`tab-${tab}`);
    if (!sectie) continue;
    const naam = plaatsVan(tab);
    bron.push({ tab, titel, tekst: '' });
    for (const d of sectie.querySelectorAll('details')) {
      const dicht = d.closest('[hidden]');
      const titel = d.querySelector(':scope > summary')?.textContent.trim();
      if (!titel || (dicht && dicht !== sectie)) continue;
      bron.push({ tab, naam, titel, tekst: `${d.textContent} ${ZOEKWOORDEN[titel] ?? ''}`, deel: d });
    }
  }
  return bron;
}

function open(tab, deel) {
  gaNaar(tab);
  if (!deel) return;
  for (let d = deel; d && d.id !== `tab-${tab}`; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true;
  // Pas na het laden van het scherm: wat erboven staat, krijgt dan nog hoogte.
  setTimeout(() => {
    deel.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -90); // onder de kopstrook uit
    deel.querySelector('summary')?.focus({ preventScroll: true });
  }, 400);
}

const metTitel = (tab, titel) => [...el(`tab-${tab}`).querySelectorAll('details')].find((d) => d.querySelector(':scope > summary')?.textContent.trim() === titel) ?? null;

export function koppelAandacht(naar) {
  gaNaar = naar;
  let treffers = [];
  const lijst = el('beheertreffers');
  el('beheerzoek').addEventListener('input', () => {
    const vraag = el('beheerzoek').value.trim();
    treffers = zoekInBeheer(verzamel(), vraag);
    const personen = schermenInBeeld().some((t) => t.id === 'personen') && vraag.length > 1;
    lijst.innerHTML = treffers.map((t, i) => `<li><button type="button" class="alslink" data-treffer="${i}">${veilig(t.titel)}</button>${t.naam ? ` <span class="klein">bij ${veilig(t.naam)}</span>` : ''}</li>`).join('')
      + (personen ? `<li><button type="button" class="alslink" data-persoonzoek>Zoek een persoon met “${veilig(vraag)}”</button></li>` : '')
      + (vraag.length > 1 && !treffers.length && !personen ? '<li class="klein">Niets gevonden.</li>' : '');
  });
  lijst.addEventListener('click', (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    if ('persoonzoek' in k.dataset) {
      el('zoekterm').value = el('beheerzoek').value.trim();
      gaNaar('personen');
      zoekPersonen();
    } else open(treffers[k.dataset.treffer].tab, treffers[k.dataset.treffer].deel);
  });
  el('aandachtlijst').addEventListener('click', async (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.ploeg) {
      vraagPloeg(k.dataset.ploeg);
      gaNaar('ploegen');
    } else if (k.dataset.tab) open(k.dataset.tab, k.dataset.deel ? el(k.dataset.deel) : k.dataset.titel ? metTitel(k.dataset.tab, k.dataset.titel) : null);
    else if ('stappenweg' in k.dataset) {
      k.disabled = true;
      await api('/api/admin/aandacht/stappen', 'POST', { weg: true });
      laadAandacht();
    }
  });
}
