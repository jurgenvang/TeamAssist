// Mijn ploegen op het Overzicht (T23): elke ploeg klapt open met de namen van
// de spelers en de begeleiding.
//
// Enkel namen, voor iedereen die in de ploeg zit (punt F in de backlog). De
// namen worden pas opgehaald als iemand een ploeg opent: een beheerder heeft
// er twintig, en opent er zelden een.

import { api } from '../api.js';
import { belLink } from '../contact.js';
import { el, veilig } from '../hulp.js';
import { gaatNietDoor, gegroepeerd, kaart, netteUitslag, statusRegel } from '../kaart.js';
import { internationaal } from '../officials-hulp.js';
import { verloopKnop, verloopUitleg } from './verloop.js';

const FUNCTIES = { COACH: 'coach', COORD: 'coördinator', PLOEGV: 'ploegverantwoordelijke' };

export function toonMijnPloegen(ploegen) {
  el('mijnploegenlijst').innerHTML = ploegen
    .map(
      (p) => `<details data-ploeg="${veilig(p.guid)}">
        <summary>${p.categorie ? `<span class="cat">${veilig(p.categorie)}</span> ` : ''}${veilig(p.naam)}</summary>
        <div class="ploegnamen"></div>
        <details class="ploegseizoen" data-seizoen="${veilig(p.guid)}"><summary>Alle wedstrijden van dit seizoen</summary><div class="seizoenlijst"></div></details>
      </details>`
    )
    .join('');
}

/** De inhoud van een opengeklapte ploeg. Zuiver, dus te testen zonder browser. */
export function namenHtml({ spelers, begeleiding }) {
  const lijst = (namen) => `<ul class="namen">${namen.map((n) => `<li>${n}</li>`).join('')}</ul>`;
  // Enkel wie zijn nummer zelf op de contactlijst zette (C8, 0.88.0).
  const bel = (nummers = []) => nummers.map((n) => `<span class="belrij">${n.ouder ? `<span>${veilig(n.ouder)} (ouder)</span>` : ''}<span class="nummer">${veilig(n.gsm)}</span>
    <a href="${veilig(belLink(n.gsm))}">bellen</a><a href="https://wa.me/${internationaal(n.gsm)}" target="_blank" rel="noopener noreferrer">WhatsApp</a></span>`).join('');
  const staf = begeleiding.map((b) => `${veilig(b.naam)} <span class="klein">${veilig(b.functies.map((f) => FUNCTIES[f] ?? f).join(', '))}</span>${bel(b.nummers)}`);
  const speler = (s) => `${s.rugnummer ? `<span class="rugnummer"><span class="alleen-voorlezen">nummer </span>${veilig(s.rugnummer)}</span> ` : ''}${veilig(s.naam)}${bel(s.nummers)}`;
  const gedeeld = [...spelers, ...begeleiding].some((x) => x.nummers?.length);
  return `<h4>Begeleiding</h4>${staf.length ? lijst(staf) : '<p class="klein">Nog niemand.</p>'}
    <h4>Spelers <span class="klein">${spelers.length}</span></h4>${spelers.length ? lijst(spelers.map(speler)) : '<p class="klein">Nog niemand.</p>'}
    <p class="klein">${gedeeld ? 'Een nummer staat er enkel bij wie dat zelf koos.' : 'Hier staan geen telefoonnummers.'} Je eigen nummer delen kan bij Mijn gegevens.</p>`;
}

/** 'gewonnen', 'verloren' of 'gelijk' voor de eigen ploeg; de uitslag van de bond staat altijd thuis–uit. */
export function afloop(w) {
  const m = /^(\d+)-(\d+)$/.exec(netteUitslag(w.uitslag) ?? '');
  if (!m || w.forfait) return null;
  const saldo = (Number(m[1]) - Number(m[2])) * (w.thuis ? 1 : -1);
  return saldo > 0 ? 'gewonnen' : saldo < 0 ? 'verloren' : 'gelijk';
}

/** Alle wedstrijden per maand, met bovenaan hoe het seizoen loopt (S54, 0.93.0). */
export function seizoenHtml(wedstrijden, { team = '', verloop = null } = {}) {
  if (!wedstrijden.length) return '<p class="klein">Er zijn nog geen wedstrijden bekend.</p>';
  const tel = (wat) => wedstrijden.filter((w) => afloop(w) === wat).length;
  const [winst, verlies, gelijk] = [tel('gewonnen'), tel('verloren'), tel('gelijk')];
  const RAND = { gewonnen: 'ja', verloren: 'nee' };
  const stand = [[winst, 'gewonnen'], [verlies, 'verloren'], [gelijk, 'gelijk']].filter(([n, w]) => n || w !== 'gelijk').map(([n, w]) => `<b>${n}</b> ${w}`).join(' · ');
  return `${winst + verlies + gelijk ? `<p>${stand}</p>` : ''}${verloopUitleg(wedstrijden, verloop)}${gegroepeerd(wedstrijden, (w) => {
    const uit = afloop(w);
    return kaart({
      datum: w.datum, uur: w.begin, ploeg: w.ploeg, tegenstander: w.tegenstander, thuis: w.thuis, locatie: w.locatie, blad: w.blad, uitslag: w.uitslag, forfait: w.forfait,
      toestand: gaatNietDoor(w) || w.forfait ? 'weg' : RAND[uit] ?? null, inhoud: statusRegel(w) + (uit ? `<p class="klein">${uit}</p>` : ''), acties: verloopKnop(w, team, verloop),
    });
  }, { per: 'maand' })}`;
}

async function laadSeizoen(blok) {
  const vak = blok.querySelector('.seizoenlijst');
  vak.innerHTML = '<p class="klein">Ophalen…</p>';
  const uit = await api(`/api/ploeg/seizoen?team=${encodeURIComponent(blok.dataset.seizoen)}`);
  if (uit.status === 200) blok.dataset.geladen = '1';
  vak.innerHTML = uit.status === 200 ? seizoenHtml(uit.body.wedstrijden, { team: blok.dataset.seizoen, verloop: uit.body.verloop }) : `<p class="melding fout">${veilig(uit.body?.fout ?? `Dat lukte niet (${uit.status}).`)}</p>`;
}

async function laadNamen(blok) {
  const vak = blok.querySelector('.ploegnamen');
  vak.innerHTML = '<p class="klein">Ophalen…</p>';
  const uit = await api(`/api/ploeg/namen?team=${encodeURIComponent(blok.dataset.ploeg)}`);
  if (uit.status !== 200) {
    // Niet als geladen merken: opnieuw openklappen probeert het nog eens.
    vak.innerHTML = `<p class="melding fout">${veilig(uit.body?.fout ?? `Dat lukte niet (${uit.status}).`)}</p>`;
    return;
  }
  blok.dataset.geladen = '1';
  vak.innerHTML = namenHtml(uit.body);
}

export function koppelMijnPloegen() {
  // 'toggle' borrelt niet op: luisteren in de vangfase.
  el('mijnploegenlijst').addEventListener(
    'toggle',
    (e) => {
      const blok = e.target;
      if (blok.open && !blok.dataset.geladen) (blok.dataset.seizoen ? laadSeizoen : laadNamen)(blok);
    },
    true
  );
}
