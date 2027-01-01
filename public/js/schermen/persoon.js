// De fiche van één persoon: een paneel (vernieuwd in 0.74.0).
//
// Bovenaan staat wie iemand is en wat er ontbreekt; de velden komen pas na
// 'Gegevens wijzigen'. Ploegen, rollen en familie staan in het antwoord van de
// server naast de persoon, niet erin. Bewust zonder `?? []`: dat verborg tot
// 0.73.1 dat het scherm op de verkeerde plaats zocht.

import { clubsVoorstellen } from '../clubs.js';
import { api } from '../api.js';
import { el, toon, veilig, rolNaam, ROLUITLEG } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { belLink } from '../contact.js';
import { koppelContactvelden } from '../contactvelden.js';
import { openPaneel, paneelOpen } from '../paneel.js';
import { koppelWelkom } from './welkom.js';
import { koppelSamenvoegen } from './samenvoegen.js';
import { bevestig, zeg } from '../vraag.js';

// [veld, naam, breedte, invoer]
const VELDEN = [
  ['voornaam', 'Voornaam', '', 'text'],
  ['achternaam', 'Achternaam', '', 'text'],
  ['email', 'E-mailadres', 'breed', 'email'],
  ['tel_gsm', 'Gsm', '', 'tel'],
  ['tel_vast', 'Vaste telefoon', '', 'tel'],
  ['geboortedatum', 'Geboortedatum', 'breed', 'date'],
  ['straat', 'Straat', 'breed', 'text'],
  ['nummer', 'Nummer', '', 'text'],
  ['bus', 'Bus', '', 'text'],
  ['postcode', 'Postcode', 'derde', 'text'],
  ['gemeente', 'Gemeente', 'rest', 'text'],
];
const TALEN = { nl: 'Nederlands', fr: 'Frans', en: 'Engels' };
const CLUBBREDE_ROLLEN = ['ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'BACKUP'];

let huidige = null;
let welkom = null;
let gewijzigd = false;

/** Is er iets veranderd sinds de fiche openging? Dan hoort de lijst erachter opnieuw. */
export const ficheGewijzigd = () => gewijzigd;

const naamVan = (p) => `${p.voornaam} ${p.achternaam}`.trim() || p.email || 'Zonder naam';
const dagTekst = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });

/** Wat er ontbreekt, als zinnen. */
export function signalen({ persoon: p, account, ouders, minderjarig }) {
  if (!p.actief) return ['Staat op te verwijderen. Aanmelden kan niet meer.'];
  return [
    !p.email && (ouders.length ? 'Geen eigen e-mailadres. Berichten gaan naar de ouders.' : 'Geen e-mailadres: deze persoon kan niet aanmelden en krijgt geen berichten.'),
    p.email && !account && 'Heeft zich nog nooit aangemeld.',
    minderjarig && !ouders.length && 'Minderjarig, maar er is nog geen ouder gekoppeld.',
  ].filter(Boolean);
}

