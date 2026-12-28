// Modules (S31, 0.84.0), bij Configuratie: wat gebruikt deze club?
//
// Voor wie de techniek doet. Uitzetten vraagt een bevestiging: het raakt iedereen
// in de club. De tabbladen volgen pas als de app opnieuw laadt, ook die van jezelf.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

let modules = [];

export function modulesHtml(lijst) {
  return `<ul class="lijst-rijen">${lijst
    .map((m) => {
      const wacht = m.wacht_op.length > 0 || m.geblokkeerd;
      return `<li><label class="vinkje"><input type="checkbox" data-module="${veilig(m.code)}"${m.aan ? ' checked' : ''}${wacht ? ' disabled' : ''}> <strong>${veilig(m.naam)}</strong></label>
        <span class="klein">${veilig(m.uitleg)}${m.geblokkeerd ? ' Niet beschikbaar voor deze club. Vraag het aan de platformbeheerder.' : wacht ? ` Staat uit omdat ${veilig(m.wacht_op.join(' en '))} uit staat.` : ''}</span></li>`;
    })
    .join('')}</ul>`;
}

/** Wat er gebeurt als je deze module uitzet, voor de bevestiging. */
export function uitVraag(m) {
  const mee = m.neemt_mee.length ? ` ${m.neemt_mee.join(' en ')} ${m.neemt_mee.length === 1 ? 'gaat' : 'gaan'} mee uit, want dat werkt niet zonder.` : '';
  return `${m.naam} uitzetten?${mee} De schermen verdwijnen voor iedereen in de club. De gegevens blijven bewaard.`;
}

function teken(melding) {
  el('moduleslijst').innerHTML = modulesHtml(modules);
  if (melding) toon('modulesmelding', melding);
}

export async function laadModules() {
  const uit = await api('/api/admin/modules').catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    el('moduleslijst').innerHTML = `<p class="melding fout">Laden lukte niet: ${veilig(uit.body?.fout ?? (uit.status || 'geen verbinding'))}.</p>`;
    return;
  }
  modules = uit.body.modules;
  teken();
}

export function koppelModules() {
  el('moduleslijst').addEventListener('change', async (e) => {
    const vak = e.target.closest('[data-module]');
    const m = modules.find((x) => x.code === vak?.dataset.module);
    if (!m) return;
    const aan = vak.checked;
    if (!aan && !(await bevestig(uitVraag(m), { ja: 'Uitzetten' }))) return teken();
    vak.disabled = true;
    const uit = await api('/api/admin/modules', 'POST', { code: m.code, aan }).catch(() => ({ status: 0 }));
    if (uit.status !== 200) {
      teken();
      return toon('modulesmelding', `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`, true);
    }
    modules = uit.body.modules;
    teken(`${m.naam} staat ${aan ? 'aan' : 'uit'}. De tabbladen veranderen zodra iemand de app opnieuw opent, ook bij jou.`);
  });
}
