// Mijn berichten, het meldingenbolletje en de banner (0.28.0, uit YOAssist).
//
// Een bericht wordt pas gelezen als je het zelf aantikt, niet bij het openen
// van de lijst: zo kan je eerst scannen zonder dat de stipjes verdwijnen.

import { openPaneel, sluitPaneel } from '../paneel.js';
import { zetIcoon } from '../teller.js';
import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';

// Hoe vaak de teller zichzelf ververst terwijl de app openstaat. Enkel als
// het tabblad zichtbaar is: een vergeten tabblad hoort de backend niet de hele
// dag te bevragen.
const TELLER_INTERVAL_MS = 3 * 60 * 1000;

let ongelezen = 0;
let naarAgenda = async () => {};

/** Wat er gebeurt met 'Toon in mijn agenda' (S48): app.js kent de tabbladen. */
export const koppelBerichten = (doe) => { naarAgenda = doe; };

function zetTeller(n) {
  ongelezen = Math.max(0, n);
  const badge = el('berichtenbadge');
  badge.textContent = ongelezen > 9 ? '9+' : String(ongelezen);
  badge.hidden = ongelezen === 0;
  badge.setAttribute('aria-label', `${ongelezen} ongelezen bericht${ongelezen === 1 ? '' : 'en'}`);
  zetIcoon(ongelezen);
}

export async function ververTeller() {
  const uit = await api('/api/berichten/ongelezen');
  if (uit.status === 200) zetTeller(uit.body.ongelezen);
}

export function startTeller() {
  ververTeller();
  setInterval(() => {
    if (document.visibilityState === 'visible') ververTeller();
  }, TELLER_INTERVAL_MS);
  // Terug naar de app na een tijd elders: meteen bijwerken, niet wachten.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ververTeller();
  });
}

/**
 * Tekst zoals verstuurd, met de links erin klikbaar. Eerst ontsmet, dan pas
 * de links: zo kan een bericht nooit eigen HTML in het scherm brengen, en
 * enkel http(s) wordt een link.
 */
