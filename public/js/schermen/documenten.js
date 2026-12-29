// Documenten (0.54.0, uit YOAssist): links naar de spelregels en de reglementen.
//
// Links en geen kopieën: de bond past een reglement aan zonder het te melden,
// en een kopie in de app zou dan stil verouderen. De links van de bond gaan via
// hun teller (asset-count), die naar het huidige bestand doorstuurt.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { openPaneel } from '../paneel.js';

const BOND = 'https://www.basketbal.vlaanderen';

// `tot`: de bond zet elk seizoen nieuwe spelregels online. Na die dag vallen de oude
// weg, en blijft de bibliotheek van de bond over: liever geen link dan een verouderde (S82).
export const DOCUMENTEN = [
  {
    groep: 'Spelregels minibasketbal',
    tot: '2027-08-31',
    items: [
      { naam: 'Spelregels U10', uitleg: 'Basketbal Vlaanderen, pdf', url: `${BOND}/index.php?p=actions/asset-count/count&id=397231` },
      { naam: 'Spelregels U12', uitleg: 'Basketbal Vlaanderen, pdf', url: `${BOND}/index.php?p=actions/asset-count/count&id=397232` },
      { naam: 'Spelregels U14', uitleg: 'Basketbal Vlaanderen, pdf', url: `${BOND}/index.php?p=actions/asset-count/count&id=397233` },
    ],
  },
  {
    groep: 'FIBA',
    items: [
      {
        naam: 'Wijzigingen reglement 2026',
        uitleg: 'Officiële regelwijzigingen, in het Engels, pdf',
        url: 'https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-rule-changes-v10a.pdf',
      },
    ],
  },
  {
    groep: 'Basketbal Vlaanderen',
    items: [
      { naam: 'Documentenbibliotheek', uitleg: 'Reglementen, formulieren en richtlijnen van de bond', url: `${BOND}/documentenbibliotheek?search=&category%5B%5D=397235` },
      { naam: 'basketbal.vlaanderen', uitleg: 'De website van de bond', url: BOND },
    ],
  },
];

/** De eigen links van de club (S82, 0.97.0) als groepen, zoals de vaste. */
export function eigenGroepen(documenten) {
  const rij = (voor) => documenten.filter((d) => (d.voor === 'begeleiding') === voor);
  return [{ groep: 'Van de club', items: rij(false), eigen: true }, { groep: 'Voor coaches en ploegverantwoordelijken', items: rij(true), eigen: true }].filter((g) => g.items.length);
}

const vandaag = () => new Date().toLocaleDateString('sv-SE');
export const geldig = (groepen, dag = vandaag()) => groepen.filter((g) => !g.tot || dag <= g.tot);

export function documentenHtml(groepen = DOCUMENTEN) {
  return groepen
    .map(
      (g) => `<h3>${veilig(g.groep)}</h3><ul class="documenten">${g.items
        .map((d) => `<li><a href="${veilig(d.url)}" target="_blank" rel="noopener noreferrer"${g.eigen ? ' translate="no"' : ''}><strong>${veilig(d.naam)}</strong>${d.uitleg ? `<span class="klein">${veilig(d.uitleg)}</span>` : ''}</a></li>`)
        .join('')}</ul>`
    )
    .join('');
}

export async function toonDocumenten() {
  const vast = documentenHtml(geldig(DOCUMENTEN));
  el('documentenlijst').innerHTML = vast;
  openPaneel('documentenscherm');
  // De vaste lijst staat er meteen, ook zonder internet; wat van de club is, komt erboven.
  const uit = await api('/api/clubinfo').catch(() => ({ status: 0 }));
  if (uit.status === 200) el('documentenlijst').innerHTML = documentenHtml(eigenGroepen(uit.body.documenten)) + vast;
}
