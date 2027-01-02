// De pagina /bevestig.html (S104, 0.108.0): is dit e-mailadres van jou? Er is geen aanmelding, en de
// link meldt ook niemand aan. Er wordt pas iets bewaard na een tik op een knop.

import { bevestigLink } from './api.js';
import { el, toon, veilig } from './hulp.js';
import { pasHuisstijlToe } from './huisstijl.js';
import { pasDonkereModusToe } from './schermen/voorkeuren.js';
import { koppelTaalknoppen, startTaal, zetTaal } from './taal.js';

pasDonkereModusToe();
await startTaal();
pasHuisstijlToe();

const NIET = 'Dat lukt nu even niet. Probeer het straks opnieuw.';
const WEG = 'Deze link werkt niet meer, of je antwoordde al. Je hoeft niets te doen.';
let link = '';

/** Dezelfde mail kan twee keer opengaan in hetzelfde tabblad. */
async function laad() {
  link = location.hash.slice(1);
  for (const id of ['bevestigknoppen', 'bevestigzeker', 'bevestigmelding']) el(id).hidden = true;
  const uit = link ? await bevestigLink('/bekijken', { link }).catch(() => null) : { status: 404 };
  if (uit?.status !== 200) {
    el('bevestigwat').innerHTML = '';
    return toon('bevestigmelding', uit?.status === 404 ? WEG : NIET, true);
  }
  const { voornaam, club, taal, proef } = uit.body;
  // Koos die persoon al een taal, dan die. Anders wat dit toestel onthield, of wat de club koos.
  if (taal) await zetTaal(taal);
  el('bevestigwat').innerHTML = `<p translate="no"><strong>${veilig([voornaam, club].filter(Boolean).join(' · '))}</strong></p>
    <p>De club wil weten of ze je op dit adres bereikt. Ben jij dit?</p>${proef ? '<p class="klein">Dit is een voorbeeld: je antwoord wordt niet bewaard.</p>' : ''}`;
  el('bevestigknoppen').hidden = false;
}

async function antwoord(wat, knop) {
  knop.disabled = true;
  const uit = await bevestigLink('', { link, antwoord: wat }).catch(() => null);
  knop.disabled = false;
  if (uit?.status !== 200) return toon('bevestigmelding', uit?.body?.fout ? `Niet bewaard: ${uit.body.fout}` : NIET, true);
  el('bevestigknoppen').hidden = true;
  el('bevestigzeker').hidden = true;
  toon('bevestigmelding', wat === 'ja' ? 'Bedankt. Je adres is bevestigd.' : 'Bedankt. Er komen geen mails meer, en de club kijkt het na.');
}

const zeker = (ja) => { el('bevestigzeker').hidden = !ja; el('bevestigknoppen').hidden = ja; };
el('bevestigknoppen').addEventListener('click', (e) => {
  if (e.target.dataset.antwoord === 'ja') antwoord('ja', e.target);
  if (e.target.dataset.antwoord === 'nee') zeker(true);
});
el('bevestignee').addEventListener('click', (e) => antwoord('nee', e.target));
el('bevestigterug').addEventListener('click', () => zeker(false));
koppelTaalknoppen(el('taalknoppen'));
window.addEventListener('hashchange', laad);
await laad();
