// Lidgeld (C64 tot C67, 0.104.0): rekenen, de mededeling, het rekeningnummer en de QR-code.
//
// De app is geen boekhouding. Ze weet enkel hoeveel iemand moet betalen en wat er binnenkwam.

import { isMinderjarig } from './namens.js';

/** Wie de bond uit de ploeg haalde, blijft in de tabel staan maar betaalt er niet meer voor. */
const IN_DE_PLOEG = `(ts.bij_bond = 1 OR ts.bron = 'club')`;

// Zo herkent een penningmeester ook met het blote oog dat een mededeling van de app komt.
const BEGIN = 7100000000;
export const HOOGSTE_CENT = 1000000;
export const isCent = (n) => Number.isInteger(n) && n >= 0 && n <= HOOGSTE_CENT;

/**
 * De Belgische gestructureerde mededeling van een lidgeld: tien cijfers en een controlegetal,
 * het getal modulo 97 (en 97 als dat 0 is). Ze volgt uit het nummer, dus ze wijzigt nooit.
 */
export function mededeling(id) {
  const getal = BEGIN + id;
  const c = `${getal}${String(getal % 97 || 97).padStart(2, '0')}`;
  return `+++${c.slice(0, 3)}/${c.slice(3, 7)}/${c.slice(7)}+++`;
}

/** Een rekeningnummer zonder spaties en in hoofdletters. */
export const ibanKaal = (tekst) => String(tekst ?? '').replace(/[\s.-]/g, '').toUpperCase();
export const ibanMooi = (iban) => ibanKaal(iban).replace(/(.{4})(?=.)/g, '$1 ');

/** Klopt het controlegetal (modulo 97)? Een Belgisch nummer telt zestien tekens. */
export function ibanKlopt(tekst) {
  const iban = ibanKaal(tekst);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (iban.startsWith('BE') && iban.length !== 16)) return false;
  let rest = 0;
  for (const t of iban.slice(4) + iban.slice(0, 4)) for (const c of String(parseInt(t, 36))) rest = (rest * 10 + Number(c)) % 97;
  return rest === 1;
}

/**
 * De inhoud van de QR-code volgens de Europese standaard (EPC069-12), met de mededeling in het
 * gestructureerde veld. De BIC mag sinds versie 002 leeg blijven.
 */
export function epcTekst({ begunstigde, iban, cent, mededeling: m }) {
  const euro = `EUR${Math.floor(cent / 100)}.${String(cent % 100).padStart(2, '0')}`;
  return ['BCD', '002', '1', 'SCT', '', begunstigde.replace(/\s+/g, ' ').trim().slice(0, 70), ibanKaal(iban), euro, '', m].join('\n');
}

/** `bedrag` is null als er voor die ploeg nog niets ingesteld is. */
export function statusVan(bedrag, betaald) {
  if (bedrag === null) return 'geen';
  if (betaald > bedrag) return 'teveel';
  if (bedrag === 0) return 'niets';
  if (betaald === 0) return 'open';
  return betaald < bedrag ? 'deels' : 'betaald';
}

/** Mag dit lid zijn eigen lidgeld zien? Enkel wie zeker achttien is: een onbekende geboortedatum telt als minderjarig. */
export const zietHetZelf = (persoon) => !isMinderjarig(persoon?.geboortedatum);

const alle = async (vraag) => (await vraag.all()).results ?? [];

/**
 * Elk lid van een ploeg met een bedrag krijgt een rij, en daarmee zijn mededeling. Wie er al een
 * heeft, houdt ze. Dit gebeurt bij het openen van een scherm: zo is er geen taak nodig voor wie
 * halfweg het seizoen bij een ploeg komt.
 * @param {string[]|null} ids  enkel deze personen, of iedereen
 */
