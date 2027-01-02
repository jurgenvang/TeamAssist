// Een vraag, een tekstvak of een melding in de stijl van de app (0.93.0).
//
// Tot dan waren het de vensters van de browser. Die zeggen 'teamassist.clubassist.org
// zegt', hebben altijd dezelfde twee knoppen, en op een iPhone met de app op het
// beginscherm sluiten ze soms zonder iets te doen. Een <dialog> houdt de toetsen en de
// schermlezer vanzelf binnen, en Escape is annuleren.
//
// Kent de browser geen <dialog>, dan komt zijn eigen venster: een vraag valt nooit weg.

const kan = () => typeof HTMLDialogElement !== 'undefined';

function venster({ tekst, ja, nee = null, gevaar = false, veld = null, link = null, linknaam = '' }) {
  return new Promise((klaar) => {
    const d = document.createElement('dialog');
    d.className = 'vraagvak';
    d.id = 'vraagvak';
    const zinnen = document.createElement('div');
    zinnen.className = 'vraagtekst';
    zinnen.id = 'vraagtekst';
    d.setAttribute('aria-labelledby', 'vraagtekst');
    // Elke regel apart: zo vertaalt taal.js ze zoals de rest van het scherm.
    for (const regel of String(tekst ?? '').split('\n').filter((r) => r.trim())) {
      const p = document.createElement('p');
      p.textContent = regel;
      zinnen.append(p);
    }
    // Enkel https: het adres komt uit een instelling van de club.
    if (link && /^https:\/\//.test(link)) {
      const a = document.createElement('a');
      a.href = link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `${linknaam} ↗`;
      const p = document.createElement('p');
      p.append(a);
      zinnen.append(p);
    }
    d.append(zinnen);
    if (veld) {
      veld.setAttribute('aria-labelledby', 'vraagtekst');
      d.append(veld);
    }
    const knoppen = document.createElement('div');
    knoppen.className = 'vraagknoppen';
    const knop = (naam, waarde, klasse) => {
      const k = document.createElement('button');
      k.type = 'button';
      k.textContent = naam;
      k.dataset.antwoord = waarde;
      if (klasse) k.className = klasse;
      k.addEventListener('click', () => d.close(waarde));
      knoppen.append(k);
      return k;
    };
    const weg = nee && knop(nee, 'nee', 'stil');
    const doe = knop(ja, 'ja', gevaar ? 'gevaar' : '');
    d.append(knoppen);
    if (veld?.tagName === 'INPUT') veld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); d.close('ja'); } });
    d.addEventListener('close', () => { d.remove(); klaar(d.returnValue === 'ja'); });
    document.body.append(d);
    d.showModal();
    // Wat je niet meer terugkrijgt, mag een Enter te veel niet doen.
    (veld ?? (gevaar && weg ? weg : doe)).focus();
  });
}

/** Doorgaan of niet? `ja` zegt wat er gebeurt: 'Verwijderen' leest vlotter dan 'OK'. */
export const bevestig = async (tekst, { ja = 'Doorgaan', nee = 'Annuleren', gevaar = false } = {}) =>
  (kan() ? venster({ tekst, ja, nee, gevaar }) : globalThis.confirm(tekst));

/** Iets zeggen dat iemand gezien moet hebben, eventueel met een pagina waar het uitgelegd staat. */
export async function zeg(tekst, { link = null, linknaam = '' } = {}) {
  if (kan()) await venster({ tekst, ja: 'OK', link, linknaam });
  else globalThis.alert(link ? `${tekst}\n${link}` : tekst);
}

/** Een antwoord in woorden, of null als iemand annuleert. */
export async function vraagTekst(tekst, { standaard = '', ja = 'Bewaren', lang = false, max = 500 } = {}) {
  if (!kan()) return globalThis.prompt(tekst, standaard);
  const veld = document.createElement(lang ? 'textarea' : 'input');
  if (lang) veld.rows = 3;
  else veld.type = 'text';
  veld.maxLength = max;
  veld.value = standaard;
  return (await venster({ tekst, ja, nee: 'Annuleren', veld })) ? veld.value : null;
}

/** Eén uit een lijst van { id, naam }, of null. */
export async function vraagKeuze(tekst, lijst, { ja = 'Kiezen' } = {}) {
  if (!kan()) {
    const n = Number(globalThis.prompt(`${tekst}\n\n${lijst.map((x, i) => `${i + 1}. ${x.naam}`).join('\n')}`));
    return lijst[n - 1]?.id ?? null;
  }
  const veld = document.createElement('select');
  for (const x of lijst) {
    const o = document.createElement('option');
    o.value = x.id;
    o.textContent = x.naam;
    veld.append(o);
  }
  return (await venster({ tekst, ja, nee: 'Annuleren', veld })) ? veld.value : null;
}
