// De handleiding (0.53.0) is een gewone pagina, ook te lezen zonder aan te
// melden: de welkomstmail verwijst ernaar. Zonder dit script staat alles er gewoon
// onder elkaar. Met dit script klapt elk stuk open en dicht, staan de hoofdstukken
// van je eigen rol vooraan en kan je zoeken (S76, 0.97.0): op een telefoon was ze
// zesendertig schermen lang.

import { pasDonkereModusToe } from './schermen/voorkeuren.js';
import { pasHuisstijlToe } from './huisstijl.js';
import { hoofdstukkenVoor, zoeker } from './handleiding-delen.js';

pasDonkereModusToe();
pasHuisstijlToe();

const main = document.querySelector('main');
const maak = (soort, klasse = '') => Object.assign(document.createElement(soort), { className: klasse });

/** Alles van een kop tot de volgende verhuist naar een deel dat openklapt. */
function inklap(kop, tot, klasse) {
  const deel = maak('details', klasse);
  kop.before(deel);
  const titel = maak('summary');
  titel.append(kop);
  deel.append(titel);
  while (deel.nextSibling && !deel.nextSibling.matches?.(tot)) deel.append(deel.nextSibling);
  return deel;
}

for (const h of [...main.querySelectorAll('h3')]) inklap(h, 'h2, h3', 'stuk');
const hoofdstukken = [...main.querySelectorAll('h2')].map((h) => inklap(h, 'h2', 'hoofdstuk'));
const naamVan = (d) => d.querySelector('h2').id;

const zoek = maak('div', 'handleidingzoek');
zoek.innerHTML = '<label class="veld"><span>Zoeken in de handleiding</span><input type="search" id="handleidingzoek" placeholder="bijvoorbeeld afwezig of code"></label><p class="klein" id="handleidingstand" role="status"></p>';
main.querySelector('.inhoud').replaceWith(zoek);
const meer = maak('button', 'stil');
meer.type = 'button';
meer.textContent = 'Ook de andere rollen tonen';
main.append(meer);

let zichtbaar = hoofdstukkenVoor(new URLSearchParams(location.search).get('voor'), hoofdstukken.map(naamVan));

function toonHoofdstukken() {
  for (const d of hoofdstukken) d.hidden = !zichtbaar.includes(naamVan(d));
  meer.hidden = zichtbaar.length === hoofdstukken.length;
}

/** Zoeken gaat door alles, ook door wat bij een andere rol hoort. */
function zoekNaar(vraag) {
  const klopt = zoeker(vraag);
  const stand = document.getElementById('handleidingstand');
  for (const x of main.querySelectorAll('.stuk, .hoofdstuk > :not(summary), li, tr')) x.hidden = false;
  if (!klopt) {
    for (const d of main.querySelectorAll('details')) d.open = false;
    stand.textContent = '';
    return toonHoofdstukken();
  }
  let aantal = 0;
  meer.hidden = true;
  for (const d of hoofdstukken) {
    let raak = 0;
    for (const x of d.querySelectorAll(':scope > :not(summary)')) {
      x.hidden = !klopt(x.textContent);
      if (x.hidden) continue;
      raak += 1;
      if (x.tagName === 'DETAILS') x.open = true;
      // Van een lange opsomming enkel de punten waar het om gaat.
      const punten = [...x.querySelectorAll('li, tbody tr')];
      if (x.matches('ul, ol')) punten.push(...x.children);
      if (punten.some((li) => klopt(li.textContent))) for (const li of punten) li.hidden = !li.closest('ol') && !klopt(li.textContent);
    }
    d.hidden = !raak;
    d.open = raak > 0;
    aantal += raak;
  }
  stand.textContent = aantal ? `${aantal === 1 ? '1 stuk' : `${aantal} stukken`} gevonden.` : 'Niets gevonden. Probeer een ander woord, of stel je vraag in de app bij Vraag, probleem of idee.';
}

function naarAnker() {
  const doel = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const deel = doel?.closest('.hoofdstuk');
  if (!deel) return;
  deel.hidden = false;
  deel.open = true;
  doel.scrollIntoView({ block: 'start' });
}

document.getElementById('handleidingzoek').addEventListener('input', (e) => zoekNaar(e.target.value));
meer.addEventListener('click', () => {
  zichtbaar = hoofdstukken.map(naamVan);
  toonHoofdstukken();
});
addEventListener('hashchange', naarAnker);
// Op papier staat alles open.
addEventListener('beforeprint', () => { for (const d of main.querySelectorAll('details')) d.open = true; });
toonHoofdstukken();
naarAnker();
