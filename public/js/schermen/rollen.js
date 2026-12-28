// Het scherm Rollen (0.76.0): elke rol, wat ze mag, en wie ze heeft.

import { api } from '../api.js';
import { el, rolNaam, ROLUITLEG, veilig } from '../hulp.js';
import { toonPersoon } from './persoon.js';

// Eerst wie de club beheert, dan de ploegen, dan de officials.
export const VOLGORDE = ['ADMIN', 'ITADM', 'BACKUP', 'ZAALADM', 'FINADM', 'COORD', 'COACH', 'PLOEGV', 'YOADM', 'YO', 'YOPLUS'];
const VANZELF = {
  SPELER: 'Volgt uit de ploeg waarin iemand zit. Geeft zelf op of die er is.',
  OUVO: 'Volgt uit de koppeling met een kind. Ziet de ploegen van dat kind en geeft op in zijn naam.',
};

/** Eén regel per persoon, met al zijn ploegen samen: een coach kan er drie hebben. */
function wieHtml(rijen) {
  const mensen = new Map();
  for (const r of rijen) {
    if (!mensen.has(r.id)) mensen.set(r.id, { ...r, ploegen: [] });
    if (r.ploeg) mensen.get(r.id).ploegen.push(r.ploeg);
  }
  return [...mensen.values()].map((p) =>
    `<li><button type="button" class="persoonkaart" data-persoon="${veilig(p.id)}"><strong>${veilig(`${p.voornaam} ${p.achternaam}`.trim() || 'Zonder naam')}</strong>${
      p.ploegen.length ? `<span class="klein">${veilig(p.ploegen.join(', '))}</span>` : ''}</button></li>`);
}

export function rollenHtml({ rollen, tellingen, zonder_werking: zonder = [] }) {
  // Een rol die dit scherm nog niet kent, mag niet stil wegvallen.
  const alle = [...VOLGORDE, ...new Set(rollen.map((r) => r.rol).filter((r) => !VOLGORDE.includes(r)))];
  const deel = (rol, aantal, uitleg, inhoud) =>
    `<section class="roldeel"><h3>${veilig(rolNaam(rol))} <span class="klein">${aantal || 'niemand'}</span></h3><p class="klein">${veilig(uitleg)}</p>${
      zonder.includes(rol) ? '<p class="klein"><b>Doet nu niets:</b> de module waar deze rol bij hoort, staat uit.</p>' : ''}${inhoud}</section>`;
  return alle.map((rol) => {
    const wie = wieHtml(rollen.filter((r) => r.rol === rol));
    return deel(rol, wie.length, ROLUITLEG[rol] ?? '', wie.length ? `<ul class="personenlijst">${wie.join('')}</ul>` : '');
  }).join('') + Object.entries(VANZELF).map(([rol, uitleg]) => deel(rol, tellingen[rol], uitleg, '')).join('');
}

export async function laadRollen() {
  const uit = await api('/api/admin/rollen').catch(() => ({ status: 0 }));
  el('rollenoverzicht').innerHTML = uit.status === 200 ? rollenHtml(uit.body)
    : `<p class="melding fout">Laden lukte niet: ${veilig(uit.body?.fout ?? (uit.status || 'geen verbinding'))}.</p>`;
}

export function koppelRollen() {
  el('rollenoverzicht').addEventListener('click', (e) => {
    const id = e.target.closest('[data-persoon]')?.dataset.persoon;
    if (id) toonPersoon(id);
  });
}
