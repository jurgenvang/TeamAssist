// Nog even aanvullen (C47, 0.95.0): één keer vragen wat de club nog niet weet, in plaats van
// te hopen dat iemand het zelf vindt bij Mijn gegevens.
//
// Enkel wat ontbreekt, en nooit iets wat iemand al beantwoordde. Wat er ontbreekt, zegt de
// server (src/routes/mijngegevens.js); of meldingen aan kunnen, weet enkel dit toestel. Daarom
// houdt ook het toestel bij dat er al gevraagd is: op je telefoon zijn meldingen een andere
// vraag dan op je computer.

import { api, netstand } from '../api.js';
import { el, veilig } from '../hulp.js';
import { koppelContactvelden } from '../contactvelden.js';
import { openPaneel, paneelOpen, sluitPaneel } from '../paneel.js';
import { kanMeldingenVragen, zetMeldingenAan } from './meldingen.js';
import { kanSleutel } from '../passkey.js';
import { sleutelGekend } from './aanmelden.js';
import { legKlaar, stelSleutelIn } from './sleutels.js';

const sleutel = (id) => `teamassist.aangevuld.${id}`;
// Kan het toestel niets onthouden, dan vragen we het niet: anders komt het elke keer terug.
const alGevraagd = (id) => { try { return localStorage.getItem(sleutel(id)) === '1'; } catch { return true; } };
// Face ID kwam er later bij (0.98.2): wie de rest al kreeg, krijgt enkel die vraag nog.
const gezicht = (id) => `gezicht.${id}`;
const onthoud = (id) => { try { localStorage.setItem(sleutel(id), '1'); } catch { /* zie hierboven */ } };

/** Zuiver, dus te testen zonder browser. Leeg als er niets te vragen valt. */
export function aanvulHtml({ email = false, gsm = false, foto = [], meldingen = false, sleutel: metSleutel = false }) {
  const deel = (wat, kop, uitleg, inhoud) => `<section class="aanvuldeel" data-aanvul="${wat}"><h3>${kop}</h3><p class="klein">${uitleg}</p>${inhoud}<p class="melding" role="status" hidden></p></section>`;
  return [
    // Binnengekomen met een sms (S123, 0.108.0).
    email && deel('email', 'Je e-mailadres', 'Dan meld je je de volgende keer aan met een mail, en krijg je ook de berichten van de club. Het moet niet. Je kan ook Face ID of je vingerafdruk instellen, of weer een sms vragen.',
      `<form data-aanvulemail class="gegevensform"><label class="veld"><span>E-mailadres</span><input type="email" maxlength="100" autocomplete="email" placeholder="jouw@adres.be" required></label>
        <button type="submit">Stuur een code</button></form>
      <form data-aanvulcode class="gegevensform" hidden><label class="veld"><span>Code</span><input type="text" inputmode="numeric" maxlength="10" autocomplete="one-time-code" placeholder="123456" required></label>
        <button type="submit">Bevestigen</button></form>`),
    gsm && deel('gsm', 'Je gsm-nummer', 'Voor de begeleiding van je ploeg (of die van je kind) en de beheerders, als er dringend iets is. Andere leden zien het niet, tenzij je dat zelf aanzet.',
      `<form data-aanvulgsm class="gegevensform"><label class="veld"><span>Gsm</span><input type="tel" data-gegeven="tel_gsm" maxlength="100" autocomplete="tel" placeholder="+32 470 12 34 56" required></label>
        <button type="submit">Bewaren</button></form>`),
    foto.length > 0 && deel('foto', 'Foto\'s', 'Mag de club foto\'s gebruiken op de site, op sociale media en in het clubblad? Kies je niets, dan geldt dat niet als ja. Je kan dit altijd wijzigen.',
      foto.map((p) => `<div class="aanvulkeuze" role="group" aria-label="Foto's"><span>${p.zelf ? 'Van jezelf' : `<span translate="no">${veilig(p.naam)}</span>`}</span>
        <button type="button" class="stil" data-foto="ja" data-wie="${p.zelf ? '' : veilig(p.id)}" aria-pressed="false">Ja</button>
        <button type="button" class="stil" data-foto="nee" data-wie="${p.zelf ? '' : veilig(p.id)}" aria-pressed="false">Nee</button></div>`).join('')),
    meldingen && deel('meldingen', 'Meldingen op dit toestel', 'Dan zie je meteen dat een training verplaatst is of dat je nog moet antwoorden. Je krijgt je mails ook nog.',
      '<button type="button" id="aanvulmeldingen">Meldingen aanzetten</button>'),
    metSleutel && deel('sleutel', 'Aanmelden met Face ID of vingerafdruk', 'Dan heb je de volgende keer geen code uit een mail nodig. Je gezicht of vingerafdruk blijft op je toestel: de club krijgt die nooit.',
      '<button type="button" id="aanvulsleutel">Instellen op dit toestel</button>'),
  ].filter(Boolean).join('');
}

