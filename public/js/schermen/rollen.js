// Medewerkers met extra rechten (0.76.0 als Rollen; vernieuwd in 0.113.0, S131, gevraagd door Jurgen).
//
// Elke rol, wat ze mag, en wie ze heeft. Ze staan dichtgeklapt met de eerste namen erbij: met
// twaalf rollen onder elkaar zag je tot dan enkel een lange lijst. Bij elke naam staat waar de
// rol vandaan komt. Wat van de bond komt, zet de ophaling elke nacht terug: dat haal je hier
// dus niet weg. Wat de club zelf gaf, wel.

import { api } from '../api.js';
import { el, rolNaam, ROLUITLEG, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';
import { CLUBBREDE_ROLLEN, magGeven, toonPersoon } from './persoon.js';

// Eerst wie de club beheert, dan de ploegen, dan de officials.
export const INDELING = {
  'De club': ['ADMIN', 'ITADM', 'BACKUP', 'ZAALADM', 'FINADM'],
  'De ploegen': ['COORD', 'COACH', 'PLOEGV'],
  'Youth officials': ['YOADM', 'YO', 'YOPLUS', 'MENTOR'],
};
export const VOLGORDE = Object.values(INDELING).flat();
const VANZELF = {
  SPELER: 'Volgt uit de ploeg waarin iemand zit. Geeft zelf op of die er is.',
  OUVO: 'Volgt uit de koppeling met een kind. Ziet de ploegen van dat kind en geeft op in zijn naam.',
};

const naamVan = (p) => `${p.voornaam} ${p.achternaam}`.trim() || 'Zonder naam';
const HERKOMST = { club: 'zelf gegeven', vbl: 'via de bond' };
const vanClub = (r) => r.bron === 'club';
const merk = (r) => `<span class="herkomst" data-bron="${vanClub(r) ? 'club' : 'vbl'}">${HERKOMST[vanClub(r) ? 'club' : 'vbl']}</span>`;

/** Eén regel per persoon, met al zijn ploegen eronder: een coach kan er drie hebben, elk met een andere herkomst. */
function wieHtml(rijen, ik) {
  const mensen = new Map();
  for (const r of rijen) mensen.set(r.id, [...(mensen.get(r.id) ?? []), r]);
  return [...mensen.values()].map((van) => {
    const naam = naamVan(van[0]);
    const delen = van.map((r) => {
      // Je eigen rol als Club Admin houd je: anders sluit een club zichzelf buiten.
      const weg = vanClub(r) && !(r.rol === 'ADMIN' && r.id === ik)
        ? `<button type="button" class="mini" data-weg="${veilig(r.rol)}" data-wie="${veilig(r.id)}" data-naam="${veilig(naam)}" data-team="${veilig(r.team_guid ?? '')}" data-ploeg="${veilig(r.ploeg ?? '')}" title="Weghalen" aria-label="${veilig(`${rolNaam(r.rol)}${r.ploeg ? ` bij ${r.ploeg}` : ''} weghalen bij ${naam}`)}">×</button>` : '';
      return `<span class="rolbij">${r.ploeg ? `${veilig(r.ploeg)} ` : ''}${merk(r)}${weg}</span>`;
    });
    return `<li><button type="button" class="alslink" data-persoon="${veilig(van[0].id)}">${veilig(naam)}</button><span class="rolbijen">${delen.join('')}</span></li>`;
  });
}

const zonderAccent = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** @param {{zoek?: string, bron?: ''|'club'|'vbl', open?: Set<string>}} keuze */
export function rollenHtml({ rollen, tellingen, zonder_werking: zonder = [], ik = null }, { zoek = '', bron = '', open = new Set() } = {}) {
  const zoekt = zonderAccent(zoek.trim());
  const gefilterd = Boolean(zoekt || bron);
  const past = (r) => (!zoekt || zonderAccent(naamVan(r)).includes(zoekt)) && (!bron || (vanClub(r) ? 'club' : 'vbl') === bron);

  const rolHtml = (rol) => {
    const rijen = rollen.filter((r) => r.rol === rol && past(r));
    const wie = wieHtml(rijen, ik);
    if (gefilterd && !wie.length) return '';
    const namen = [...new Map(rijen.map((r) => [r.id, naamVan(r)])).values()];
    const kort = namen.length > 3 ? `${namen.slice(0, 3).join(', ')} en ${namen.length - 3} meer` : namen.join(', ');
    return `<details class="roldeel" data-rol="${veilig(rol)}"${gefilterd || open.has(rol) ? ' open' : ''}>
      <summary><b>${veilig(rolNaam(rol))}</b> <span class="rolaantal">${wie.length || 'niemand'}</span><span class="klein rolnamen">${veilig(kort)}</span></summary>
      <p class="klein">${veilig(ROLUITLEG[rol] ?? '')}</p>${
        zonder.includes(rol) ? '<p class="klein"><b>Doet nu niets:</b> de module waar deze rol bij hoort, staat uit.</p>' : ''}
      ${wie.length ? `<ul class="lijst-rijen rolwie">${wie.join('')}</ul>` : ''}
      ${ROLUITLEG[rol] ? `<button type="button" class="stil" data-geef="${veilig(rol)}">+ Iemand deze rol geven</button>` : ''}
    </details>`;
  };
  // Een rol die dit scherm nog niet kent, mag niet stil wegvallen.
  const andere = [...new Set(rollen.map((r) => r.rol).filter((r) => !VOLGORDE.includes(r)))];
  const groepen = Object.entries({ ...INDELING, ...(andere.length ? { Andere: andere } : {}) })
    .map(([titel, lijst]) => [titel, lijst.map(rolHtml).join('')])
    .filter(([, html]) => html)
    .map(([titel, html]) => `<h3>${titel}</h3>${html}`)
    .join('');
  if (gefilterd) return groepen || '<p class="klein">Niemand gevonden.</p>';
  return `${groepen}<h3>Volgt vanzelf</h3>${Object.entries(VANZELF).map(([rol, uitleg]) =>
    `<p class="rolvanzelf"><b>${veilig(rolNaam(rol))}</b> <span class="rolaantal">${tellingen[rol] || 'niemand'}</span><br><span class="klein">${veilig(uitleg)}</span></p>`).join('')}`;
}

const staat = { antwoord: null, open: new Set(), gekozen: null, beurt: 0 };

function teken() {
  if (!staat.antwoord) return;
  el('rollenoverzicht').innerHTML = rollenHtml(staat.antwoord, { zoek: el('rolzoek').value, bron: el('rolbron').value, open: staat.open });
}

export async function laadRollen() {
  const uit = await api('/api/admin/rollen').catch(() => ({ status: 0 }));
  if (uit.status === 200) {
    staat.antwoord = uit.body;
    return teken();
  }
  el('rollenoverzicht').innerHTML = `<p class="melding fout">Laden lukte niet: ${veilig(uit.body?.fout ?? 'geen verbinding')}.</p>`;
}

// --- een rol geven --------------------------------------------------------------

function kiesPersoon(p) {
  staat.gekozen = p;
  el('rolgeefgekozen').hidden = !p;
  el('rolgeefgekozen').innerHTML = p ? `<b>${veilig(p.naam)}</b> <button type="button" class="alslink" id="rolgeefanders">Iemand anders</button>` : '';
  el('rolgeefzoek').hidden = Boolean(p);
  el('rolgeeftreffers').innerHTML = '';
  if (!p) el('rolgeefzoek').value = '';
  el('rolgeefknop').disabled = !p;
}

async function zoekPersoon() {
  const mijn = ++staat.beurt;
  const term = el('rolgeefzoek').value.trim();
  if (term.length < 2) { el('rolgeeftreffers').innerHTML = ''; return; }
  const uit = await api(`/api/admin/personen?${new URLSearchParams({ zoek: term })}`);
  if (mijn !== staat.beurt || staat.gekozen) return;
  // Wie op te verwijderen staat, kan zich niet aanmelden: daar doet een rol niets.
  const lijst = (uit.body?.personen ?? []).filter((p) => p.actief).slice(0, 8);
  el('rolgeeftreffers').innerHTML = uit.status !== 200 ? `<li class="klein">Zoeken lukte niet: ${veilig(uit.body?.fout ?? 'geen verbinding')}.</li>`
    : lijst.map((p) => `<li><button type="button" class="alslink" data-kies="${veilig(p.id)}" data-naam="${veilig(naamVan(p))}">${veilig(naamVan(p))}</button></li>`).join('')
      || '<li class="klein">Niemand gevonden. Iemand toevoegen kan bij Personen.</li>';
}

function toonRol() {
  const rol = el('rolgeefrol').value;
  el('rolgeefploegvak').hidden = CLUBBREDE_ROLLEN.includes(rol);
  el('rolgeefuitleg').textContent = ROLUITLEG[rol] ?? '';
}

async function openGeven(rol = null) {
  if (el('rolgeefrol').options.length < 1) {
    el('rolgeefrol').innerHTML = Object.entries(INDELING).map(([titel, lijst]) =>
      `<optgroup label="${titel}">${lijst.map((r) => `<option value="${r}">${veilig(rolNaam(r))}</option>`).join('')}</optgroup>`).join('');
    el('rolgeefrol').value = 'COACH';
  }
  if (rol) el('rolgeefrol').value = rol;
  toonRol();
  if (el('rolgeefploeg').options.length < 1) {
    const uit = await api('/api/admin/teams');
    el('rolgeefploeg').innerHTML = (uit.body?.teams ?? []).map((t) => `<option value="${veilig(t.guid)}">${veilig(t.naam_kort ?? t.naam)}</option>`).join('');
  }
}

async function geef() {
  const rol = el('rolgeefrol').value;
  const wie = staat.gekozen;
  const team_guid = CLUBBREDE_ROLLEN.includes(rol) ? undefined : el('rolgeefploeg').value;
  if (!wie || team_guid === '' || !(await magGeven(wie.naam, rol))) return;
  el('rolgeefknop').disabled = true;
  const uit = await api('/api/admin/persoon/rol-koppelen', 'POST', { persoon_id: wie.id, rol, team_guid });
  el('rolgeefknop').disabled = false;
  if (uit.status !== 200) return toon('rollenmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
  staat.open.add(rol);
  kiesPersoon(null);
  await laadRollen();
  toon('rollenmelding', `${wie.naam} heeft nu de rol ${rolNaam(rol)}.`);
}

async function haalWeg({ weg: rol, wie, naam, team, ploeg }) {
  const wat = `${rolNaam(rol)}${ploeg ? ` bij ${ploeg}` : ''}`;
  if (!(await bevestig(`De rol ${wat} weghalen bij ${naam}?`, { ja: 'Weghalen', gevaar: true }))) return;
  const uit = await api('/api/admin/persoon/rol-ontkoppelen', 'POST', { persoon_id: wie, rol, team_guid: team || undefined });
  if (uit.status !== 200) return toon('rollenmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
  await laadRollen();
  toon('rollenmelding', `${wat}: weggehaald bij ${naam}.`);
}

export function koppelRollen() {
  el('rollenoverzicht').addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.persoon) return toonPersoon(knop.dataset.persoon);
    if (knop.dataset.weg) return haalWeg(knop.dataset);
    if (knop.dataset.geef) {
      await openGeven(knop.dataset.geef);
      el('rolgeven').open = true;
      el('rolgeven').scrollIntoView({ block: 'center' });
      (staat.gekozen ? el('rolgeefknop') : el('rolgeefzoek')).focus({ preventScroll: true });
    }
  });
  // Wat iemand openklapte, blijft open als de lijst opnieuw getekend wordt. `toggle` borrelt niet.
  el('rollenoverzicht').addEventListener('toggle', (e) => {
    const rol = e.target.dataset?.rol;
    if (!rol || el('rolzoek').value.trim() || el('rolbron').value) return;
    if (e.target.open) staat.open.add(rol);
    else staat.open.delete(rol);
  }, true);
  el('rolzoek').addEventListener('input', teken);
  el('rolbron').addEventListener('change', teken);

  el('rolgeven').addEventListener('toggle', () => { if (el('rolgeven').open) openGeven(); });
  let wacht;
  el('rolgeefzoek').addEventListener('input', () => { clearTimeout(wacht); wacht = setTimeout(zoekPersoon, 250); });
  el('rolgeeftreffers').addEventListener('click', (e) => {
    const { kies, naam } = e.target.closest('[data-kies]')?.dataset ?? {};
    if (!kies) return;
    kiesPersoon({ id: kies, naam });
    el('rolgeefrol').focus({ preventScroll: true });
  });
  el('rolgeefgekozen').addEventListener('click', (e) => {
    if (e.target.id !== 'rolgeefanders') return;
    kiesPersoon(null);
    el('rolgeefzoek').focus({ preventScroll: true });
  });
  el('rolgeefrol').addEventListener('change', toonRol);
  el('rolgeefform').addEventListener('submit', (e) => { e.preventDefault(); geef(); });
}
