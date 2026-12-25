// Eigen wedstrijden (0.52.0, uit YOAssist): oefenwedstrijden en toernooien die
// niet in de kalender van de bond staan.
//
// Zuivere functies: het formulier en het CSV-bestand gaan door dezelfde
// beoordeling, zodat ze exact dezelfde regels volgen.

// Een eigen wedstrijd heeft geen GUID van de bond. Het voorvoegsel is dat van
// YOAssist, zodat ook wat daaruit gemigreerd wordt herkend wordt.
export const EIGEN_GUID = 'HAND-';
export const VOORBEELD_TEGENSTANDER = 'Naam van de tegenstander';
export const KOLOMMEN = ['ploeg', 'datum', 'uur', 'thuis', 'tegenstander', 'zaal'];

/** 'jjjj-mm-dd' of 'dd-mm-jjjj' / 'dd/mm/jjjj' (wat Excel ervan maakt) → 'jjjj-mm-dd', of null. */
export function leesDatum(waarde) {
  const s = String(waarde ?? '').trim();
  const be = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  const iso = be ? `${be[3]}-${be[2].padStart(2, '0')}-${be[1].padStart(2, '0')}` : s;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  // 31 februari heeft de juiste vorm, maar bestaat niet.
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

/** '9:30', '09.30', '9u30' of '09:30:00' → '09:30', of null. */
export function leesUur(waarde) {
  const m = /^(\d{1,2})[:.hu](\d{2})(?::\d{2})?$/i.exec(String(waarde ?? '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function leesThuis(waarde) {
  if (typeof waarde === 'boolean') return waarde;
  const s = String(waarde ?? '').trim().toLowerCase();
  if (['thuis', 'ja', '1'].includes(s)) return true;
  if (['uit', 'nee', '0'].includes(s)) return false;
  return null;
}

// Zonder witruimte en hoofdletters: 'U12A' is 'U12 A' (zie reeksensjabloonplan.js).
const sleutelVan = (naam) => String(naam ?? '').toLowerCase().replace(/\s+/g, '');

/** Zoekt een ploeg op GUID, korte naam of volledige naam. */
export function ploegZoeker(ploegen) {
  const op = new Map();
  for (const veld of ['naam', 'naam_kort', 'guid']) {
    for (const p of ploegen) if (p[veld]) op.set(sleutelVan(p[veld]), p);
  }
  return (naam) => op.get(sleutelVan(naam)) ?? null;
}

/**
 * Wanneer, tegen wie en waar: wat bij toevoegen én wijzigen ingevuld wordt.
 * @returns {{fout: string} | {moment: {datum, begin, tegenstander, locatie_tekst}}}
 */
export function beoordeelMoment(ruw, seizoen) {
  const datum = leesDatum(ruw.datum);
  if (!datum) return { fout: 'de datum is niet leesbaar (jjjj-mm-dd of dd-mm-jjjj)' };
  // Een tikfout in het jaar zou de wedstrijd in geen enkele lijst tonen.
  const jaar = Number(seizoen.slice(0, 4));
  if (datum < `${jaar}-07-01` || datum > `${jaar + 1}-06-30`) return { fout: `${datum} valt niet in het seizoen ${seizoen}` };
  const begin = leesUur(ruw.uur);
  if (!begin) return { fout: 'het uur is niet leesbaar (uu:mm)' };
  const tegenstander = String(ruw.tegenstander ?? '').trim().slice(0, 100);
  if (!tegenstander) return { fout: 'de tegenstander (of de naam van het toernooi) ontbreekt' };
  return { moment: { datum, begin, tegenstander, locatie_tekst: String(ruw.zaal ?? '').trim().slice(0, 100) || null } };
}

/** Eén nieuwe wedstrijd. `zoek` komt van ploegZoeker(). */
export function beoordeel(ruw, zoek, seizoen) {
  const ploeg = zoek(ruw.ploeg);
  if (!ploeg) return { fout: `de ploeg '${String(ruw.ploeg ?? '').trim()}' is niet gekend` };
  const thuis = leesThuis(ruw.thuis);
  if (thuis === null) return { fout: "vul bij thuis 'thuis' of 'uit' in" };
  // Van een ploeg die enkel officials krijgt, volgt TeamAssist geen
  // uitwedstrijden: niemand zou ze zien.
  if (!thuis && !ploeg.gevolgd) return { fout: `${ploeg.naam_kort || ploeg.naam} wordt niet gevolgd; enkel een thuiswedstrijd kan` };
  const m = beoordeelMoment(ruw, seizoen);
  if (m.fout) return m;
  return { wedstrijd: { team_guid: ploeg.guid, ploeg: ploeg.naam_kort || ploeg.naam, thuis, ...m.moment } };
}

/** Een ploeg speelt geen twee wedstrijden tegelijk: dat is de sleutel tegen dubbels. */
export const momentSleutel = (w) => `${w.team_guid}|${w.datum}|${w.begin}`;

/**
 * Het plan van een CSV-bestand. Een fout in één rij houdt de andere niet tegen.
 * @param {object[]} rijen      csvLezen()
 * @param {object[]} bestaand   {team_guid, datum, begin, bron} van dit seizoen
 */
export function maakPlan(rijen, ploegen, bestaand, seizoen) {
  const zoek = ploegZoeker(ploegen);
  const bezet = new Map(bestaand.map((w) => [momentSleutel(w), w.bron]));
  const plan = { nieuw: [], bestaat: [], rijfouten: [] };
  rijen.forEach((rij, i) => {
    const regel = i + 2;
    if (rij.tegenstander === VOORBEELD_TEGENSTANDER) return; // de voorbeeldrij uit het sjabloon
    const b = beoordeel(rij, zoek, seizoen);
    if (b.fout) {
      plan.rijfouten.push({ regel, reden: b.fout });
      return;
    }
    const s = momentSleutel(b.wedstrijd);
    if (bezet.has(s)) plan.bestaat.push({ regel, ...b.wedstrijd, bron: bezet.get(s) });
    else {
      plan.nieuw.push({ regel, ...b.wedstrijd });
      bezet.set(s, 'handmatig');
    }
  });
  return plan;
}
