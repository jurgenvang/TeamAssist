// Beheer → Techniek → Backup (0.64.0).
//
// De gewone backup vraagt `techniek.beheren`, de volledige enkel met de rol BACKUP
// (data-recht in index.html; de server weigert het zelf ook).

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { MIN_WACHTWOORD, versleutel, isVersleuteld, leesBestand, ontleed, vergelijk, stukken } from '../backup.js';
import { bevestig } from '../vraag.js';

const PADEN = { club: '/api/admin/backup', volledig: '/api/admin/backup/volledig' };
const TEGELIJK = 4;

const NAMEN = {
  seizoenen: 'Seizoenen', teams: 'Ploegen', instellingen: 'Instellingen', zalen: 'Zalen', zaal_blokken: 'Zaalblokken',
  zaal_sluitingen: 'Sluitingen van een zaal', periodes: 'Vakanties en examens', trainingsreeksen: 'Trainingsreeksen', trainingen: 'Trainingen',
  wedstrijden: 'Wedstrijden', wedstrijd_toestand: 'Wedstrijden die niet doorgaan', officials_categorieen: 'Tarieven', officials_wedstrijd: 'Wedstrijden voor de officials',
  officials_volg_clubs: 'Gevolgde clubs', personen: 'Personen', accounts: 'Aanmeldingen', rollen: 'Rollen', team_spelers: 'Spelers in een ploeg',
  vervoer_autos: 'Vervoer', vervoer_passagiers: 'Wie meerijdt', vervoer_gezin: 'Vervoer in het gezin (tot 0.104.0)', gezinsritten: 'Vervoer in het gezin', gezinsgewoonten: 'Vervoer in het gezin, elke week (tot 0.110.0)', gezinsmomenten: 'Vervoer in het gezin, elke week', lidgeld_bedragen: 'Lidgeld per ploeg', lidgelden: 'Lidgeld per lid', lidgeld_betalingen: 'Betaald lidgeld', activiteiten: 'Activiteiten', activiteit_ploegen: 'Ploegen bij een activiteit', activiteit_antwoorden: 'Antwoorden op een activiteit',
  coach_tarieven: 'Tarieven van coaches', coach_vast: 'Vaste bedragen van coaches', coach_maanden: 'Afgesloten maanden van coaches', coach_vergoeding_regels: 'Vergoedingen van coaches',
  ouder_vragen: 'Vragen van ouders', reistijden: 'Rijtijden', standen: 'Rangschikkingen',
  ouder_kind: 'Ouders en kinderen', ouder_toestemming: 'Toestemmingen van ouders', aanwezigheden: 'Aanwezigheden', afwezigheden: 'Langere afwezigheden', berichten: 'Berichten',
  logboek: 'Logboek', mededelingen: 'Belangrijk nieuws', mededeling_gezien: 'Weggeklikt nieuws', push_abonnementen: 'Toestellen voor meldingen',
  wedstrijdselecties: 'Selecties', wedstrijdtaken: 'Wedstrijdtaken', officials_beschikbaarheid: 'Beschikbaarheden van officials',
  officials_aanduidingen: 'Aanduidingen', officials_mentor_beschikbaarheid: 'Beschikbaarheden van mentors', officials_mentors: 'Mentors bij een wedstrijd', officials_mentor_verwerkt: 'Verwerkte vergoedingen van mentors', officials_problemen: 'Gemelde problemen', officials_maanden: 'Afgesloten maanden',
  officials_vergoeding_regels: 'Vergoedingen', officials_vergoeding_verwerkt: 'Verwerkte vergoedingen', officials_voorkeuren: 'Voorkeuren van officials',
  officials_vbl_aanduidingen: 'Aanduidingen door de bond', officials_vbl_clubs: 'Clubs bij de bond', officials_volg_wedstrijden: 'Wedstrijden van gevolgde clubs',
  officials_vbl_lijsten: 'Woensdaglijsten', mijnclub_ploegen: 'Gevolgde ploegen', gewiste_personen: 'Gewiste personen',
};

