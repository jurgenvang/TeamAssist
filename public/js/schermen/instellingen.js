// Instellingen, waaronder de schakelaar voor de testrol en de huisstijl.

import { api } from '../api.js';
import { laadPrivacy } from './privacy.js';
import { el, stappen, toon, veilig } from '../hulp.js';
import { pasHuisstijlToe } from '../huisstijl.js';

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

/** Een dag van het jaar ('mm-dd'): twee keuzelijsten die samen één waarde zijn. */
function dagMaandHtml(sleutel, naam, waarde) {
  const [m, d] = waarde.split('-');
  const twee = (n) => String(n).padStart(2, '0');
  const keuze = (w, tekst, nu) => `<option value="${w}"${w === nu ? ' selected' : ''}>${tekst}</option>`;
  return `<div class="veld" data-dagmaand="${sleutel}"><span>${naam}</span>` +
    `<select aria-label="${naam}: dag">${Array.from({ length: 31 }, (_, i) => keuze(twee(i + 1), i + 1, d)).join('')}</select> ` +
    `<select aria-label="${naam}: maand">${MAANDEN.map((t, i) => keuze(twee(i + 1), t, m)).join('')}</select></div>`;
}

/** Eén instelling: de naam, het veld, en wat uitleg waar het nodig is. */
function instellingHtml(sleutel, def) {
  const uitleg = def.uitleg ? `<span class="klein">${veilig(def.uitleg)}${def.stappen ? ` ${stappen(def.stappen)}` : ''}</span>` : '';
  const naam = veilig(def.naam);
  if (def.soort === 'vlag') {
    return `<label class="vinkje"><input type="checkbox" data-sleutel="${sleutel}" ${def.waarde === '1' ? 'checked' : ''}> ${naam}</label>${uitleg}`;
  }
  if (def.soort === 'dagmaand') return dagMaandHtml(sleutel, naam, def.waarde) + uitleg;
  if (def.soort === 'adres') {
    return `<div class="veld"><span>${naam}</span><strong>${veilig(def.waarde)}</strong></div>` +
      `<button type="button" class="stil" data-adres="${veilig(def.waarde)}" data-sleutel="${sleutel}">Dit adres gebruiken</button>${uitleg}`;
  }
  let invoer;
  if (def.soort === 'keuze') {
    invoer = `<select data-sleutel="${sleutel}">${def.keuzes
      .map((k, i) => `<option value="${veilig(k)}" ${k === def.waarde ? 'selected' : ''}>${veilig(def.namen?.[i] ?? k)}</option>`)
      .join('')}</select>`;
  } else if (def.soort === 'kleur') {
    invoer = `<input type="color" data-sleutel="${sleutel}" value="${veilig(def.waarde || '#000000')}">${def.waarde ? '' : '<span class="klein">nu de standaard van de app</span>'}`;
  } else if (def.soort === 'getal') {
    invoer = `<input type="number" inputmode="numeric" min="${Number(def.van)}" max="${Number(def.tot)}" data-sleutel="${sleutel}" value="${veilig(def.waarde)}">`;
  } else {
    invoer = `<input type="text" data-sleutel="${sleutel}" value="${veilig(def.waarde)}">`;
  }
  // De knop buiten het label: anders opent een tik op de naam de verkeerde.
  const standaard = def.soort === 'kleur'
    ? `<button type="button" class="stil" data-wiskleur="${sleutel}" aria-label="${naam}: standaard">Standaard</button>`
    : '';
  return `<label class="veld"><span>${naam}</span>${invoer}</label>${standaard}${uitleg}`;
}

/** Alle instellingen, met een titel per groep in de volgorde van de backend. */
export function instellingenHtml(inst) {
  let groep = null;
  return Object.entries(inst)
    .map(([sleutel, def]) => {
      const titel = def.groep === groep ? '' : `<h3>${veilig(def.groep)}</h3>`;
      groep = def.groep;
      return `${titel}<div class="instelling">${instellingHtml(sleutel, def)}</div>`;
    })
    .join('');
}

