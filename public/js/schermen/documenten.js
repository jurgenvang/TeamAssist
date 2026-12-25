// Documenten (0.54.0, uit YOAssist): links naar de spelregels en de reglementen.
//
// Links en geen kopieën: de bond past een reglement aan zonder het te melden,
// en een kopie in de app zou dan stil verouderen. De links van de bond gaan via
// hun teller (asset-count), die naar het huidige bestand doorstuurt.

import { el, veilig } from '../hulp.js';
import { openPaneel } from '../paneel.js';

const BOND = 'https://www.basketbal.vlaanderen';

export const DOCUMENTEN = [
  {
    groep: 'Spelregels minibasketbal 2026-2027',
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

export function documentenHtml(groepen = DOCUMENTEN) {
  return groepen
    .map(
      (g) => `<h3>${veilig(g.groep)}</h3><ul class="documenten">${g.items
        .map((d) => `<li><a href="${veilig(d.url)}" target="_blank" rel="noopener noreferrer"><strong>${veilig(d.naam)}</strong><span class="klein">${veilig(d.uitleg)}</span></a></li>`)
        .join('')}</ul>`
    )
    .join('');
}

export function toonDocumenten() {
  el('documentenlijst').innerHTML = documentenHtml();
  openPaneel('documentenscherm');
}