const INSTELLINGNAMEN = {
  clubnaam: 'naam van de club', club_guid: 'clubnummer bij de bond', opkuis_vorig_seizoen: 'vorig seizoen opruimen', clubkleur_accent: 'kleur van knoppen',
  clubkleur_topbalk: 'kleur bovenaan', clublogo_url: 'logo', stille_periodes: 'stille periodes', forfait_aanduiding: 'aanduiding bij forfait',
  extern_namen: 'namen naar buiten', mail_afzender: 'afzender van de mails', bericht_omleidadres: 'testadres', facturatie_ontvangers: 'wie de verzamelstaat krijgt',
  coachvergoeding_ontvangers: 'wie het overzicht van de coaches krijgt',
};

async function haal(pad) {
  const uit = await api(pad);
  if (uit.status !== 200) throw new Error(uit.body?.fout);
  return uit.body;
}

/** Alles van één soort, tabel per tabel en blad per blad. */
async function haalAlles(soort, doel, vooruit) {
  const vorm = await haal(`${PADEN[soort]}?doel=${doel}`);
  const inhoud = {};
  const wachtrij = [...vorm.tabellen];
  let klaar = 0;
  const werker = async () => {
    for (let t = wachtrij.shift(); t; t = wachtrij.shift()) {
      const rijen = [];
      let na = 0;
      do {
        const blad = await haal(`${PADEN[soort]}/tabel?tabel=${encodeURIComponent(t.naam)}&na=${na}`);
        for (const r of blad.rijen) rijen.push(r);
        na = blad.volgende;
      } while (na);
      inhoud[t.naam] = rijen;
      klaar += 1;
      vooruit(`${klaar} van ${vorm.tabellen.length} onderdelen gelezen …`);
    }
  };
  await Promise.all(Array.from({ length: TEGELIJK }, werker));
  return { vorm, inhoud };
}

