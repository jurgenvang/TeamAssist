// Een persoon aanpassen, met de bron-vlag correct bijgewerkt.
//
// Zowel het detailscherm (src/routes/admin/persoon.js) als het sjabloon
// (src/routes/admin/sjabloon.js) moeten hier hetzelfde in doen: enkel wat
// werkelijk verandert, zet de bijhorende bron op 'club'. Vandaar deze functie
// op één plaats — twee kopieën van deze logica zouden vroeg of laat
// uiteenlopen.

import { geldigeTaal } from '../../public/js/vertaal.js';
import { maakGelijk } from '../../public/js/contact.js';

// Wat aangepast mag worden, en welke bron-vlag daarbij hoort. Velden die de
// bond levert en die de club niet hoort te wijzigen — de relatie-GUID, het
// lidnummer, de naam zoals de bond ze geeft — staan hier bewust niet in.
export const AANPASBAAR = {
  voornaam: { bron: 'naam_bron' },
  achternaam: { bron: 'naam_bron' },
  geboortedatum: { bron: 'geboortedatum_bron' },
  email: {},
  tel_vast: {},
  tel_gsm: {},
  gsm_delen: {},
  taal: {},
  straat: {},
  nummer: {},
  bus: {},
  postcode: {},
  gemeente: {},
};

export function schoon(waarde) {
  if (waarde === null || waarde === undefined) return null;
  const tekst = String(waarde).trim();
  return tekst === '' ? null : tekst;
}

/**
 * De aangeboden velden in de vorm waarin ze bewaard worden, met wat er niet aan
 * klopt. Elke weg naar `personen` gaat hierdoor: anders vergelijkt het sjabloon
 * '0470123456' met '+32 470 12 34 56' en lijkt iedereen gewijzigd.
 *
 * Het adres in kleine letters: zo staat het ook in het token, en met een
 * hoofdletter erin raakte die persoon niet binnen.
 */
export function klaarmaken(aangeboden, bestaand = {}) {
  const { velden, fouten } = maakGelijk(aangeboden, bestaand);
  if (velden.email) velden.email = velden.email.toLowerCase();
  return { velden, fouten: [...controleer(velden), ...fouten.map((f) => f.tekst)] };
}

export function controleer(velden) {
  const fouten = [];

  if (Object.hasOwn(velden, 'geboortedatum') && velden.geboortedatum !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(velden.geboortedatum)) {
      fouten.push('geboortedatum moet jjjj-mm-dd zijn');
    } else {
      const d = new Date(`${velden.geboortedatum}T00:00:00Z`);
      if (Number.isNaN(d.getTime()) || !velden.geboortedatum.endsWith(String(d.getUTCDate()).padStart(2, '0'))) {
        fouten.push('die geboortedatum bestaat niet');
      }
    }
  }

  if (Object.hasOwn(velden, 'email') && velden.email !== null) {
    if (!velden.email.includes('@') || /\s/.test(velden.email)) {
      fouten.push('dat is geen e-mailadres');
    }
  }

  if (Object.hasOwn(velden, 'gsm_delen') && !['begeleiding', 'team'].includes(velden.gsm_delen)) {
    fouten.push("gsm_delen moet 'begeleiding' of 'team' zijn");
  }

  if (Object.hasOwn(velden, 'taal') && !geldigeTaal(velden.taal)) fouten.push('die taal bestaat niet');

  if (Object.hasOwn(velden, 'achternaam') && velden.achternaam === null) {
    fouten.push('een achternaam is verplicht');
  }

  return fouten;
}

/**
 * Berekent welke velden werkelijk veranderen ten opzichte van wat er staat,
 * en welke bron-vlaggen daarbij op 'club' moeten. Doet zelf niets aan de
 * databank — dat maakt deze functie zonder databank te testen, en laat de
 * aanroeper beslissen wat er met een droogloop gebeurt.
 *
 * @param {object} bestaand   de huidige rij uit personen
 * @param {object} velden     enkel de sleutels uit AANPASBAAR die aangeboden worden
 */
export function berekenWijziging(bestaand, velden) {
  const gewijzigd = Object.entries(velden).filter(
    ([veld, waarde]) => (bestaand[veld] ?? null) !== waarde
  );
  const bronnen = new Set();
  for (const [veld] of gewijzigd) {
    const bron = AANPASBAAR[veld]?.bron;
    if (bron) bronnen.add(bron);
  }
  return { gewijzigd, bronnen: [...bronnen] };
}

