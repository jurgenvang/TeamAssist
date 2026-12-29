// Cijfers voor het bestuur (C31, 0.88.0): enkel aantallen, nooit een naam.

import { json } from '../../lib/http.js';
import { brusselDatum } from '../../lib/klok.js';
import { leeftijdVan } from '../../lib/categorie.js';
import { GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';

const NIET_DOOR = GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ');

const vorig = (code) => { const j = Number(code.slice(0, 4)) - 1; return Number.isFinite(j) && /^\d{4}-\d{2}$/.test(code) ? `${j}-${String((j + 1) % 100).padStart(2, '0')}` : null; };
const SPELER = `(ts.bij_bond = 1 OR ts.bron = 'club')`;
const ECHT = `JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0`;

/** GET /api/admin/cijfers */
export async function cijfersTonen({ db, seizoen }) {
  const nu = seizoen.code;
  const oud = vorig(nu);
  const vandaag = brusselDatum();
  const een = (sql, ...w) => db.prepare(sql).bind(...w).first();
  const alle = async (sql, ...w) => (await db.prepare(sql).bind(...w).all()).results ?? [];
  const [totaal, blijvers, groepen, maanden, wedstrijden, perWeek, diplomas, eersteKeer] = await Promise.all([
    een(
      `SELECT (SELECT count(DISTINCT ts.persoon_id) FROM team_spelers ts ${ECHT} WHERE ts.seizoen = ?1 AND ${SPELER}) AS spelers,
              (SELECT count(DISTINCT team_guid) FROM team_spelers ts WHERE ts.seizoen = ?1 AND ${SPELER}) AS ploegen,
              (SELECT count(DISTINCT r.persoon_id) FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE r.rol = 'COACH' AND r.seizoen = ?1) AS coaches,
              (SELECT count(DISTINCT r.persoon_id) FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE r.rol IN ('YO', 'YOPLUS')) AS officials,
              (SELECT count(DISTINCT a.persoon_id) FROM accounts a JOIN personen p ON p.id = a.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
                WHERE a.laatste_aanmelding >= datetime('now', '-30 days')) AS gebruikers`, nu),
    // Wie er vorig seizoen ook speelde. Zonder vorig seizoen in de app valt er niets te vergelijken.
    een(
      `SELECT (SELECT count(DISTINCT persoon_id) FROM team_spelers ts WHERE ts.seizoen = ?2 AND ${SPELER}) AS vorig,
              (SELECT count(DISTINCT ts.persoon_id) FROM team_spelers ts ${ECHT} WHERE ts.seizoen = ?1 AND ${SPELER}
                 AND ts.persoon_id IN (SELECT ts.persoon_id FROM team_spelers ts WHERE ts.seizoen = ?2 AND ${SPELER})) AS bleven`, nu, oud),
    alle(
      `SELECT coalesce(t.categorie, 'Andere') AS categorie, count(DISTINCT t.guid) AS ploegen, count(DISTINCT ts.persoon_id) AS spelers
         FROM teams t JOIN team_spelers ts ON ts.team_guid = t.guid AND ts.seizoen = t.seizoen AND ${SPELER} ${ECHT}
        WHERE t.seizoen = ?1 GROUP BY 1`, nu),
    alle(
      `SELECT substr(t.datum, 1, 7) AS maand, count(DISTINCT t.id) AS trainingen,
              count(CASE WHEN a.vaststelling_status IN ('aanwezig', 'te_laat') THEN 1 END) AS aanwezig, count(a.vaststelling_status) AS vastgesteld
         FROM trainingen t LEFT JOIN aanwezigheden a ON a.soort = 'training' AND a.activiteit_id = t.id AND a.hoedanigheid = 'SPELER'
        WHERE t.seizoen = ?1 AND t.datum <= ?2 AND t.status NOT IN (${NIET_DOOR}) GROUP BY 1 ORDER BY 1`, nu, vandaag),
    een(`SELECT count(*) AS n, count(CASE WHEN thuis = 1 THEN 1 END) AS thuis FROM wedstrijden WHERE seizoen = ?1 AND bij_bond = 1 AND datum <= ?2`, nu, vandaag),
    // Wat de bond elk jaar vraagt voor Give & Go (C57, 0.98.0). Een week zonder training (vakantie) telt niet mee.
    alle(
      `SELECT coalesce(t.naam_kort, t.naam) AS ploeg, t.categorie, count(tr.id) AS trainingen, count(DISTINCT date(tr.datum, 'weekday 0')) AS weken
         FROM teams t LEFT JOIN trainingen tr ON tr.team_guid = t.guid AND tr.seizoen = t.seizoen AND tr.status NOT IN (${NIET_DOOR})
        WHERE t.seizoen = ?1 AND t.gevolgd = 1 AND t.bij_bond = 1 GROUP BY t.guid`, nu),
    alle(
      `SELECT coalesce(p.diploma, 'onbekend') AS diploma, count(*) AS n FROM personen p WHERE p.actief = 1 AND p.is_testpersoon = 0
          AND p.id IN (SELECT persoon_id FROM rollen WHERE rol = 'COACH' AND seizoen = ?1) GROUP BY 1`, nu),
    alle(
      `SELECT DISTINCT ts.persoon_id AS id, t.categorie FROM team_spelers ts ${ECHT} JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
        WHERE ts.seizoen = ?1 AND ${SPELER} AND ts.persoon_id NOT IN (SELECT ts.persoon_id FROM team_spelers ts WHERE ts.seizoen = ?2 AND ${SPELER})`, nu, oud),
  ]);
  const vanaf14 = (c) => (leeftijdVan(c) ?? 99) >= 14;
  const cijfer = (c) => leeftijdVan(c) ?? 99;
  return json({
    seizoen: nu, ...totaal,
    vergelijk: blijvers.vorig ? { vorig: blijvers.vorig, bleven: blijvers.bleven, nieuw: totaal.spelers - blijvers.bleven } : null,
    categorieen: groepen.sort((a, b) => cijfer(a.categorie) - cijfer(b.categorie) || a.categorie.localeCompare(b.categorie)),
    maanden: maanden.map((m) => ({ maand: m.maand, trainingen: m.trainingen, opkomst: m.vastgesteld ? Math.round((100 * m.aanwezig) / m.vastgesteld) : null })),
    giveengo: {
      ploegen: perWeek.sort((a, b) => cijfer(a.categorie) - cijfer(b.categorie) || a.ploeg.localeCompare(b.ploeg))
        .map((p) => ({ ploeg: p.ploeg, perWeek: p.weken ? Math.round((10 * p.trainingen) / p.weken) / 10 : null })),
      // Bij de bond begint een meisjesploeg met M, en zijn de dames DSE.
      meisjes: groepen.filter((g) => /^(M|DSE)/.test(g.categorie)).map((g) => ({ categorie: g.categorie, ploegen: g.ploegen })),
      diplomas: Object.fromEntries(diplomas.map((d) => [d.diploma, d.n])),
      nieuwVanaf14: blijvers.vorig ? new Set(eersteKeer.filter((x) => vanaf14(x.categorie)).map((x) => x.id)).size : null,
    },
    wedstrijden: { gespeeld: wedstrijden.n, thuis: wedstrijden.thuis },
  });
}
