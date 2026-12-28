// Vanaf welke dag elke ploeg traint: één ploeg, of allemaal samen (S36, 0.87.0).
//
// Standaard een droogloop. Er vertrekt geen bericht: dit is de planning voor het
// seizoen, en wie al antwoordde, ziet de training als afgelast staan.

import { json, fout, leesJson } from '../../lib/http.js';
import { werkAfwezighedenBij } from '../../lib/afwezigheid.js';
import { brusselDatum, dagTekst, isDatum } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { genereerTrainingen } from '../../lib/trainingsgenerator.js';
import { huidigeStart, planStart } from '../../lib/trainingsstart.js';
import { contextVoorReeks, grenzenVanSeizoen } from './trainingsreeksen.js';

const alle = async (db, sql, ...waarden) => (await db.prepare(sql).bind(...waarden).all()).results ?? [];

const ploegenVan = (db, seizoen) =>
  alle(db, `SELECT guid, COALESCE(naam_kort, naam) AS naam, trainingen_vanaf FROM teams WHERE seizoen = ? AND gevolgd = 1 AND bij_bond = 1 ORDER BY naam_kort, naam`, seizoen);

const reeksenVan = (db, seizoen) =>
  alle(db, `SELECT * FROM trainingsreeksen WHERE seizoen = ? AND actief = 1 ORDER BY weekdag, begin`, seizoen);

/** GET /api/admin/trainingen/start — elke gevolgde ploeg met haar eerste dag. */
export async function trainingsstartTonen({ db, seizoen }) {
  const [ploegen, reeksen] = await Promise.all([ploegenVan(db, seizoen.code), reeksenVan(db, seizoen.code)]);
  return json({
    grenzen: grenzenVanSeizoen(seizoen.code),
    ploegen: ploegen.map((p) => {
      const eigen = reeksen.filter((r) => r.team_guid === p.guid);
      return { guid: p.guid, naam: p.naam, datum: huidigeStart(p.trainingen_vanaf, eigen), reeksen: eigen.length };
    }),
  });
}

