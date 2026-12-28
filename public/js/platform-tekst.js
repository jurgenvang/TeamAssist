// De tekst van het platformbeheer (0.86.0), zonder browser: te testen in node.

import { veilig } from './hulp.js';
import { dagTijd } from './schermen/meekijken.js';

const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const BERICHTEN = { normaal: 'naar de leden', omleiden: 'enkel naar het testadres', uit: 'uit' };

/** Wat aandacht vraagt bij een club, het ergste eerst. */
export function aandacht(c) {
  const uit = [];
  if (c.mis) uit.push(c.mis);
  if (c.ontbreekt) uit.push(`Ontbreekt: ${c.ontbreekt.slice(0, 5).join(', ')}${c.ontbreekt.length > 5 ? ` en ${c.ontbreekt.length - 5} meer` : ''}. Voer de SQL uit in de databank van deze club.`);
  if (c.mis) return uit;
  if (c.stil) uit.push('De automatische taken lopen niet. Kijk het uurwerk van deze club na.');
  if (c.adres_onbekend) uit.push('Het adres in de mails hoort niet bij deze club. Zet het goed bij Configuratie, Instellingen.');
  if (c.mislukt.length) uit.push(`Laatste keer mislukt: ${c.mislukt.join(', ')}.`);
  return uit;
}

export function clubHtml(c) {
  const mis = aandacht(c);
  const punten = mis.map((m) => `<p class="melding fout">${veilig(m)}</p>`).join('');
  const kop = `<h3>${veilig(c.naam ?? c.code)}</h3><p class="klein"><a href="${veilig(c.adres)}">${veilig(c.adres.replace('https://', ''))}</a></p>`;
  if (c.mis) return `<section class="platformclub">${kop}${punten}</section>`;
  const modules = c.modules
    .map((m) => `<li><label class="vinkje"><input type="checkbox" data-club="${veilig(c.code)}" data-module="${veilig(m.code)}"${m.beschikbaar ? ' checked' : ''}> ${veilig(m.naam)}</label>${m.beschikbaar && m.uitgezet ? '<span class="klein">Zette de club zelf uit.</span>' : ''}</li>`)
    .join('');
  return `<section class="platformclub">${kop}${punten}
    <p>${aantal(c.personen, 'persoon', 'personen')}, ${c.accounts} al aangemeld. Berichten gaan ${BERICHTEN[c.berichten] ?? 'nergens heen'}.</p>
    <p class="klein">${aantal(c.open, 'open melding', 'open meldingen')} in het logboek, ${aantal(c.wachtend, 'mail wacht', 'mails wachten')}. Laatste taak: ${c.laatste ? dagTijd(c.laatste) : 'nog geen'}.${c.meekijken_tot ? ` Je mag meekijken tot ${dagTijd(c.meekijken_tot)}.` : ''}</p>
    <details><summary>Modules</summary><p class="klein">Wat je uitvinkt, kan de club niet gebruiken. De gegevens blijven bewaard.</p><ul class="lijst-rijen">${modules}</ul></details>
  </section>`;
}

export const beheerderHtml = (b, ik) =>
  `<li>${veilig(b.email)} ${b.email === ik ? '<span class="klein">jij</span>' : `<button type="button" class="stil" data-weg="${veilig(b.email)}">Wegnemen</button>`}</li>`;

export const logHtml = (l) =>
  `<li>${veilig([l.wat, l.details].filter(Boolean).join(': '))}<span class="klein"> ${veilig([dagTijd(l.tijdstip), l.wie, l.club].filter(Boolean).join(', '))}</span></li>`;