export async function laadInstellingen() {
  const uitkomst = await api('/api/admin/instellingen');
  if (uitkomst.status !== 200) return;
  el('instellingenlijf').innerHTML = instellingenHtml(uitkomst.body.instellingen);

  for (const invoer of el('instellingenlijf').querySelectorAll('[data-sleutel]')) {
    invoer.addEventListener('change', () => bewaarInstelling(invoer.dataset.sleutel, invoer));
  }
  for (const knop of el('instellingenlijf').querySelectorAll('[data-adres]')) {
    // Enkel op een ander adres valt er iets te kiezen.
    knop.hidden = knop.dataset.adres === location.origin;
    knop.textContent = `${location.host} gebruiken`;
    knop.addEventListener('click', async () => {
      await bewaarInstelling(knop.dataset.sleutel, knop);
      await laadInstellingen();
    });
  }
  for (const vak of el('instellingenlijf').querySelectorAll('[data-dagmaand]')) {
    const [dag, maand] = vak.querySelectorAll('select');
    vak.addEventListener('change', () => bewaarInstelling(vak.dataset.dagmaand, { value: `${maand.value}-${dag.value}` }));
  }
  for (const knop of el('instellingenlijf').querySelectorAll('[data-wiskleur]')) {
    // Een kleur 'wissen' is een lege waarde bewaren, niet een kleur raden: dat
    // zou de club een andere kleur geven zonder dat ze het koos.
    knop.addEventListener('click', async () => {
      const uit = await api('/api/admin/instellingen', 'POST', { sleutel: knop.dataset.wiskleur, waarde: '' });
      el('instellingmelding').textContent = uit.status === 200 ? 'Teruggezet op de standaardkleur.' : 'Dat lukte niet.';
      if (uit.status === 200) {
        await laadInstellingen();
        await pasHuisstijlToe();
      }
    });
  }
}

async function bewaarInstelling(sleutel, invoer) {
  const waarde = invoer.type === 'checkbox' ? invoer.checked : invoer.value;
  const uit = await api('/api/admin/instellingen', 'POST', { sleutel, waarde });
  el('instellingmelding').textContent =
    uit.status === 200 ? 'Bewaard.' : `Dat lukte niet: ${uit.body?.fout}`;
  if (uit.status !== 200 && (invoer.type === 'color' || invoer.type === 'checkbox')) {
    // Een afgekeurde kleur (te weinig contrast) springt terug naar wat er
    // daarvoor stond, in plaats van de geweigerde waarde te laten staan alsof
    // ze bewaard was. Een vinkje dat geweigerd werd ook.
    await laadInstellingen();
    return;
  }
  // De testrolschakelaar verandert wat er op het scherm hoort te staan.
  if (sleutel === 'testrol_toegelaten') location.reload();
  const beinvloedtHuisstijl = ['app_adres', 'clubkleur_accent', 'clubkleur_topbalk', 'clublogo_url', 'privacy_contact', 'privacy_gepubliceerd'];
  if (beinvloedtHuisstijl.includes(sleutel)) await pasHuisstijlToe();
  // De verklaring noemt deze waarden zelf.
  if (sleutel.startsWith('privacy_') || ['clubnaam', 'opkuis_vorig_seizoen', 'extern_namen'].includes(sleutel)) await laadPrivacy();
}

// --- Voorstel ophalen bij de bond -------------------------------------------

