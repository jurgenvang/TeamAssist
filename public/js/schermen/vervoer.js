// Vervoer naar een uitwedstrijd (S3, 0.88.0): wie rijdt, en wie rijdt met wie mee.
//
// Het vak staat onder de kaart van de wedstrijd, in Mijn agenda en bij het programma
// van een ploeg. De ouders regelen het zelf; de begeleiding ziet er ook wie nog
// niets heeft.
//
// Het vak heeft twee delen (S100, 0.103.0): *Voor je gezin*, dat enkel het kind en zijn
// ouders zien, en *Voor de ploeg*. Bij elk deel staat wie het ziet: dat is precies waarin
// ze verschillen.

import { api } from '../api.js';
import { veilig } from '../hulp.js';
import { icoon } from '../iconen.js';
import { bevestig } from '../vraag.js';

const plaatsen = (n) => `${n} ${n === 1 ? 'plaats' : 'plaatsen'}`;

/** De knop op de kaart, met wat er al is. Rijdt er iemand, dan volstaat het icoon, zoals bij de taken (0.99.3). */
export function vervoerKnop(it) {
  if (!it.vervoer) return '';
  // Waar het over de ploeg gaat (begeleiding), zegt de knop niets over het eigen gezin.
  return `<div class="vervoer"><button type="button" class="stil" data-vervoer="${Number(it.id)}"${it.vervoer.gezin ? ' data-met-gezin' : ''} aria-expanded="false">${standHtml(it.vervoer)}</button><div data-vervoervak hidden></div></div>`;
}

/** Wat er al is, in enkele woorden (S93): 'geregeld' zei niet wat er geregeld was. */
export function standHtml({ thuis = false, gezin = [], ...ploeg }) {
  const gebracht = gezin.filter((g) => g.wie);
  const open = gezin.filter((g) => !g.wie);
  const delen = gebracht.map((g) => `<b>${brengtTekst(g)}</b>`);
  if (thuis) delen.push(...open.map((g) => `<span>${g.kind ? `Wie brengt ${veilig(g.kind)}?` : 'Wie brengt jou?'}</span>`));
  const thuisdeel = delen.length ? `${icoon('gezin')}<span class="alleen-voorlezen">Vervoer</span><span>${delen.join(' · ')}</span>` : '';
  // Brengt iemand van het gezin elk kind, dan is er bij de ploeg niets meer te zoeken.
  if (thuis || (gebracht.length && !open.length && !ploeg.ik && !ploeg.met)) return thuisdeel;
  // Allebei: onder elkaar, elk met zijn icoon.
  return thuisdeel ? `<span class="regels"><span>${thuisdeel}</span><span>${ploegHtml(ploeg)}</span></span>` : ploegHtml(ploeg);
}

const brengtTekst = ({ kind, wie, ik }) => (ik ? `Jij brengt ${veilig(kind)}` : kind ? `${veilig(wie)} brengt ${veilig(kind)}` : `${veilig(wie)} brengt jou`);

function ploegHtml({ autos, vrij, ik, met }) {
  if (!autos) return `${icoon('auto')}<span><span>Vervoer</span> <span class="stand">nog niemand</span></span>`;
  const plek = `<span class="stand">${vrij ? `${plaatsen(vrij)} vrij` : 'alles bezet'}</span>`;
  const wat = ik ? `<b>Jij rijdt</b> · ${plek}`
    : met ? `<span>Mee met</span> <b translate="no">${veilig(met)}</b>`
      : `<span>${autos === 1 ? '1 auto' : `${Number(autos)} auto's`}</span> · ${plek}`;
  return `${icoon('auto')}<span class="alleen-voorlezen">Vervoer</span><span>${wat}</span>`;
}

/** Hetzelfde, uit wat het open vak toont: na een wijziging klopt de knop erboven dan meteen (S92). */
export function standVan({ ploeg = true, gezin = [], autos, eigen }) {
  const kort = gezin.map((p) => {
    const o = p.ouders.find((x) => x.brengt);
    return { kind: p.ik ? null : p.naam, wie: o?.naam ?? null, ik: o?.ik ?? false };
  });
  if (!ploeg) return { thuis: true, gezin: kort };
  const plek = eigen.find((p) => p.auto_id)?.auto_id;
  return { autos: autos.length, vrij: autos.reduce((n, a) => n + a.vrij, 0), ik: autos.some((a) => a.ik), met: autos.find((a) => a.id === plek)?.wie ?? null, gezin: kort };
}