export function metLinks(tekst) {
  return veilig(tekst).replace(
    /https?:\/\/[^\s<]+/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

function datumTekst(sqlTijd) {
  // 'jjjj-mm-dd uu:mm:ss' in UTC uit de databank.
  const d = new Date(`${String(sqlTijd).replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return sqlTijd ?? '';
  return d.toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Wat een coach of de club schreef, wordt niet vertaald. */
const eigen = (b) => (['ploeg', 'nieuws'].includes(b.soort) ? ' translate="no"' : '');

export async function toonBerichten() {
  openPaneel('berichtenscherm');
  const lijst = el('berichtenlijst');
  lijst.innerHTML = '<p class="klein">Laden…</p>';

  const uit = await api('/api/berichten');
  if (uit.status !== 200) {
    lijst.innerHTML = '';
    toon('berichtenmelding', `Laden lukte niet: ${uit.body?.fout}`, true);
    return;
  }
  el('berichtenmelding').hidden = true;
  zetTeller(uit.body.ongelezen);

  const berichten = uit.body.berichten ?? [];
  if (!berichten.length) {
    lijst.innerHTML = '<p class="melding">Er zijn nog geen berichten. Wat de app je stuurt, komt hier.</p>';
    return;
  }
  lijst.innerHTML = berichten
    .map(
      (b) => `
      <article class="bericht${b.gelezen ? '' : ' ongelezen'}" data-id="${b.id}">
        <div class="bericht-kop">
          ${b.gelezen ? '' : '<span class="bericht-stip" role="img" aria-label="ongelezen"></span>'}
          <strong${eigen(b)}>${veilig(b.onderwerp)}</strong>
          <span class="klein bericht-tijd">${veilig(datumTekst(b.verzonden))}</span>
          ${
            // Een bericht van een kind (0.32.0): verwijderen kan enkel het kind zelf.
            b.voor ? '' : `<button type="button" class="alslink bericht-weg" data-weg="${b.id}" aria-label="Verwijderen">×</button>`
          }
        </div>
        ${b.voor ? `<p class="klein bericht-voor">Voor ${veilig(b.voor)}</p>` : ''}
        <p class="bericht-kort"${eigen(b)}>${veilig(b.kort)}</p>
        ${b.activiteit ? `<p class="bericht-naar"><button type="button" class="stil" data-agenda="${veilig(b.activiteit)}">Toon in mijn agenda</button></p>` : ''}
        ${b.inhoud ? `<div class="bericht-volledig"${eigen(b)} hidden>${metLinks(b.inhoud)}</div><p class="klein bericht-meer">lees meer</p>` : ''}
      </article>`
    )
    .join('');

  for (const kaart of lijst.querySelectorAll('article.bericht')) {
    kaart.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      openBericht(kaart);
    });
  }
  for (const knop of lijst.querySelectorAll('button[data-agenda]')) {
    knop.addEventListener('click', async () => {
      const kaart = knop.closest('article');
      const gelezen = kaart.classList.contains('ongelezen') ? markeer(kaart) : null;
      sluitPaneel();
      await Promise.all([naarAgenda(knop.dataset.agenda), gelezen]);
    });
  }
  for (const knop of lijst.querySelectorAll('button[data-weg]')) {
    knop.addEventListener('click', () => verwijderBericht(knop.closest('article')));
  }
}

async function openBericht(kaart) {
  const volledig = kaart.querySelector('.bericht-volledig');
  if (volledig) {
    volledig.hidden = !volledig.hidden;
    // De korte regel is meestal de eerste zin van de volledige tekst; samen
    // getoond staat die er twee keer.
    kaart.querySelector('.bericht-kort').hidden = !volledig.hidden;
    kaart.querySelector('.bericht-meer').textContent = volledig.hidden ? 'lees meer' : 'minder';
  }
  if (kaart.classList.contains('ongelezen')) await markeer(kaart);
}

function markeer(kaart) {
  kaart.classList.remove('ongelezen');
  kaart.querySelector('.bericht-stip')?.remove();
  zetTeller(ongelezen - 1);
  return api('/api/berichten/gelezen', 'POST', { id: Number(kaart.dataset.id) });
}

async function verwijderBericht(kaart) {
  const uit = await api('/api/berichten/verwijderen', 'POST', { id: Number(kaart.dataset.id) });
  if (uit.status !== 200) return toon('berichtenmelding', 'Verwijderen lukte niet.', true);
  if (kaart.classList.contains('ongelezen')) zetTeller(ongelezen - 1);
  kaart.remove();
}

export async function allesGelezen() {
  const uit = await api('/api/berichten/gelezen', 'POST', { alles: true });
  if (uit.status !== 200) return toon('berichtenmelding', 'Dat lukte niet.', true);
  zetTeller(0);
  for (const kaart of el('berichtenlijst').querySelectorAll('article.ongelezen')) {
    kaart.classList.remove('ongelezen');
    kaart.querySelector('.bericht-stip')?.remove();
  }
}

// --- de banner ---------------------------------------------------------------

/** Eén of meer berichten van de club (C52, 0.93.0), het nieuwste bovenaan. */
export function mededelingenHtml(lijst) {
  return lijst.map((m) => {
    // De backend aanvaardt enkel http(s); hier nog eens, omdat dit in een href terechtkomt.
    const link = m.link && /^https?:\/\//.test(m.link)
      ? ` <a href="${veilig(m.link)}" target="_blank" rel="noopener noreferrer"${m.link_tekst ? ' translate="no"' : ''}>${veilig(m.link_tekst || 'Meer lezen')}</a>` : '';
    return `<div class="mededeling" data-id="${Number(m.id)}"><span translate="no">${veilig(m.tekst)}</span>${link}
      <button type="button" class="sluit-klein" data-mededelingweg aria-label="Wegklikken">×</button></div>`;
  }).join('');
}

export async function toonMededelingen() {
  const uit = await api('/api/mededeling');
  el('mededelingen').innerHTML = uit.status === 200 ? mededelingenHtml(uit.body.mededelingen ?? []) : '';
}

export function koppelMededelingen() {
  el('mededelingen').addEventListener('click', (e) => {
    const vak = e.target.closest('[data-mededelingweg]')?.closest('.mededeling');
    if (!vak) return;
    vak.remove();
    api('/api/mededeling/wegklikken', 'POST', { id: Number(vak.dataset.id) });
  });
}
