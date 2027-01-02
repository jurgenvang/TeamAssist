// Wat er in een backup zit, en hoe een tabel terugkomt (0.64.0).
//
// Twee soorten. 'club' bevat geen persoonsgegevens en vraagt `techniek.beheren`;
// 'volledig' bevat alles en vraagt de rol BACKUP.
//
// De lijst hieronder zegt wat er WEL in een clubbackup mag. Een nieuwe tabel of
// kolom zit er dus niet vanzelf in: vergeten kost hooguit een gegeven dat
// ontbreekt, nooit een gegeven dat lekt. backup.test.mjs dwingt af dat over elke
// tabel en kolom beslist is. De volledige backup heeft geen lijst: die leest de
// tabellen uit de databank zelf.

/** Kolommen in een clubtabel die niet mee mogen, met de reden. */
export const CLUBTABELLEN = {
  seizoenen: {},
  teams: {},
  instellingen: {},
  zalen: {},
  zaal_blokken: {},
  zaal_sluitingen: {},
  reistijden: {},
  activiteiten: { uitleg: 'vrije tekst, daar kan een naam in staan', plaats: 'soms bij iemand thuis', prijs: 'vrije tekst', gemaakt_door: 'een persoon' },
  activiteit_ploegen: {},
  coach_tarieven: {},
  lidgeld_bedragen: {},
  periodes: {},
  trainingsreeksen: {},
  trainingsplannen: {},
  trainingen: { opmerking: 'vrije tekst, daar kan een naam in staan' },
  wedstrijden: {},
  wedstrijd_toestand: {},
  officials_categorieen: {},
  officials_wedstrijd: { off_namen: 'namen van scheidsrechters', refs_bevestigd_door: 'een persoon' },
  officials_volg_clubs: { toegevoegd_door: 'een persoon' },
};

/** Tabellen die enkel in de volledige backup zitten, met de reden. */
export const ENKEL_VOLLEDIG = {
  mail_teller: 'geen nut na een herstel', mail_wachtrij: 'berichten aan personen',
  personen: 'personen', accounts: 'personen', aanmeldingen_wachtrij: 'e-mailadressen', gewiste_personen: 'nummers van personen',
  rollen: 'wie wat mag', team_spelers: 'wie waar speelt', ouder_kind: 'gezinnen', ouder_toestemming: 'gezinnen',
  logboek: 'namen in de tekst', berichten: 'berichten aan personen', push_abonnementen: 'toestellen', mededelingen: 'vrije tekst',
  mededeling_gezien: 'personen', aanwezigheden: 'personen', afwezigheden: 'personen', wedstrijdselecties: 'personen', wedstrijdtaken: 'personen',
  taak_runs: 'geen nut na een herstel', officials_beschikbaarheid: 'personen', officials_aanduidingen: 'personen',
  officials_problemen: 'personen', officials_maanden: 'adressen en personen', officials_vergoeding_regels: 'vergoedingen van personen',
  officials_mentor_beschikbaarheid: 'personen', officials_mentors: 'personen', officials_mentor_verwerkt: 'vergoedingen van personen',
  officials_vergoeding_verwerkt: 'vergoedingen van personen', officials_voorkeuren: 'personen', officials_vbl_clubs: 'komt vanzelf terug',
  officials_vbl_aanduidingen: 'personen', mijnclub_ploegen: 'personen', officials_volg_wedstrijden: 'namen van scheidsrechters, en komt vanzelf terug',
  officials_vbl_lijsten: 'namen van scheidsrechters', vervoer_autos: 'personen', vervoer_passagiers: 'personen', vervoer_gezin: 'personen', gezinsritten: 'gezinnen', gezinsgewoonten: 'gezinnen', gezinsstandaard: 'gezinnen', gezinsbussen: 'gezinnen', gezinsmomenten: 'gezinnen', gezinsmomentbussen: 'gezinnen', activiteit_antwoorden: 'personen',
  standen: 'komt vanzelf terug', zaal_botsingen: 'komt vanzelf terug', mail_problemen: 'e-mailadressen', coach_vast: 'vergoedingen van personen',
  coach_maanden: 'een persoon', coach_vergoeding_regels: 'vergoedingen van personen', ouder_vragen: 'gezinnen', app_meldingen: 'vrije tekst, en van wie ze komt',
  activiteit_notas: 'vrije tekst', ploegberichten: 'vrije tekst, en van wie ze komt', indeling_ploegen: 'hoort bij de indeling', indeling_spelers: 'wie waar gaat spelen',
  lidgelden: 'wat iemand moet betalen', lidgeld_betalingen: 'wat iemand betaalde', contactbewijzen: 'adressen en nummers van personen',
  blijfvragen: 'hoort bij de antwoorden', blijfantwoorden: 'wie blijft en wie stopt',
};

