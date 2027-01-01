// Beheer → Configuratie → Testgegevens wissen (S85, 0.99.0): eerst zien hoeveel, dan pas wissen.

import { api } from '../api.js';
import { el, toon } from '../hulp.js';

// Aangevinkt is wat bijna altijd van het proberen komt. De andere twee kiest iemand zelf.
export const GROEPEN = {
  antwoorden: ['Antwoorden, selecties, taken en vervoer', 'Ook langere afwezigheden, de aanwezigheid die een coach aantikte en zijn nota\'s. Wie een taak deed, komt ook met een backup niet terug.', true],
  berichten: ['Berichten', 'Wat bij Mijn berichten staat, ook wat een coach aan zijn ploeg stuurde. Dat iemand de welkomstmail kreeg, blijft bewaard.', true],
  activiteiten: ['Activiteiten', 'Feesten, stages en vergaderingen, met de antwoorden. Ook wat nog moet komen.', true],
  officials: ['Beschikbaarheid en aanduidingen van officials', 'Afgesloten maanden bij Vergoedingen club blijven staan.', false],
  seizoen: ['Volgend seizoen', 'De ploegindeling, en wie blijft of stopt.', false],
  lidgeld: ['Betaald lidgeld', 'Iedereen staat daarna weer op open. De bedragen per ploeg blijven staan.', false],
};

let stand = null;

export const totaalVan = (aantallen, groepen) => groepen.reduce((som, g) => som + (aantallen[g] ?? 0), 0);

export function testgegevensHtml({ aantallen, backup, echt }) {
  return `${echt ? '<p class="melding fout">De leden krijgen al echte berichten. Er kunnen dus ook echte antwoorden tussen zitten.</p>' : ''}
    <fieldset class="testkeuze"><legend class="alleen-lezer">Wat wil je wissen?</legend>${Object.entries(GROEPEN).map(([g, [naam, uitleg, aan]]) => `
      <label class="vinkje"><input type="checkbox" value="${g}"${aan && aantallen[g] ? ' checked' : ''}${aantallen[g] ? '' : ' disabled'}> <span>${naam}: <strong>${aantallen[g]}</strong><br><span class="klein">${uitleg}</span></span></label>`).join('')}
    </fieldset>
    ${backup
      ? `<label class="veld"><span>Tik WISSEN om te bevestigen</span><input type="text" id="testwoord" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        <button type="button" class="gevaar" id="testwis" disabled>Wissen</button>`
      : '<p class="melding">Neem eerst een volledige backup, hierboven bij Backup (met de rol BACKUP). Daarmee kan je terug als je je vergist, behalve voor wie een taak deed. Kom daarna hier terug.</p>'}`;
}

const gekozen = () => [...el('testlijf').querySelectorAll('input[type="checkbox"]:checked')].map((x) => x.value);

function werkBij() {
  const knop = el('testlijf').querySelector('#testwis');
  if (!knop) return;
  const n = totaalVan(stand.aantallen, gekozen());
  knop.textContent = n ? `${n} gegevens wissen` : 'Wissen';
  knop.disabled = !n || el('testwoord').value.trim() !== 'WISSEN';
}

export async function laadTestgegevens() {
  const uit = await api('/api/admin/testgegevens');
  if (uit.status !== 200) return toon('testmelding', `Laden lukte niet: ${uit.body?.fout}`, true);
  stand = uit.body;
  el('testlijf').innerHTML = testgegevensHtml(stand);
  werkBij();
}

export function koppelTestgegevens() {
  // Pas tellen als iemand het deel opent, en telkens opnieuw: na een backup klopt de stand weer.
  el('testblok').addEventListener('toggle', () => { if (el('testblok').open) { el('testmelding').hidden = true; laadTestgegevens(); } });
  el('testlijf').addEventListener('input', werkBij);
  el('testlijf').addEventListener('click', async (e) => {
    if (e.target.id !== 'testwis') return;
    const groepen = gekozen();
    e.target.disabled = true;
    const uit = await api('/api/admin/testgegevens', 'POST', { groepen, woord: el('testwoord').value.trim(), totaal: totaalVan(stand.aantallen, groepen) });
    await laadTestgegevens();
    if (uit.status !== 200) return toon('testmelding', `Er is niets gewist: ${uit.body?.fout}.`, true);
    toon('testmelding', `${uit.body.gewist} gegevens gewist.`);
  });
}
