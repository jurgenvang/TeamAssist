// Een blad voor een dag met thuiswedstrijden (C43, 0.93.0): uur, zaal, wie fluit en wie
// welke taak heeft. Om af te drukken en aan de tafel te leggen.

import { json, fout } from '../../lib/http.js';
import { brusselDatum, plusDagen } from '../../lib/klok.js';
import { GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';
import { aantalNodig } from '../../officials/regels.js';

const NIET_DOOR = GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ');
const VOORUIT = 60;
// Een eigen ploeg tegen een eigen ploeg staat er één keer: bij de thuisploeg.
const THUIS = `w.thuis = 1 AND w.bij_bond = 1 AND w.seizoen = ? AND w.status NOT IN (${NIET_DOOR})`;

const namen = (tekst) => { try { return tekst ? JSON.parse(tekst) : []; } catch { return []; } };

/**
 * GET /api/admin/wedstrijden/thuisdag            — welke dagen zijn er?
 * GET /api/admin/wedstrijden/thuisdag?datum=…    — het blad van die dag
 *
 * De taken zijn van leden van een ploeg: enkel voor wie die ploeg mag zien. Wie enkel de
 * officials beheert, krijgt het blad zonder die kolom.
 */
export async function thuisdag(ctx, { nu = new Date() } = {}) {
  const { db, request, rechten, seizoen } = ctx;
  if (!rechten.mag('systeem.beheren') && !rechten.mag('officials.beheren')) return fout(403, 'geen recht op deze actie');
  const datum = new URL(request.url).searchParams.get('datum');
  if (!datum) {
    const vandaag = brusselDatum(nu);
    const { results = [] } = await db
      .prepare(`SELECT w.datum, count(*) AS aantal FROM wedstrijden w WHERE ${THUIS} AND w.datum BETWEEN ? AND ? GROUP BY w.datum ORDER BY w.datum`)
      .bind(seizoen.code, vandaag, plusDagen(vandaag, VOORUIT))
      .all();
    return json({ dagen: results });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return fout(400, 'geen geldige datum');
  const { results = [] } = await db
    .prepare(
      `SELECT w.id, w.team_guid, w.begin, w.tegenstander, coalesce(z.naam, w.locatie_tekst) AS zaal, coalesce(t.naam_kort, t.naam) AS ploeg,
              o.off_namen, o.off_aantal, o.bond_officials, o.forfait,
              (SELECT json_group_array(trim(p.voornaam || ' ' || p.achternaam)) FROM officials_aanduidingen a JOIN personen p ON p.id = a.persoon_id AND p.is_testpersoon = 0
                WHERE a.wedstrijd_id = w.id AND a.status = 'toegewezen') AS aangeduid,
              (SELECT trim(p.voornaam || ' ' || p.achternaam) FROM officials_mentors m JOIN personen p ON p.id = m.persoon_id AND p.is_testpersoon = 0 WHERE m.wedstrijd_id = w.id) AS mentor,
              (SELECT json_group_array(json_object('taak', k.taak, 'naam', trim(p.voornaam || ' ' || p.achternaam)) ORDER BY k.id) FROM wedstrijdtaken k LEFT JOIN personen p ON p.id = k.persoon_id AND p.is_testpersoon = 0
                WHERE k.wedstrijd_id = w.id) AS taken
         FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         LEFT JOIN zalen z ON z.vbl_acc_guid = w.vbl_acc_guid
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE ${THUIS} AND w.datum = ?
        GROUP BY w.id ORDER BY w.begin, zaal, ploeg`
    )
    .bind(seizoen.code, datum)
    .all();
  const metOfficials = rechten.mag('officials.beheren');
  return json({
    datum,
    met_officials: metOfficials,
    met_taken: rechten.mag('systeem.beheren'),
    wedstrijden: results.map((w) => ({
      begin: w.begin, ploeg: w.ploeg, tegenstander: w.tegenstander, zaal: w.zaal, forfait: Boolean(w.forfait),
      officials: metOfficials ? [...namen(w.off_namen), ...namen(w.aangeduid)] : [],
      mentor: metOfficials ? w.mentor ?? null : null,
      // Hoeveel de club er zelf nog moet zetten: een lege lijn om in te vullen.
      officials_open: metOfficials && !w.forfait ? Math.max(0, aantalNodig(w.off_aantal ?? 0, { bondOfficials: w.bond_officials }) - namen(w.aangeduid).length) : 0,
      taken: rechten.mag('team.selectie.beheren', w.team_guid) ? namen(w.taken).map((k) => ({ taak: k.taak, naam: k.naam || null })) : [],
    })),
  });
}
