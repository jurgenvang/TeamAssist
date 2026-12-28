// Elke nacht een backup (S25, 0.88.0), bij Configuratie, onder Backup.

import { api, apiBytes } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { MIN_WACHTWOORD } from '../backup.js';
import { maakSleutel, openNacht, openSleutel } from '../nachtbackup.js';
import { bewaarBestand, bezigMet, toonVergelijking } from './backup.js';
import { bevestig } from '../vraag.js';

const PAD = '/api/admin/backup/nacht';
const dagTekst = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });

export function nachtHtml(b) {
  if (!b.opslag) return '<p>Dit staat nog niet aan. Je hebt er een opslagruimte bij Cloudflare voor nodig: de stappen staan in de README, bij „Elke nacht een backup”.</p>';
  if (!b.kenmerk) return '<p><strong>Er is nog geen sleutelbestand.</strong> Zonder maakt de app geen backup.</p>';
  const laatste = b.dagen.find((d) => d.klaar);
  return `<p>${laatste ? `Laatste volledige backup: <strong>${dagTekst(laatste.dag)}</strong>. Er ${b.dagen.length === 1 ? 'staat er 1' : `staan er ${b.dagen.length}`}.` : 'Er is nog geen backup. De eerste komt vannacht.'}</p>
    <p class="klein">Sleutelbestand met kenmerk ${veilig(b.kenmerk)}.</p>`;
}

async function vraag(pad, methode, body) {
  const uit = await api(`${PAD}${pad}`, methode, body);
  if (uit.status !== 200) throw new Error(uit.body?.fout ?? `fout ${uit.status}`);
  return uit.body;
}

async function laad() {
  if (!el('nachtbackup').open) return;
  try {
    const b = await vraag('');
    el('nachtstand').innerHTML = nachtHtml(b);
    el('nachtsleuteldeel').hidden = !b.opslag;
    el('nachtnu').hidden = !b.kenmerk;
    const klaar = (b.dagen ?? []).filter((d) => d.klaar);
    el('nachtterugdeel').hidden = !klaar.length;
    el('nachtdag').innerHTML = klaar.map((d) => `<option value="${d.dag}">${dagTekst(d.dag)}</option>`).join('');
  } catch (e) {
    toon('nachtmelding', `Laden lukte niet: ${e.message}`, true);
  }
}

async function nieuweSleutel(meld) {
  const wachtwoord = el('nachtwachtwoord').value;
  if (wachtwoord.length < MIN_WACHTWOORD) throw new Error(`kies een wachtwoord van minstens ${MIN_WACHTWOORD} tekens`);
  if (wachtwoord !== el('nachtwachtwoord2').value) throw new Error('de twee wachtwoorden zijn niet gelijk');
  const { kenmerk } = await vraag('');
  if (kenmerk && !(await bevestig('Er is al een sleutelbestand. De backups die er staan, open je enkel met het oude. Toch een nieuw maken?', { ja: 'Nieuw maken' }))) return;
  meld('Bezig …');
  const { publiek, bestand } = await maakSleutel(wachtwoord);
  const uit = await vraag('/sleutel', 'POST', { publiek });
  bewaarBestand(bestand, `teamassist-sleutel-${uit.kenmerk}.tasleutel`);
  el('nachtwachtwoord').value = '';
  el('nachtwachtwoord2').value = '';
  meld('Sleutelbestand gedownload. Bewaar het samen met een tweede persoon, op een andere plaats dan het wachtwoord. Zonder die twee is geen enkele backup nog te openen.');
  await laad();
}

async function nu(meld) {
  meld('Bezig …');
  let uit = await vraag('/nu', 'POST', { begin: true });
  while (!uit.klaar) {
    meld(`${uit.delen} stukken bewaard …`);
    uit = await vraag('/nu', 'POST', {});
  }
  meld('De backup staat er.');
  await laad();
}

async function bekijk(meld) {
  const bestand = el('nachtbestand').files[0];
  if (!bestand) throw new Error('kies eerst het sleutelbestand');
  const dag = el('nachtdag').value;
  meld('Openen …');
  const prive = await openSleutel(new Uint8Array(await bestand.arrayBuffer()), el('nachtontgrendel').value);
  const backup = await openNacht((deel) => apiBytes(`${PAD}/stuk?dag=${dag}&deel=${deel}`), prive, (n, alle) => meld(`${n} van ${alle} stukken geopend …`));
  el('nachtontgrendel').value = '';
  await toonVergelijking(backup, meld);
  el('backupvergelijking').scrollIntoView({ block: 'center' });
  meld('Gelezen. Hieronder, bij Terugzetten, zie je wat er zou veranderen. Er is nog niets gewijzigd.');
}

export function koppelNachtbackup() {
  el('nachtbackup').addEventListener('toggle', laad);
  for (const [id, doe] of [['nachtsleutel', nieuweSleutel], ['nachtnu', nu], ['nachtbekijk', bekijk]]) {
    el(id).addEventListener('click', (e) => bezigMet(e.currentTarget, 'nachtmelding', doe));
  }
}