/** POST /api/admin/trainingen/start { starts: [{ team, datum }], uitvoeren? } */
export async function trainingsstartBewaren(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const starts = Array.isArray(body.starts) ? body.starts : [];
  if (!starts.length) return fout(400, 'kies minstens één ploeg');
  if (starts.length > 200) return fout(400, 'te veel ploegen in één keer');
  const grenzen = grenzenVanSeizoen(seizoen.code);
  const ploegen = new Map((await ploegenVan(db, seizoen.code)).map((p) => [p.guid, p]));
  for (const s of starts) {
    if (!ploegen.has(s?.team)) return fout(404, 'die ploeg bestaat niet in dit seizoen, of wordt niet gevolgd');
    if (!isDatum(s.datum) || s.datum < grenzen.van || s.datum > grenzen.tot) return fout(400, `kies een dag tussen ${dagTekst(grenzen.van)} en ${dagTekst(grenzen.tot)}`);
  }
  if (new Set(starts.map((s) => s.team)).size !== starts.length) return fout(400, 'een ploeg staat er twee keer in');

  const vandaag = brusselDatum();
  const reeksen = await reeksenVan(db, seizoen.code);
  // Enkel wat nog moet komen: een training die geweest is, blijft bewaard.
  const trainingen = await alle(
    db,
    `SELECT tr.id, tr.team_guid, tr.reeks_id, tr.datum, tr.status, tr.handmatig_gewijzigd,
            (SELECT count(*) FROM aanwezigheden a WHERE a.soort = 'training' AND a.activiteit_id = tr.id AND a.persoon_id IS NOT NULL
                AND ((a.opgave_status IS NOT NULL AND a.afwezigheid_id IS NULL) OR a.uitgesloten = 1)) AS antwoorden
       FROM trainingen tr WHERE tr.seizoen = ? AND tr.reeks_id IS NOT NULL AND tr.datum >= ?`,
    seizoen.code, vandaag
  );
  const uitgeschreven = new Set((await alle(db, `SELECT DISTINCT reeks_id FROM trainingen WHERE seizoen = ? AND reeks_id IS NOT NULL`, seizoen.code)).map((r) => r.reeks_id));

  const uit = [];
  const opdrachten = [];
  const doe = (sql, ...waarden) => opdrachten.push(db.prepare(sql).bind(...waarden));
  const ids = (rijen) => JSON.stringify(rijen.map((t) => t.id));
  for (const { team, datum } of starts) {
    const p = ploegen.get(team);
    const eigen = reeksen.filter((r) => r.team_guid === team);
    const actief = new Set(eigen.map((r) => r.id));
    const plan = planStart({ datum, vanaf: p.trainingen_vanaf, reeksen: eigen, trainingen: trainingen.filter((t) => actief.has(t.reeks_id)) });
    if (plan.fout) {
      uit.push({ team, naam: p.naam, fout: plan.fout });
      continue;
    }
    // Eerder beginnen: de reeks loopt opnieuw door de gewone regels voor vakanties,
    // feestdagen en sluitingen.
    let erbij = 0;
    for (const r of plan.vervroegd.filter((x) => uitgeschreven.has(x.id))) {
      const nieuw = genereerTrainingen({ reeks: { ...r, van: datum }, ...(await contextVoorReeks(db, { ...r, van: datum })) })
        .nieuw.filter((t) => t.datum >= vandaag && t.datum < r.van);
      erbij += nieuw.length;
      for (const t of nieuw) {
        if (t.bestaand_id) doe(`UPDATE trainingen SET begin = ?, einde = ?, status = ?, zaal_id = ?, locatie_tekst = ?, opmerking = NULL WHERE id = ?`, t.begin, t.einde, t.status, r.zaal_id, r.locatie_tekst, t.bestaand_id);
        else doe(`INSERT INTO trainingen (team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id, locatie_tekst, status, bron) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'reeks')`, team, seizoen.code, r.id, t.datum, t.begin, t.einde, r.zaal_id, r.locatie_tekst, t.status);
      }
    }
    if (p.trainingen_vanaf !== datum) doe(`UPDATE teams SET trainingen_vanaf = ? WHERE guid = ? AND seizoen = ?`, datum, team, seizoen.code);
    if (plan.schuift.length) doe(`UPDATE trainingsreeksen SET van = ? WHERE id IN (SELECT value FROM json_each(?))`, datum, ids(plan.schuift));
    if (plan.wissen.length) {
      doe(`DELETE FROM aanwezigheden WHERE soort = 'training' AND activiteit_id IN (SELECT value FROM json_each(?))`, ids(plan.wissen));
      doe(`DELETE FROM activiteit_notas WHERE soort = 'training' AND activiteit_id IN (SELECT value FROM json_each(?))`, ids(plan.wissen));
      doe(`DELETE FROM trainingen WHERE id IN (SELECT value FROM json_each(?))`, ids(plan.wissen));
    }
    if (plan.afgelasten.length) doe(`UPDATE trainingen SET status = 'afgelast', opmerking = ? WHERE id IN (SELECT value FROM json_each(?))`, `De trainingen beginnen op ${dagTekst(datum)}.`, ids(plan.afgelasten));
    uit.push({
      team, naam: p.naam, datum, was: plan.oud, reeksen: plan.schuift.length, later: eigen.filter((r) => r.van > datum && !plan.schuift.includes(r)).length,
      vervallen: plan.wissen.length, afgelast: plan.afgelasten.length, erbij, behouden: plan.behouden.length,
    });
  }
  if (body.uitvoeren !== true) return json({ droogloop: true, ploegen: uit });

  if (opdrachten.length) {
    // Alles samen of niets: een reeks die verschoof met de oude trainingen erbij, klopt niet.
    await db.batch(opdrachten);
    if (uit.some((p) => p.erbij)) await werkAfwezighedenBij(db);
    const gelukt = uit.filter((p) => !p.fout);
    await logSchrijf(db, {
      soort: 'beheer', wie: persoon.id, wat: 'begin van de trainingen gewijzigd',
      details: gelukt.map((p) => `${p.naam}: ${p.was ?? 'geen'} → ${p.datum}`).join(', ').slice(0, 1500),
    });
  }
  return json({ droogloop: false, ploegen: uit });
}