export function overzichtHtml(body) {
  const { persoon: p, account } = body;
  const adres = [[p.straat, p.nummer, p.bus && `bus ${p.bus}`].filter(Boolean).join(' '), [p.postcode, p.gemeente].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const bel = (nr) => `<a href="${belLink(nr)}">${veilig(nr)}</a>`;
  const rijen = [
    ['E-mail', p.email && `<a href="mailto:${veilig(encodeURIComponent(p.email).replace('%40', '@'))}">${veilig(p.email)}</a>`],
    ['Gsm', p.tel_gsm && bel(p.tel_gsm)],
    ['Telefoon', p.tel_vast && bel(p.tel_vast)],
    ['Geboren', p.geboortedatum && veilig(dagTekst(p.geboortedatum))],
    ['Adres', adres && veilig(adres)],
    ['Lidnummer', p.lid_nr && `${veilig(p.lid_nr)}${p.lid_club ? ` bij ${veilig(p.lid_club)}` : ''}${p.lid_club_bewezen_op ? ' <span class="klein">(bevestigd door aan te melden bij de bond)</span>' : p.lid_club_zelf_op ? ' <span class="klein">(zelf ingevuld, nog niet nagekeken)</span>' : ''}`],
    ['Bij de bond', p.naam_vbl && p.naam_vbl !== naamVan(p) && veilig(p.naam_vbl)],
    ['Taal', p.taal && p.taal !== 'nl' && TALEN[p.taal]],
    ['Aangemeld', account && `laatst op ${veilig(momentTekst(account.laatste_aanmelding))}`],
  ].filter(([, waarde]) => waarde);
  return signalen(body).map((s) => `<p class="persoonsignaal">${veilig(s)}</p>`).join('') +
    (rijen.length ? `<dl class="persoonfeiten">${rijen.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : '');
}

const leeg = (tekst) => `<li class="klein">${tekst}</li>`;

export function ploegenHtml({ ploegen, persoon }) {
  if (!ploegen.length) return leeg('Speelt dit seizoen in geen enkele ploeg.');
  return ploegen.map((pl) => {
    const herkomst = pl.bron === 'club' ? 'zelf toegevoegd' : pl.bij_bond ? 'via de bond' : persoon?.lid_club ? `lid bij ${veilig(persoon.lid_club)}` : 'niet meer bij de bond';
    return `<li><span>${veilig(pl.naam)}<br><span class="klein">${herkomst}</span></span>${
      pl.bron === 'club' ? `<button type="button" class="stil" data-team-ontkoppelen="${veilig(pl.guid)}">Weghalen</button>` : ''}</li>`;
  }).join('');
}

export function rollenHtml({ rollen }) {
  if (!rollen.length) return leeg('Geen rol. Een speler of ouder heeft die ook niet nodig.');
  return rollen.map((r) =>
    `<li><span>${veilig(rolNaam(r.rol))}${r.team_naam ? ` bij ${veilig(r.team_naam)}` : ''}<br><span class="klein">${r.bron === 'club' ? 'zelf gegeven' : 'via de bond'}</span></span>${
      r.bron === 'club' ? `<button type="button" class="stil" data-rol-ontkoppelen="${veilig(r.rol)}" data-rol-team="${veilig(r.team_guid ?? '')}">Weghalen</button>` : ''}</li>`
  ).join('');
}

export function familieHtml({ persoon, ouders, kinderen }) {
  const rijen = [
    ...ouders.map((o) => ({ ...o, is: 'ouder', ouder_id: o.id, kind_id: persoon.id })),
    ...kinderen.map((k) => ({ ...k, is: `kind · berichten ${k.ouders_meelezen ? 'gaan ook naar de ouders' : 'gaan enkel naar het kind'}`, ouder_id: persoon.id, kind_id: k.id })),
  ];
  if (!rijen.length) return leeg('Niemand gekoppeld.');
  return rijen.map((r) =>
    `<li><span><button type="button" class="alslink" data-persoon-open="${veilig(r.id)}">${veilig(naamVan(r))}</button><br><span class="klein">${r.is}</span></span>
      <button type="button" class="stil" data-ouder="${veilig(r.ouder_id)}" data-kind="${veilig(r.kind_id)}">Loskoppelen</button></li>`
  ).join('');
}

export async function toonPersoon(id) {
  const uit = await api(`/api/admin/persoon?id=${encodeURIComponent(id)}`);
  if (uit.status !== 200) return zeg(`De fiche openen lukte niet: ${uit.body?.fout}.`);
  const { body } = uit;
  const zelfde = huidige?.id === body.persoon.id && paneelOpen() === 'persoon';
  if (paneelOpen() !== 'persoon') gewijzigd = false;
  huidige = body.persoon;
  welkom?.sluitFiche();

  el('persoonkop').textContent = naamVan(huidige);
  el('persoonoverzicht').innerHTML = overzichtHtml(body);
  el('persoonvelden').innerHTML = VELDEN.map(
    ([veld, naam, breedte, soort]) => `<label class="veld ${breedte}"><span>${naam}</span>
      <input type="${soort}" data-veld="${veld}"${soort === 'tel' ? ' placeholder="+32 470 12 34 56"' : ''} maxlength="100" autocomplete="off" value="${veilig(huidige[veld] ?? '')}"></label>`
  ).join('') + `<label class="veld breed"><span>Taal van de app en de berichten</span><select data-veld="taal">${
    Object.entries(TALEN).map(([t, naam]) => `<option value="${t}"${huidige.taal === t ? ' selected' : ''}>${naam}</option>`).join('')}</select></label>`;
  zetForm(false);

  el('persoonploegenlijf').innerHTML = ploegenHtml(body);
  el('persoonrollenlijf').innerHTML = rollenHtml(body);
  el('persoonfamilielijf').innerHTML = familieHtml(body);
  el('persoonmeelezen').textContent = body.ouders_meelezen === null ? ''
    : body.ouders_meelezen ? 'Berichten aan deze persoon gaan ook naar de ouders.' : 'Berichten aan deze persoon gaan enkel naar de persoon zelf.';
  el('persoonfamilietreffers').innerHTML = '';
  el('persoonfamiliezoek').value = '';
  // Een ouder heeft zelf geen ouder in de app: ketens kunnen niet.
  el('persoonnieuweouder').hidden = body.kinderen.length > 0;
  el('persoonverwijderen').textContent = huidige.actief ? 'Op te verwijderen zetten' : 'Toch niet verwijderen';
  el('persoonmelding').hidden = true;
  el('andereclubnaam').value = huidige.lid_club ?? '';
  el('andereclubnr').value = huidige.lid_nr ?? '';
  el('samenvoegvak').innerHTML = '';
  el('samenvoegzoek').value = '';

  // Na een wijziging blijft de fiche staan waar ze stond.
  if (zelfde) return;
  for (const d of el('persoon').querySelectorAll('details')) d.open = false;
  openPaneel('persoon');
  await vulTeamkeuze();
}

function zetForm(open) {
  el('persoonform').hidden = !open;
  el('persoonwijzigen').hidden = open;
  el('persoonoverzicht').hidden = open;
}

async function vulTeamkeuze() {
  const uit = await api('/api/admin/teams');
  if (uit.status !== 200) return;
  const opties = (uit.body.teams ?? [])
    .map((t) => `<option value="${veilig(t.guid)}">${veilig(t.naam_kort ?? t.naam)}</option>`)
    .join('');
  el('persoonteamkeuze').innerHTML = opties;
  el('persoonrolteam').innerHTML = opties;
}

/** Eén wijziging: uitvoeren, de fiche verversen, en dan pas de melding (die verbergt de fiche). */
async function doe(uitvoeren, gelukt) {
  const id = huidige.id;
  const uit = await uitvoeren(id).catch(() => ({ status: 0 }));
  if (uit.status !== 200) return toon('persoonmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
  gewijzigd = true;
  await toonPersoon(id);
  toon('persoonmelding', typeof gelukt === 'function' ? gelukt(uit.body) : gelukt);
}

function bewaar(e) {
  e.preventDefault();
  const velden = {};
  for (const vak of el('persoonvelden').querySelectorAll('[data-veld]')) velden[vak.dataset.veld] = vak.value;
  const naam = Object.fromEntries(VELDEN.map(([veld, tekst]) => [veld, tekst.toLowerCase()]));
  return doe((id) => api('/api/admin/persoon', 'POST', { id, ...velden }),
    (b) => (b.gewijzigd.length ? `Bewaard: ${b.gewijzigd.map((v) => naam[v] ?? v).join(', ')}.` : 'Er was niets gewijzigd.'));
}

async function zoekFamilie(e) {
  e.preventDefault();
  const uit = await api(`/api/admin/personen?zoek=${encodeURIComponent(el('persoonfamiliezoek').value.trim())}`);
  if (uit.status !== 200) return toon('persoonmelding', `Zoeken lukte niet: ${uit.body?.fout}.`, true);
  const treffers = uit.body.personen.filter((p) => p.id !== huidige.id && p.actief);
  el('persoonfamilietreffers').innerHTML = treffers.length
    ? treffers.map((p) => `<li><span>${veilig(naamVan(p))}${p.ploegen.length ? `<br><span class="klein">${veilig(p.ploegen.join(', '))}</span>` : ''}</span>
        <span><button type="button" class="stil" data-als="ouder" data-id="${veilig(p.id)}">Is ouder</button>
        <button type="button" class="stil" data-als="kind" data-id="${veilig(p.id)}">Is kind</button></span></li>`).join('')
    : leeg('Niemand gevonden.');
}

/** @param {(kind: {id, naam}) => void} nieuweOuder  opent het formulier voor een nieuwe ouder */
export function koppelPersoonscherm(nieuweOuder) {
  welkom = koppelWelkom(() => huidige?.id ?? null);
  el('persoonwijzigen').addEventListener('click', () => {
    zetForm(true);
    el('persoonmelding').hidden = true;
  });
  el('persoonannuleren').addEventListener('click', () => toonPersoon(huidige.id));
  el('persoonform').addEventListener('submit', bewaar);
  koppelContactvelden(el('persoonvelden'), (vak) => vak.dataset.veld);

  el('persoonploegenlijf').addEventListener('click', async (e) => {
    const team_guid = e.target.closest('[data-team-ontkoppelen]')?.dataset.teamOntkoppelen;
    if (!team_guid || !(await bevestig('Deze persoon uit de ploeg halen?', { ja: 'Weghalen' }))) return;
    doe((persoon_id) => api('/api/admin/persoon/team-ontkoppelen', 'POST', { persoon_id, team_guid }), 'Uit de ploeg gehaald.');
  });
  el('persoonteamkoppelen').addEventListener('click', () => {
    const team_guid = el('persoonteamkeuze').value;
    if (team_guid) doe((persoon_id) => api('/api/admin/persoon/team-koppelen', 'POST', { persoon_id, team_guid }), 'Toegevoegd aan de ploeg.');
  });

  el('persoonrollenlijf').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-rol-ontkoppelen]');
    if (!knop) return;
    const { rolOntkoppelen: rol, rolTeam } = knop.dataset;
    if (!(await bevestig(`De rol ${rolNaam(rol)} weghalen?`, { ja: 'Weghalen' }))) return;
    doe((persoon_id) => api('/api/admin/persoon/rol-ontkoppelen', 'POST', { persoon_id, rol, team_guid: rolTeam || undefined }), `${rolNaam(rol)}: weggehaald.`);
  });
  // Een clubbrede rol vraagt geen ploeg: het keuzeveld verbergen voorkomt dat
  // iemand denkt dat het wel nodig is.
  const toonRolteamveld = () => {
    const rol = el('persoonrolkeuze').value;
    el('persoonrolteam').hidden = CLUBBREDE_ROLLEN.includes(rol);
    el('persoonroluitleg').textContent = ROLUITLEG[rol];
  };
  el('persoonrolkeuze').addEventListener('change', toonRolteamveld);
  toonRolteamveld();
  el('persoonrolkoppelen').addEventListener('click', async () => {
    const rol = el('persoonrolkeuze').value;
    const team_guid = CLUBBREDE_ROLLEN.includes(rol) ? undefined : el('persoonrolteam').value;
    if (team_guid === '') return;
    if (rol === 'ADMIN' && !(await bevestig(`${naamVan(huidige)} Club Admin maken? Die persoon mag dan personen beheren en rollen geven.`, { ja: 'Rol geven' }))) return;
    if (rol === 'ITADM' && !(await bevestig(`${naamVan(huidige)} IT Admin maken? Mails, geplande taken, de backup zonder persoonsgegevens en de technische instellingen zijn dan niet meer voor de Club Admins, tenzij ze deze rol ook hebben.`, { ja: 'Rol geven' }))) return;
    doe((persoon_id) => api('/api/admin/persoon/rol-koppelen', 'POST', { persoon_id, rol, team_guid }), `${rolNaam(rol)}: gegeven.`);
  });

  el('persoonfamilieform').addEventListener('submit', zoekFamilie);
  el('persoonfamilielijf').addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (knop?.dataset.persoonOpen) return toonPersoon(knop.dataset.persoonOpen);
    if (!knop?.dataset.ouder || !(await bevestig('Deze ouder en dit kind loskoppelen?', { ja: 'Loskoppelen' }))) return;
    doe(() => api('/api/admin/persoon/ouder-ontkoppelen', 'POST', { ouder_id: knop.dataset.ouder, kind_id: knop.dataset.kind }), 'Losgekoppeld.');
  });
  el('persoonfamilietreffers').addEventListener('click', (e) => {
    const { als, id: ander } = e.target.closest('[data-als]')?.dataset ?? {};
    if (als) doe((id) => api('/api/admin/persoon/ouder-koppelen', 'POST', als === 'ouder' ? { ouder_id: ander, kind_id: id } : { ouder_id: id, kind_id: ander }), 'Gekoppeld.');
  });
  el('persoonnieuweouder').addEventListener('click', () => nieuweOuder({ id: huidige.id, naam: naamVan(huidige) }));

  el('andereclubnaam').closest('details').addEventListener('toggle', clubsVoorstellen);
  el('andereclubform').addEventListener('submit', (e) => {
    e.preventDefault();
    const club = el('andereclubnaam').value.trim();
    doe((id) => api('/api/admin/persoon/andere-club', 'POST', { id, lid_club: club, lid_nr: el('andereclubnr').value.trim() }), club ? `Bewaard: lid bij ${club}.` : 'Bewaard: weer lid bij onze club.');
  });
  koppelSamenvoegen(() => huidige, async (id, tekst) => {
    gewijzigd = true;
    await toonPersoon(id);
    toon('persoonmelding', tekst);
  });

  el('persoonverwijderen').addEventListener('click', async () => {
    const actief = !huidige.actief;
    if (!actief && !(await bevestig(`${naamVan(huidige)} op te verwijderen zetten? Aanmelden kan dan niet meer.`, { ja: 'Op te verwijderen', gevaar: true }))) return;
    doe((id) => api('/api/admin/persoon/actief', 'POST', { id, actief }), actief ? 'Deze persoon blijft in de club.' : 'Staat nu op te verwijderen.');
  });
}