const deel = (wat, titel, wie, inhoud) => `<div class="vervoerdeel" data-deel="${wat}"><p class="deeltitel">${icoon(wat === 'gezin' ? 'gezin' : 'auto')}<b>${titel}</b> <span class="klein">${wie}</span></p>${inhoud}</div>`;

/** Wie van de ouders brengt. Nog eens tikken haalt de keuze weg, zoals een vinkje. */
function gezinHtml({ gezin, ploeg, wijzigen }) {
  if (!gezin.length) return '';
  const rij = (p) => {
    const gekozen = p.ouders.find((o) => o.brengt);
    const kort = { kind: p.ik ? null : p.naam, wie: gekozen?.naam, ik: gekozen?.ik };
    if (!wijzigen) return `<p>${gekozen ? brengtTekst(kort) : 'Niets afgesproken.'}</p>`;
    const vraag = p.ik ? 'Wie brengt jou?' : `Wie brengt ${veilig(p.naam)}?`;
    return `<div class="brengt" role="group" aria-label="${vraag}"><span>${vraag}</span><div class="knoppen">${p.ouders.map((o) => `<button type="button" class="keuze" data-keuze="ja" data-brengt="${veilig(p.id)}" data-ouder="${o.brengt ? '' : veilig(o.id)}" aria-pressed="${o.brengt}"${o.ik ? '' : ' translate="no"'}>${o.ik ? 'Ik' : veilig(o.naam)}</button>`).join('')}</div></div>`;
  };
  const gekozen = wijzigen && gezin.some((p) => p.ouders.some((o) => o.brengt));
  // Enkel voor een ouder die zelf kan brengen: een kind heeft geen auto, en wie al rijdt weet het.
  const kanRijden = ploeg && wijzigen && gezin.some((p) => p.ouders.some((o) => o.ik));
  return deel('gezin', 'Voor je gezin', 'enkel jullie zien dit', gezin.map(rij).join('')
    + (gekozen ? '<p class="klein">Tik nog eens op je keuze om ze weg te halen.</p>' : kanRijden ? '<p class="klein">Is er plaats voor andere spelers? Zet je auto dan hieronder, voor de ploeg.</p>' : ''));
}

/** Zuiver, zodat het zonder browser te testen is. */
export function vervoerHtml({ gezin = [], ploeg = true, ...rest }) {
  return gezinHtml({ gezin, ploeg, wijzigen: rest.wijzigen })
    + (ploeg ? deel('ploeg', 'Voor de ploeg', 'iedereen van de ploeg ziet dit', ploegdeelHtml({ ...rest, metGezin: gezin.length > 0 })) : '')
    + '<p class="melding fout" data-vervoerfout role="alert" hidden></p>';
}

function ploegdeelHtml({ autos, eigen, zonder, reed, wijzigen, metGezin }) {
  const mee = eigen.filter((p) => p.komt || p.auto_id);
  // Wie al meerijdt, haal je weg met het kruisje bij zijn naam: een grote knop trok te veel aandacht (Jurgen, S92).
  const weg = (m) => {
    const p = wijzigen && m.id && eigen.find((x) => x.id === m.id);
    if (!p) return veilig(m.naam);
    const zin = p.ik ? 'Ik rijd niet mee' : `${veilig(p.naam)} rijdt niet mee`;
    return `<span class="meerijder">${veilig(m.naam)}<button type="button" class="kruisje" data-plaats="${veilig(p.id)}" data-auto="" aria-label="${zin}" title="${zin}">×</button></span>`;
  };
  const knoppen = (a) => (!wijzigen ? '' : mee.map((p) => (p.auto_id !== a.id && a.vrij > 0 && !(p.ik && a.ik) ? `<button type="button" data-plaats="${veilig(p.id)}" data-auto="${Number(a.id)}">${p.ik ? 'Plaats voor mij' : `Plaats voor ${veilig(p.naam)}`}</button>` : '')).join(''));
  const lijst = autos.map((a) => `<li><p><b>${a.ik ? 'Jij rijdt' : veilig(a.wie)}</b> · <span>${a.vrij ? `nog ${plaatsen(a.vrij)} vrij` : 'vol'}</span>${a.vertrek ? ` <span>· vertrekt om ${veilig(a.vertrek)}</span>` : ''}</p>
      ${a.nota ? `<p class="klein" translate="no">${veilig(a.nota)}</p>` : ''}
      ${a.mee.length ? `<p class="klein">Rijdt mee: ${a.mee.map(weg).join(', ')}</p>` : ''}
      <div class="knoppen">${knoppen(a)}</div></li>`).join('');
  const mijn = autos.find((a) => a.ik);
  const vorm = !wijzigen ? '' : `<details${autos.length || metGezin ? '' : ' open'}><summary>${mijn ? 'Mijn auto aanpassen' : 'Ik kan rijden'}</summary>
      <div class="velden">
        <label>Plaatsen voor spelers <input type="number" inputmode="numeric" min="1" max="8" data-veld="plaatsen" value="${mijn ? Number(mijn.plaatsen) : 3}"></label>
        <label>Vertrek (niet verplicht) <input type="time" data-veld="vertrek" value="${veilig(mijn?.vertrek ?? '')}"></label>
        <label>Uitleg (niet verplicht) <input type="text" maxlength="120" data-veld="nota" placeholder="bv. vertrek aan de sporthal" value="${veilig(mijn?.nota ?? '')}"></label>
      </div>
      <p class="klein">Je eigen kind telt mee in de plaatsen.</p>
      <div class="knoppen"><button type="button" data-auto-bewaar>Bewaren</button>${mijn ? '<button type="button" class="stil" data-auto-weg>Ik rijd niet meer</button>' : ''}</div></details>`;
  return `${lijst ? `<ul class="autos">${lijst}</ul>` : '<p class="klein">Er rijdt nog niemand.</p>'}
    ${zonder?.length ? `<p class="klein"><b>Nog geen vervoer:</b> ${zonder.map(veilig).join(', ')}</p>` : ''}
    ${zonder && !zonder.length ? '<p class="klein">Iedereen die komt, heeft vervoer.</p>' : ''}
    ${reed?.length ? `<p class="klein"><b>Reden dit seizoen al:</b> ${reed.map((r) => `${veilig(r.naam)} (${Number(r.keer)} keer)`).join(', ')}</p>` : ''}
    ${vorm}`;
}