export async function zorgVoorRijen(db, seizoen, ids = null) {
  await db.prepare(
    `INSERT INTO lidgelden (persoon_id, seizoen)
     SELECT DISTINCT ts.persoon_id, ts.seizoen
       FROM team_spelers ts
       JOIN lidgeld_bedragen b ON b.seizoen = ts.seizoen AND b.team_guid = ts.team_guid
       JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND (?2 IS NOT NULL OR p.is_testpersoon = 0)
      WHERE ts.seizoen = ?1 AND ${IN_DE_PLOEG} AND (?2 IS NULL OR ts.persoon_id IN (SELECT value FROM json_each(?2)))
        AND NOT EXISTS (SELECT 1 FROM lidgelden l WHERE l.persoon_id = ts.persoon_id AND l.seizoen = ts.seizoen)`
  ).bind(seizoen, ids && JSON.stringify(ids)).run();
}

/** Elk lidgeld van een seizoen, met wat er te betalen is en wat er al binnenkwam. */
export async function lidgelden(db, seizoen, ids = null) {
  const lijst = ids && JSON.stringify(ids);
  const [leden, betalingen] = await Promise.all([
    alle(db.prepare(
      `SELECT l.id, p.id AS persoon_id, trim(coalesce(p.voornaam, '') || ' ' || coalesce(p.achternaam, '')) AS naam, p.voornaam, p.achternaam, p.geboortedatum,
              l.eigen_bedrag_cent, x.ploegen, x.cent AS ploeg_cent,
              EXISTS (SELECT 1 FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 WHERE ok.kind_id = p.id) AS heeft_ouder
         FROM lidgelden l
         JOIN personen p ON p.id = l.persoon_id AND p.actief = 1 AND (?2 IS NOT NULL OR p.is_testpersoon = 0)
         LEFT JOIN (SELECT ts.persoon_id, max(b.bedrag_cent) AS cent, group_concat(coalesce(t.naam_kort, t.naam), ', ') AS ploegen
                      FROM team_spelers ts JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
                      LEFT JOIN lidgeld_bedragen b ON b.seizoen = ts.seizoen AND b.team_guid = ts.team_guid
                     WHERE ts.seizoen = ?1 AND ${IN_DE_PLOEG} GROUP BY ts.persoon_id) x ON x.persoon_id = p.id
        WHERE l.seizoen = ?1 AND (?2 IS NULL OR p.id IN (SELECT value FROM json_each(?2)))
        ORDER BY p.achternaam COLLATE NOCASE, p.voornaam COLLATE NOCASE`
    ).bind(seizoen, lijst)),
    alle(db.prepare(
      `SELECT b.id, b.lidgeld_id, b.bedrag_cent AS cent, b.datum, b.bron, b.kenmerk
         FROM lidgeld_betalingen b JOIN lidgelden l ON l.id = b.lidgeld_id
        WHERE l.seizoen = ?1 AND (?2 IS NULL OR l.persoon_id IN (SELECT value FROM json_each(?2))) ORDER BY b.datum, b.id`
    ).bind(seizoen, lijst)),
  ]);
  const per = Map.groupBy ? Map.groupBy(betalingen, (b) => b.lidgeld_id) : betalingen.reduce((m, b) => m.set(b.lidgeld_id, [...(m.get(b.lidgeld_id) ?? []), b]), new Map());
  return leden
    .map(({ eigen_bedrag_cent: eigen, ploeg_cent: ploeg, ...l }) => {
      const van = per.get(l.id) ?? [];
      const bedrag = eigen ?? ploeg ?? null;
      const betaald = van.reduce((som, b) => som + b.cent, 0);
      return { ...l, bedrag_cent: bedrag, eigen: eigen !== null, betaald_cent: betaald, status: statusVan(bedrag, betaald), mededeling: mededeling(l.id), betalingen: van };
    })
    // Weg uit de ploeg en niets betaald: dan is er niets om op te volgen.
    .filter((l) => l.bedrag_cent !== null || l.betaald_cent);
}