/**
 * Tabellen die nergens in zitten, ook niet in de volledige backup (0.73.0). Een
 * bestand dat iemand bewaart, is geen plaats voor een wachtwoord, ook niet als
 * het versleuteld is. Per tabel de reden.
 */
export const NOOIT_IN_BACKUP = { bond_accounts: 'wachtwoorden bij Basketbal Vlaanderen', bond_controles: 'maakt de app elke dag opnieuw',
  te_wissen_accounts: 'accounts die weg moeten', ledenbestand_invoer: 'oude gegevens van leden, hoogstens dertig dagen',
  sessies: 'waarmee iemand aangemeld is', aanmeldcodes: 'codes die een half uur gelden', gsmcodes: 'codes die een half uur gelden',
  clubvragen: 'vrije tekst, en van wie ze komt', passkeys: 'waarmee iemand zich aanmeldt', passkey_uitdagingen: 'getallen die vijf minuten gelden' };

/** Instellingen in een clubbackup. Adressen van personen staan er niet bij. */
export const CLUBINSTELLINGEN = [
  'clubnaam', 'club_guid', 'bericht_modus', 'mail_daggrens', 'mail_dienst', 'bond_account', 'opkuis_vorig_seizoen', 'vertrekplaats', 'officials_automatisch', 'clubkleur_accent', 'clubkleur_topbalk',
  'clublogo_url', 'testrol_toegelaten', 'stille_periodes', 'forfait_aanduiding', 'extern_namen', 'modules_uit', 'website_kalender', 'eigen_documenten', 'standaardtaal', 'lidkaart_tonen', 'sms_dienst', 'sms_account', 'sms_per_dag',
  'aansluiten_adres',
];

// Deze keren enkel terug als ze ontbreken. Anders zet een oude backup ongemerkt
// de berichten aan de leden weer aan, of een module die de club net uitzette.
export const INSTELLING_BLIJFT = ['bericht_modus', 'officials_automatisch', 'testrol_toegelaten', 'modules_uit', 'nachtbackup_sleutel', 'nachtbackup_stand',
  // De rekening voor het lidgeld zit in geen enkele clubbackup, en een volledige zet geen oude terug (0.104.0).
  'lidgeld_aan', 'lidgeld_rekening', 'lidgeld_begunstigde'];

// Wat de club zelf instelt, neemt de waarde van de backup over. Al de rest
// vult enkel aan wat weg is. Wedstrijden horen bij die rest: de bond weet het
// beter, en een oude datum terugzetten zou bij de volgende ronde iedereen een
// bericht over een wijziging sturen. Personen ook: wie zijn adres verbeterde,
// krijgt het oude niet terug.
export const BIJWERKEN = [
  'teams', 'instellingen', 'zalen', 'zaal_blokken', 'zaal_sluitingen', 'periodes', 'trainingsreeksen', 'trainingen', 'officials_categorieen',
  'coach_tarieven', 'lidgeld_bedragen', 'activiteiten',
];

// Nooit teruggezet: een aanmeldpoging, een afgelopen taak of een mail die toen
// wachtte, heeft dan geen zin.
export const NOOIT_TERUG = ['aanmeldingen_wachtrij', 'taak_runs', 'mail_teller', 'mail_wachtrij', 'mail_problemen'];