/** Wie op dat adres de mail kreeg, zei dat hij deze persoon niet is (S104, 0.108.0). */
export const GEWEIGERD = 'dat adres is niet van deze persoon, zei wie de mail kreeg. Wil je het toch, zet het dan op de fiche';

export const ENIGE_BEHEERDER =
  'dit is de enige beheerder: geef eerst iemand anders de rol ADMIN, anders sluit een tikfout iedereen buiten';

/** De id van de ADMIN als er maar één is die kan aanmelden, anders null. */
export async function enigeBeheerder(db) {
  const r = await db
    .prepare(
      `SELECT p.id FROM rollen r JOIN personen p ON p.id = r.persoon_id
        WHERE r.rol = 'ADMIN' AND p.actief = 1 AND p.is_testpersoon = 0 AND p.email IS NOT NULL`
    )
    .all();
  const ids = new Set((r.results ?? []).map((x) => x.id));
  return ids.size === 1 ? [...ids][0] : null;
}

/**
 * Voert de wijziging effectief door. Enkel wat werkelijk verandert, komt in
 * de UPDATE terecht — een aanroeper die alle velden aanbiedt zonder dat ze
 * veranderen, zou anders elke bron-vlag op 'club' zetten en de synchronisatie
 * voor die persoon voorgoed uitschakelen.
 *
 * `bewezen`: het nieuwe adres is al bevestigd met een code (mijngegevens.js).
 * Een tikfout kan dan niet meer, dus ook de enige beheerder mag.
 * `uitBestand`: niemand keek naar dit ene adres, dus wat iemand weigerde (0.108.0), komt er zo niet terug.
 */
export async function pasPersoonAan(db, id, aangeboden, { bewezen = false, uitBestand = false } = {}) {
  const bestaand = await db.prepare(`SELECT * FROM personen WHERE id = ?`).bind(id).first();
  if (!bestaand) return { fout: 'bestaat niet' };

  const { velden, fouten } = klaarmaken(aangeboden, bestaand);
  if (fouten.length) return { fout: fouten.join('; ') };

  const { gewijzigd, bronnen } = berekenWijziging(bestaand, velden);
  if (!gewijzigd.length) return { gewijzigd: [] };

  // Een nieuw adres sluit het oude meteen af (identiteit.js). Een tikfout bij de
  // enige beheerder zou de club dus buitensluiten.
  const nieuwAdres = Object.hasOwn(velden, 'email') && velden.email !== String(bestaand.email ?? '').toLowerCase();
  if (!bewezen && nieuwAdres && bestaand.email && (await enigeBeheerder(db)) === id) {
    return { fout: ENIGE_BEHEERDER };
  }

  if (uitBestand && nieuwAdres && velden.email && (await db.prepare(`SELECT 1 AS ja FROM contactbewijzen WHERE persoon_id = ? AND soort = 'email' AND stand = 'nee' AND waarde = ?`).bind(id, velden.email).first())) {
    return { fout: GEWEIGERD };
  }

  const stukken = gewijzigd.map(([veld]) => `${veld} = ?`);
  const waarden = gewijzigd.map(([, waarde]) => waarde);
  for (const bron of bronnen) stukken.push(`${bron} = 'club'`);
  stukken.push(`gewijzigd = datetime('now')`);

  try {
    await db
      .prepare(`UPDATE personen SET ${stukken.join(', ')} WHERE id = ?`)
      .bind(...waarden, id)
      .run();
  } catch (e) {
    if (String(e.message).toLowerCase().includes('unique')) {
      return { fout: 'dat e-mailadres staat al bij iemand anders' };
    }
    throw e;
  }

  // Er staat weer een adres: dan is het geweigerde niet meer nodig.
  if (nieuwAdres && velden.email) await db.prepare(`DELETE FROM contactbewijzen WHERE persoon_id = ? AND soort = 'email' AND stand = 'nee'`).bind(id).run();

  return { gewijzigd: gewijzigd.map(([veld]) => veld), bronnen };
}

/** Lid bij een andere club (S117, 0.105.0): wat kan iemand zelf? `club`: zijn andere club invullen. `nummer`: ook het nummer, zolang het niet bevestigd is. */
export function zelfInTeVullen(p) {
  const bewezen = Boolean(p.lid_club_bewezen_op);
  const eigenLid = !p.lid_club && (Boolean(p.rel_guid) || (Boolean(p.lid_nr) && !bewezen));
  return { club: !eigenLid, nummer: !eigenLid && !bewezen };
}