export function bewaarBestand(inhoud, naam) {
  const url = URL.createObjectURL(new Blob([inhoud], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = naam;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Eén knop tegelijk, en een fout in gewone taal bij de juiste melding. */
export async function bezigMet(knop, melding, doe) {
  knop.disabled = true;
  try {
    await doe((tekst) => toon(melding, tekst));
  } catch (e) {
    toon(melding, `Dat lukte niet: ${e.message}.`, true);
  } finally {
    knop.disabled = false;
  }
}

async function download(soort, meld) {
  const wachtwoord = el('backupwachtwoord').value;
  if (soort === 'volledig') {
    if (wachtwoord.length < MIN_WACHTWOORD) throw new Error(`kies een wachtwoord van minstens ${MIN_WACHTWOORD} tekens`);
    if (wachtwoord !== el('backupwachtwoord2').value) throw new Error('de twee wachtwoorden zijn niet gelijk');
  }
  const { vorm, inhoud } = await haalAlles(soort, 'download', meld);
  const { tabellen: _, blijft: __, ...kop } = vorm;
  const tekst = JSON.stringify({ ...kop, tabellen: inhoud });
  const datum = vorm.gemaakt.slice(0, 10);
  if (soort === 'club') {
    bewaarBestand(tekst, `teamassist-backup-${datum}.json`);
    return meld('Backup gedownload.');
  }
  meld('Versleutelen …');
  bewaarBestand(await versleutel(tekst, wachtwoord), `teamassist-volledig-${datum}.tabackup`);
  el('backupwachtwoord').value = '';
  el('backupwachtwoord2').value = '';
  return meld('Volledige backup gedownload. Bewaar het wachtwoord: zonder is het bestand onbruikbaar.');
}

let klaargezet = null;

export function vergelijkingHtml(backup, delen) {
  const som = (f) => delen.reduce((n, d) => n + f(d), 0);
  const kop = `<p>Backup van ${veilig(String(backup.gemaakt ?? '').slice(0, 10))}, ${backup.soort === 'volledig' ? 'met persoonsgegevens' : 'zonder persoonsgegevens'}.</p>`;
  if (!som((d) => d.nieuw.length + d.gewijzigd.length)) return `${kop}<p>Er is niets om terug te zetten: alles uit deze backup staat er nog.</p>`;
  const rijen = delen.map((d) => {
    const instellingen = d.naam === 'instellingen' && d.gewijzigd.length ? `<br><span class="klein">${d.gewijzigd.map((r) => veilig(INSTELLINGNAMEN[r.sleutel] ?? r.sleutel)).join(', ')}</span>` : '';
    return `<tr><td>${veilig(NAMEN[d.naam] ?? d.naam)}${instellingen}</td><td>${d.nieuw.length || ''}</td><td>${d.gewijzigd.length || ''}</td><td>${d.over || ''}</td></tr>`;
  }).join('');
  return `${kop}<table><thead><tr><th>Onderdeel</th><th>Komt terug</th><th>Oude waarde</th><th>Niet</th></tr></thead><tbody>${rijen}</tbody></table>` +
    '<p class="klein">„Niet”: hoort bij iemand die gewist is of die er nog is, of past niet meer. Wat na de backup is toegevoegd, blijft staan. Niemand krijgt een bericht.</p>';
}

function wisVergelijking() {
  klaargezet = null;
  el('backupvergelijking').innerHTML = '';
  el('backupterug').hidden = true;
}

async function bekijk(meld) {
  wisVergelijking();
  const bestand = el('backupbestand').files[0];
  if (!bestand) throw new Error('kies eerst een bestand');
  const bytes = new Uint8Array(await bestand.arrayBuffer());
  const wachtwoord = el('backupontgrendel').value;
  if (isVersleuteld(bytes) && !wachtwoord) throw new Error('vul het wachtwoord van deze backup in');
  meld('Lezen …');
  await toonVergelijking(ontleed(await leesBestand(bytes, wachtwoord)), meld);
  meld('Er is nog niets gewijzigd.');
}

/** Ook voor een nacht uit de opslag (nachtbackup.js). */
export async function toonVergelijking(backup, meld) {
  wisVergelijking();
  const { vorm, inhoud } = await haalAlles(backup.soort, 'terugzetten', meld);
  const delen = vergelijk(vorm, inhoud, backup.tabellen, backup.gewist ?? []);
  klaargezet = { soort: backup.soort, werk: stukken(delen) };
  el('backupvergelijking').innerHTML = vergelijkingHtml(backup, delen);
  el('backupterug').hidden = !klaargezet.werk.length;
}

async function zetTerug(meld) {
  const { soort, werk } = klaargezet;
  if (!(await bevestig('Deze backup terugzetten? Wat bij „Oude waarde” staat, wordt overschreven.', { ja: 'Terugzetten', gevaar: true }))) return;
  let gedaan = 0;
  for (const [i, stuk] of werk.entries()) {
    meld(`${i + 1} van ${werk.length} …`);
    const uit = await api(`${PADEN[soort]}/terugzetten`, 'POST', stuk);
    // Opnieuw beginnen kan altijd: wat er al staat, telt dan niet meer mee.
    if (uit.status !== 200) throw new Error(`${gedaan} teruggezet, daarna: ${uit.body?.fout}. Bekijk opnieuw om verder te gaan`);
    gedaan += uit.body.gedaan;
  }
  wisVergelijking();
  meld(`Klaar: ${gedaan} teruggezet. Herlaad de app om alles te zien.`);
}

export function koppelBackup() {
  el('backupdownload').addEventListener('click', (e) => bezigMet(e.currentTarget, 'backupmelding', (m) => download('club', m)));
  el('backupvolledig').addEventListener('click', (e) => bezigMet(e.currentTarget, 'backupvolledigmelding', (m) => download('volledig', m)));
  el('backupbestand').addEventListener('change', async () => {
    wisVergelijking();
    const bestand = el('backupbestand').files[0];
    el('backupontgrendelveld').hidden = !bestand || !isVersleuteld(new Uint8Array(await bestand.slice(0, 1000).arrayBuffer()));
  });
  el('backupbekijk').addEventListener('click', (e) => bezigMet(e.currentTarget, 'backupterugmelding', bekijk));
  el('backupterug').addEventListener('click', (e) => bezigMet(e.currentTarget, 'backupterugmelding', zetTerug));
}