/** De tabellen van de databank zelf, zonder die van SQLite en D1, en zonder wat nooit mee mag. */
export async function alleTabellen(db) {
  // D1 zet zelf een tabel `_cf_KV` in sqlite_master, maar weigert elke lezing
  // ervan. Tot 0.30.1 liet die ene tabel de hele backup mislukken.
  const rijen = await db
    .prepare(
      `SELECT name FROM sqlite_master
        WHERE type = 'table' AND substr(name, 1, 7) <> 'sqlite_' AND substr(name, 1, 4) <> '_cf_'`
    )
    .all();
  return (rijen.results ?? []).map((r) => r.name).filter((n) => !Object.hasOwn(NOOIT_IN_BACKUP, n));
}

/** Wie waarnaar verwijst eerst, zodat een rij nooit voor haar ouder komt. */
function opVolgorde(tabellen) {
  const perNaam = new Map(tabellen.map((t) => [t.naam, t]));
  const uit = [];
  const gezien = new Set();
  const bezoek = (t) => {
    if (gezien.has(t.naam)) return;
    gezien.add(t.naam);
    for (const o of t.ouders) if (perNaam.has(o.tabel)) bezoek(perNaam.get(o.tabel));
    uit.push(t);
  };
  tabellen.forEach(bezoek);
  return uit;
}

/**
 * De vorm van elke tabel, uit de databank zelf: kolommen, sleutel, unieke
 * indexen en verwijzingen. Tabelnamen kunnen in SQL niet gebonden worden; deze
 * komen altijd uit sqlite_master, nooit uit een verzoek.
 */
export async function structuur(db, soort) {
  const namen = (await alleTabellen(db)).filter((n) => soort === 'volledig' || Object.hasOwn(CLUBTABELLEN, n));
  const rijen = async (opdrachten) => (opdrachten.length ? (await Promise.all(opdrachten.map((o) => db.prepare(o).all()))).map((r) => r.results ?? []) : []);
  const [kolommen, verwijzingen, indexen] = await Promise.all([
    rijen(namen.map((n) => `PRAGMA table_info("${n}")`)),
    rijen(namen.map((n) => `PRAGMA foreign_key_list("${n}")`)),
    rijen(namen.map((n) => `PRAGMA index_list("${n}")`)),
  ]);
  // Een index met een voorwaarde of een uitdrukking valt weg: daarvoor zorgt
  // ON CONFLICT DO NOTHING bij het schrijven.
  const uniek = indexen.flatMap((lijst, i) => lijst.filter((x) => x.unique && !x.partial && x.origin !== 'pk').map((x) => ({ i, naam: x.name })));
  const delen = await rijen(uniek.map((u) => `PRAGMA index_info("${u.naam}")`));

  return opVolgorde(
    namen.map((naam, i) => {
      const weg = soort === 'club' ? CLUBTABELLEN[naam] : {};
      const ouders = new Map();
      for (const v of verwijzingen[i]) {
        if (!ouders.has(v.id)) ouders.set(v.id, { tabel: v.table, van: [], naar: [] });
        ouders.get(v.id).van.push(v.from);
        ouders.get(v.id).naar.push(v.to);
      }
      return {
        naam,
        kolommen: kolommen[i].map((k) => k.name).filter((k) => !Object.hasOwn(weg, k)),
        verplicht: kolommen[i].filter((k) => k.notnull && !Object.hasOwn(weg, k.name)).map((k) => k.name),
        sleutel: kolommen[i].filter((k) => k.pk).sort((a, b) => a.pk - b.pk).map((k) => k.name),
        uniek: uniek.map((u, j) => (u.i === i ? delen[j].map((d) => d.name) : null)).filter((u) => u && u.every(Boolean)),
        ouders: [...ouders.values()],
        bijwerken: BIJWERKEN.includes(naam),
        terug: !NOOIT_TERUG.includes(naam),
      };
    })
  );
}