export async function haalBrandingvoorstel() {
  const vak = el('brandingvoorstel');
  vak.hidden = false;
  vak.textContent = 'Ophalen bij de bond …';

  const uit = await api('/api/admin/branding-voorstel');
  if (uit.status !== 200) {
    vak.textContent = `Dat lukte niet: ${uit.body?.fout}`;
    return;
  }

  const b = uit.body;
  const stukken = [];
  if (b.shirt_kleur_ruw) {
    stukken.push(`Kleur van de bond: ${b.shirt_kleur_ruw}`);
    stukken.push(
      b.shirt_kleur_bruikbaar.ok
        ? '— bruikbaar als accentkleur (knoppen, links).'
        : `— niet bruikbaar als accentkleur (${b.shirt_kleur_bruikbaar.reden}).`
    );
    stukken.push(
      b.shirt_kleur_bruikbaar_topbalk.ok
        ? `— bruikbaar als topbalkkleur, met ${b.shirt_kleur_bruikbaar_topbalk.tekstkleur === '#000000' ? 'zwarte' : 'witte'} tekst erop.`
        : `— niet bruikbaar als topbalkkleur (${b.shirt_kleur_bruikbaar_topbalk.reden}).`
    );
  } else {
    stukken.push('De bond gaf geen shirtkleur terug.');
  }

  vak.innerHTML = '';

  // Het logo zelf tonen in plaats van enkel de URL: een link zegt niets over
  // hoe het logo eruitziet, een voorbeeld wel. Laadt het niet — het
  // URL-patroon is niet uit de officiële documentatie bevestigd — dan valt
  // dit terug op de tekst, net als bij het toepassen in huisstijl.js.
  const logoRij = document.createElement('p');
  const logoImg = document.createElement('img');
  logoImg.src = b.logo_url;
  logoImg.alt = 'Voorgesteld clublogo';
  logoImg.className = 'logovoorbeeld';
  const logoOnderschrift = document.createElement('span');
  logoOnderschrift.className = 'klein';
  logoOnderschrift.textContent = 'Niet uit de officiële documentatie bevestigd, enkel afgeleid uit het club-GUID.';
  logoImg.addEventListener('error', () => {
    logoImg.remove();
    logoOnderschrift.textContent = `Logo kon niet geladen worden (${b.logo_url}).`;
  });
  logoRij.append(logoImg, document.createElement('br'), logoOnderschrift);
  vak.appendChild(logoRij);

  const tekstRij = document.createElement('p');
  tekstRij.innerHTML = stukken.map(veilig).join('<br>');
  vak.appendChild(tekstRij);

  const knoppenRij = document.createElement('p');
  const logoKnop = document.createElement('button');
  logoKnop.type = 'button';
  logoKnop.textContent = 'Dit logo gebruiken';
  logoKnop.addEventListener('click', async () => {
    await api('/api/admin/instellingen', 'POST', { sleutel: 'clublogo_url', waarde: b.logo_url });
    await laadInstellingen();
    await pasHuisstijlToe();
    toon('instellingmelding', 'Logo overgenomen.');
  });
  knoppenRij.appendChild(logoKnop);

  if (b.shirt_kleur_bruikbaar?.ok) {
    knoppenRij.appendChild(
      maakKleurknop('Als accentkleur gebruiken', 'clubkleur_accent', b.shirt_kleur_ruw, 'stil')
    );
  }
  if (b.shirt_kleur_bruikbaar_topbalk?.ok) {
    knoppenRij.appendChild(
      maakKleurknop('Als topbalkkleur gebruiken', 'clubkleur_topbalk', b.shirt_kleur_ruw, 'stil')
    );
  }
  vak.appendChild(knoppenRij);
}

function maakKleurknop(tekst, sleutel, waarde, klasse) {
  const knop = document.createElement('button');
  knop.type = 'button';
  if (klasse) knop.className = klasse;
  knop.textContent = tekst;
  knop.addEventListener('click', async () => {
    const res = await api('/api/admin/instellingen', 'POST', { sleutel, waarde });
    if (res.status === 200) {
      await laadInstellingen();
      await pasHuisstijlToe();
      toon('instellingmelding', 'Kleur overgenomen.');
    } else {
      toon('instellingmelding', `Dat lukte niet: ${res.body?.fout}`, true);
    }
  });
  return knop;
}