/** Opent of sluit het vak bij deze knop. `klaar` ververst de lijst eromheen, bij het sluiten na een wijziging. */
export async function schakelVervoer(knop, klaar = () => {}) {
  const vak = knop.parentElement.querySelector('[data-vervoervak]');
  const id = Number(knop.dataset.vervoer);
  if (!vak.hidden) {
    vak.hidden = true;
    knop.setAttribute('aria-expanded', 'false');
    if (vak.dataset.gewijzigd) klaar();
    return;
  }
  const toon = (uit) => {
    if (uit.status === 200) {
      vak.innerHTML = vervoerHtml(uit.body);
      return;
    }
    const tekst = `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`;
    const p = vak.querySelector('[data-vervoerfout]');
    if (!p) vak.innerHTML = `<p class="melding fout">${veilig(tekst)}</p>`;
    else {
      p.textContent = tekst;
      p.hidden = false;
    }
  };
  const stuur = async (pad, body) => {
    for (const k of vak.querySelectorAll('button')) k.disabled = true;
    const uit = await api(pad, 'POST', { wedstrijd_id: id, ...body }).catch(() => ({ status: 0 }));
    for (const k of vak.querySelectorAll('button')) k.disabled = false;
    if (uit.status === 200) vak.dataset.gewijzigd = '1';
    toon(uit);
    if (uit.status === 200) {
      const stand = standVan(uit.body);
      knop.innerHTML = standHtml('metGezin' in knop.dataset ? stand : { ...stand, gezin: [] });
    }
  };
  vak.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    // Het vak hangt in een lijst met een eigen luisteraar.
    e.stopPropagation();
    if ('plaats' in b.dataset) stuur('/api/vervoer/plaats', { persoon_id: b.dataset.plaats, auto_id: b.dataset.auto ? Number(b.dataset.auto) : null });
    else if ('brengt' in b.dataset) stuur('/api/vervoer/gezin', { kind_id: b.dataset.brengt, ouder_id: b.dataset.ouder || null });
    else if ('autoWeg' in b.dataset) {
      if ((await bevestig('Je rijdt niet meer? Wie bij jou meereed, krijgt daar bericht van.', { ja: 'Ik rijd niet meer' }))) stuur('/api/vervoer/auto', { plaatsen: 0 });
    } else if ('autoBewaar' in b.dataset) {
      const v = (n) => vak.querySelector(`[data-veld="${n}"]`).value;
      stuur('/api/vervoer/auto', { plaatsen: Number(v('plaatsen')) || -1, vertrek: v('vertrek'), nota: v('nota') });
    }
  };
  vak.innerHTML = '<p class="klein">Laden…</p>';
  vak.hidden = false;
  knop.setAttribute('aria-expanded', 'true');
  toon(await api(`/api/vervoer?wedstrijd=${id}`).catch(() => ({ status: 0 })));
}