function zeg(deel, tekst, foutief = false) {
  const vak = deel.querySelector('.melding');
  vak.textContent = tekst;
  vak.classList.toggle('fout', foutief);
  vak.hidden = false;
}

async function bewaar(deel, pad, body) {
  const uit = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
  const gelukt = uit.status === 200;
  zeg(deel, gelukt ? 'Bewaard.' : `Niet bewaard: ${uit.body?.fout ?? 'geen verbinding'}`, !gelukt);
  return gelukt;
}

// Hiermee werkt de code uit de mail enkel hier.
let codeGeheim = null;

/** Eerst de code vragen, dan ze intypen: dezelfde twee stappen als bij Mijn gegevens. */
async function zetEmail(deel, form) {
  const waarde = form.querySelector('input').value.trim();
  const vraag = 'aanvulemail' in form.dataset;
  const uit = await api(vraag ? '/api/mij/email/code' : '/api/mij/email', 'POST',
    vraag ? { email: waarde.toLowerCase() } : { code: waarde.replace(/\D/g, ''), pogingen: [codeGeheim] }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) return zeg(deel, `Niet gelukt: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  if (!vraag) {
    for (const f of deel.querySelectorAll('form')) f.hidden = true;
    return zeg(deel, 'Bewaard.');
  }
  codeGeheim = uit.body.poging;
  deel.querySelector('[data-aanvulcode]').hidden = false;
  deel.querySelector('[data-aanvulcode] input').focus();
  zeg(deel, 'Er is een mail met een code onderweg. Kwam er niets aan, kijk dan na of het adres juist is.');
}

/** Bij het openen van de app, na de rondleiding. Wijkt voor alles wat al openstaat. */
export async function vraagAanvullen(persoonId) {
  if (paneelOpen() || !netstand().net) return;
  const rest = !alGevraagd(persoonId);
  const metSleutel = !alGevraagd(gezicht(persoonId)) && !sleutelGekend() && (await kanSleutel());
  if (!rest && !metSleutel) return;
  const uit = rest ? await api('/api/mij/aanvullen').catch(() => null) : { status: 200, body: {} };
  if (uit?.status !== 200) return; // een volgende keer
  const html = aanvulHtml({ ...uit.body, meldingen: rest && (await kanMeldingenVragen()), sleutel: metSleutel });
  // Was iemand intussen al ergens mee bezig, dan storen we niet en proberen we het later nog eens.
  if (paneelOpen() || document.activeElement?.matches?.('input, textarea, select')) return;
  onthoud(persoonId);
  if (metSleutel) onthoud(gezicht(persoonId));
  if (!html) return;
  if (metSleutel) legKlaar();
  el('aanvullijst').innerHTML = html;
  openPaneel('aanvulscherm');
}

let gekoppeld = false;
export function koppelAanvullen() {
  if (gekoppeld) return;
  gekoppeld = true;
  const lijst = el('aanvullijst');
  koppelContactvelden(lijst, (vak) => vak.dataset?.gegeven);
  lijst.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knop = e.target.querySelector('button');
    const deel = e.target.closest('.aanvuldeel');
    knop.disabled = true;
    if (deel.dataset.aanvul === 'email') await zetEmail(deel, e.target);
    else await bewaar(deel, '/api/mij/gegevens', { tel_gsm: e.target.querySelector('input').value });
    knop.disabled = false;
  });
  lijst.addEventListener('click', async (e) => {
    const { foto, wie } = e.target.dataset;
    const deel = e.target.closest('.aanvuldeel');
    if (foto) {
      const knoppen = [...e.target.closest('.aanvulkeuze').querySelectorAll('button')];
      for (const k of knoppen) k.disabled = true;
      const gelukt = await bewaar(deel, '/api/mij/toestemming', { foto: foto === 'ja', ...(wie ? { voor: wie } : {}) });
      for (const k of knoppen) {
        k.disabled = false;
        if (gelukt) k.setAttribute('aria-pressed', String(k === e.target));
      }
    }
    // Rechtstreeks uit de tik: anders weigert een iPhone het zonder te vragen.
    if (e.target.id === 'aanvulmeldingen' && (await zetMeldingenAan(e.target, (tekst, foutief) => zeg(deel, tekst, foutief)))) e.target.hidden = true;
    if (e.target.id === 'aanvulsleutel' && (await stelSleutelIn(e.target, (tekst, foutief) => zeg(deel, tekst, foutief)))) e.target.hidden = true;
  });
  el('aanvulklaar').addEventListener('click', sluitPaneel);
}
