// Een ploeg op een zaalblok zetten, verplaatsen of weghalen (S38, 0.89.0).
//
// Tot nu gaf je de trainingsuren in bij de ploeg, zonder te zien welke blokken vrij
// waren, en moest je de trainingen daarna apart laten maken. Hier in één keer: een
// vaste training en meteen al haar trainingen, vanaf een gekozen dag.
//
// Standaard een droogloop. Een volzet blok is een waarschuwing, geen weigering: twee
// ploegen kunnen een terrein delen. Er vertrekt geen bericht; dit is de planning,
// zoals bij het begin van de trainingen (trainingsstart.js).

import { json, fout, leesJson } from '../../lib/http.js';
import { werkAfwezighedenBij } from '../../lib/afwezigheid.js';
import { brusselDatum, dagTekst, isDatum, plusDagen } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { genereerTrainingen } from '../../lib/trainingsgenerator.js';
import { ZAAL_TERREINEN, alsUur, minuten, terreinstand } from '../../lib/zaalgebruik.js';
import { contextVoorReeks, grenzenVanSeizoen } from './trainingsreeksen.js';
import { actieveReeksen, DAG, reeksenOpBlok, zelfdeDag } from './zalen.js';

const UUR = /^([01]\d|2[0-3]):[0-5]\d$/;
const alle = async (db, sql, ...w) => (await db.prepare(sql).bind(...w).all()).results ?? [];

const leesReeks = (db, id, seizoen) => db.prepare(
  `SELECT r.*, coalesce(t.naam_kort, t.naam, r.team_guid) AS ploeg, z.naam AS zaal FROM trainingsreeksen r
     LEFT JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen LEFT JOIN zalen z ON z.id = r.zaal_id
    WHERE r.id = ? AND r.seizoen = ? AND r.actief = 1`
).bind(id ?? 0, seizoen).first();

/** De trainingen van een reeks vanaf een dag, met hoeveel mensen er zelf op antwoordden. */
const trainingenVanaf = (db, reeks, vanaf) => alle(db,
  `SELECT tr.id, tr.datum, tr.status, tr.handmatig_gewijzigd,
          (SELECT count(*) FROM aanwezigheden a WHERE a.soort = 'training' AND a.activiteit_id = tr.id AND a.persoon_id IS NOT NULL
              AND ((a.opgave_status IS NOT NULL AND a.afwezigheid_id IS NULL) OR a.uitgesloten = 1)) AS antwoorden
     FROM trainingen tr WHERE tr.reeks_id = ? AND tr.datum >= ? ORDER BY tr.datum`, reeks.id, vanaf);

const ids = (rijen) => JSON.stringify(rijen.map((t) => t.id));
const reeksTekst = (r) => `${DAG[r.weekdag]} ${r.begin}-${r.einde}, ${r.zaal ?? r.locatie_tekst ?? '?'}`;

/**
 * De oude reeks stopt de dag voor `vanaf`. Wat iemand zelf verzette, blijft staan. Zonder
 * antwoord verdwijnt een training; wie al antwoordde, hoort te zien dat ze niet doorgaat.
 */
function stopReeks(db, reeks, vanaf, trainingen, reden) {
  const weg = trainingen.filter((t) => !t.handmatig_gewijzigd);
  const wissen = weg.filter((t) => !t.antwoorden);
  const afgelasten = weg.filter((t) => t.antwoorden && t.status !== 'afgelast');
  const opdrachten = [
    vanaf <= reeks.van
      ? db.prepare(`UPDATE trainingsreeksen SET actief = 0 WHERE id = ?`).bind(reeks.id)
      : db.prepare(`UPDATE trainingsreeksen SET tot = min(tot, ?) WHERE id = ?`).bind(plusDagen(vanaf, -1), reeks.id),
  ];
  if (wissen.length) {
    opdrachten.push(
      db.prepare(`DELETE FROM aanwezigheden WHERE soort = 'training' AND activiteit_id IN (SELECT value FROM json_each(?))`).bind(ids(wissen)),
      db.prepare(`DELETE FROM activiteit_notas WHERE soort = 'training' AND activiteit_id IN (SELECT value FROM json_each(?))`).bind(ids(wissen)),
      db.prepare(`DELETE FROM trainingen WHERE id IN (SELECT value FROM json_each(?))`).bind(ids(wissen))
    );
  }
  if (afgelasten.length) opdrachten.push(db.prepare(`UPDATE trainingen SET status = 'afgelast', opmerking = ? WHERE id IN (SELECT value FROM json_each(?))`).bind(reden, ids(afgelasten)));
  return { opdrachten, vervallen: wissen.length, afgelast: afgelasten.length, behouden: trainingen.length - weg.length };
}

/**
 * POST /api/admin/trainingsreeksen/toekennen
 *   { blok_id, team_guid | reeks_id, begin?, einde?, van?, tot?, uitvoeren? }
 * Met `reeks_id` verhuist een ploeg van haar huidige blok naar dit, vanaf `van`.
 */
export async function reeksToekennen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const blok = await db
    .prepare(`SELECT b.*, z.naam AS zaal FROM zaal_blokken b JOIN zalen z ON z.id = b.zaal_id AND z.actief = 1 WHERE b.id = ? AND b.seizoen = ?`)
    .bind(body.blok_id ?? 0, seizoen.code)
    .first();
  if (!blok) return fout(404, 'dat blok bestaat niet meer');
  const oud = body.reeks_id ? await leesReeks(db, body.reeks_id, seizoen.code) : null;
  if (body.reeks_id && !oud) return fout(404, 'die vaste training bestaat niet meer');
  const ploeg = await db
    .prepare(`SELECT guid, coalesce(naam_kort, naam) AS naam, trainingen_vanaf FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(oud?.team_guid ?? body.team_guid ?? '', seizoen.code)
    .first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');

  // Wie verhuist, traint even lang als voordien, als het blok dat toelaat.
  const begin = body.begin || blok.begin;
  const einde = body.einde || (oud ? alsUur(Math.min(minuten(begin) + minuten(oud.einde) - minuten(oud.begin), minuten(blok.einde))) : blok.einde);
  if (!UUR.test(begin) || !UUR.test(einde) || einde <= begin) return fout(400, 'het einde moet na het begin liggen');
  if (begin < blok.begin || einde > blok.einde) return fout(400, `kies een uur binnen het blok (${blok.begin} tot ${blok.einde})`);

  const vandaag = brusselDatum();
  const grenzen = grenzenVanSeizoen(seizoen.code);
  const vroegst = [grenzen.van, ploeg.trainingen_vanaf ?? '', vandaag].sort().pop();
  const van = body.van || vroegst;
  const tot = body.tot || oud?.tot || grenzen.tot;
  if (!isDatum(van) || !isDatum(tot)) return fout(400, 'kies van wanneer tot wanneer');
  if (van < vroegst) return fout(400, `kies ten vroegste ${dagTekst(vroegst)}`);
  if (tot > grenzen.tot) return fout(400, `het seizoen loopt tot ${dagTekst(grenzen.tot)}`);
  if (tot < van) return fout(400, 'de laatste dag moet na de eerste liggen');

  const reeksen = (await actieveReeksen(db, seizoen.code)).filter((r) => r.van <= tot && r.tot >= van && r.id !== oud?.id);
  const dubbel = reeksen.find((r) => r.team_guid === ploeg.guid && r.weekdag === blok.weekdag && r.begin < einde && r.einde > begin);
  if (dubbel) return fout(409, `${ploeg.naam} traint dan al, op ${DAG[dubbel.weekdag]} van ${dubbel.begin} tot ${dubbel.einde}`);

  const nieuw = { team_guid: ploeg.guid, seizoen: seizoen.code, weekdag: blok.weekdag, begin, einde, zaal_id: blok.zaal_id, van, tot, vakantie_doorlopen: oud?.vakantie_doorlopen ?? 0 };
  const plan = genereerTrainingen({ reeks: nieuw, ...(await contextVoorReeks(db, { ...nieuw, id: 0 })) });
  const venster = { ...blok, begin, einde };
  const anderen = reeksenOpBlok(venster, reeksen);
  const blokken = await alle(db, `SELECT *, ${ZAAL_TERREINEN} FROM zaal_blokken WHERE zaal_id = ? AND seizoen = ?`, blok.zaal_id, seizoen.code);
  const stand = terreinstand(venster, zelfdeDag(blok, blokken), anderen);

  // Traint de ploeg al op die dag van de week, dan verhuist de training zelf mee, met de antwoorden.
  const bestaand = oud ? await trainingenVanaf(db, oud, van) : [];
  const opDag = new Map(bestaand.map((t) => [t.datum, t]));
  const mee = plan.nieuw.filter((t) => opDag.has(t.datum));
  const verzet = mee.filter((t) => opDag.get(t.datum).handmatig_gewijzigd);
  const verhuist = mee.filter((t) => !opDag.get(t.datum).handmatig_gewijzigd).map((t) => ({ ...t, id: opDag.get(t.datum).id }));
  const erbij = plan.nieuw.filter((t) => !opDag.has(t.datum));
  const blijftBij = new Set(verhuist.map((t) => t.id));
  const einde1 = oud ? stopReeks(db, oud, van, bestaand.filter((t) => !blijftBij.has(t.id)), `${ploeg.naam} traint vanaf ${dagTekst(van)} op een ander uur.`) : null;

  const antwoord = {
    ploeg: ploeg.naam, zaal: blok.zaal, weekdag: blok.weekdag, begin, einde, van, tot,
    trainingen: plan.nieuw.filter((t) => t.status === 'gepland').length - verzet.length,
    gesloten: plan.overgeslagen_sluiting.length,
    volzet: stand.vrij > 0 ? null : { terreinen: stand.terreinen, ploegen: [...new Set(anderen.map((r) => r.ploeg))] },
    was: oud ? { tekst: reeksTekst(oud), vervallen: einde1.vervallen, afgelast: einde1.afgelast, behouden: einde1.behouden } : null,
  };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...antwoord });

  // Alles samen of niets. De nieuwe reeks krijgt haar nummer pas in de bundel: het hoogste is de net gemaakte.
  const REEKS = `(SELECT max(id) FROM trainingsreeksen)`;
  const rijen = (lijst) => JSON.stringify(lijst.map((t) => ({ id: t.id ?? null, datum: t.datum, status: t.status })));
  await db.batch([
    db.prepare(`INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot, vakantie_doorlopen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(ploeg.guid, seizoen.code, blok.weekdag, begin, einde, blok.zaal_id, van, tot, nieuw.vakantie_doorlopen),
    db.prepare(
      `INSERT INTO trainingen (team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id, status, bron)
       SELECT ?1, ?2, ${REEKS}, json_extract(value, '$.datum'), ?3, ?4, ?5, json_extract(value, '$.status'), 'reeks' FROM json_each(?6)`
    ).bind(ploeg.guid, seizoen.code, begin, einde, blok.zaal_id, rijen(erbij)),
    ...(verhuist.length
      ? [db.prepare(
        `UPDATE trainingen SET reeks_id = ${REEKS}, begin = ?1, einde = ?2, zaal_id = ?3, locatie_tekst = NULL, opmerking = NULL,
                status = (SELECT json_extract(value, '$.status') FROM json_each(?4) WHERE json_extract(value, '$.id') = trainingen.id)
          WHERE id IN (SELECT json_extract(value, '$.id') FROM json_each(?4))`
      ).bind(begin, einde, blok.zaal_id, rijen(verhuist))]
      : []),
    ...(einde1?.opdrachten ?? []),
  ]);
  await werkAfwezighedenBij(db);
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: oud ? 'ploeg naar een ander zaalblok' : 'ploeg op een zaalblok gezet',
    details: `${ploeg.naam}: ${oud ? `${reeksTekst(oud)} → ` : ''}${DAG[blok.weekdag]} ${begin}-${einde}, ${blok.zaal}, vanaf ${van} (${antwoord.trainingen} trainingen)`,
  });
  return json({ droogloop: false, ...antwoord });
}

/** POST /api/admin/trainingsreeksen/weghalen { reeks_id, vanaf?, uitvoeren? } — met de komende trainingen. */
export async function reeksWeghalen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const reeks = await leesReeks(db, body.reeks_id, seizoen.code);
  if (!reeks) return fout(404, 'die vaste training bestaat niet meer');
  const vandaag = brusselDatum();
  const vanaf = body.vanaf || vandaag;
  if (!isDatum(vanaf) || vanaf < vandaag) return fout(400, 'kies vandaag of een dag die nog komt');
  const stop = stopReeks(db, reeks, vanaf, await trainingenVanaf(db, reeks, vanaf), `${reeks.ploeg} traint niet meer op ${DAG[reeks.weekdag]} in deze zaal.`);
  const antwoord = { ploeg: reeks.ploeg, was: reeksTekst(reeks), vanaf, vervallen: stop.vervallen, afgelast: stop.afgelast, behouden: stop.behouden };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...antwoord });
  await db.batch(stop.opdrachten);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'ploeg van een zaalblok gehaald', details: `${reeks.ploeg}: ${antwoord.was}, vanaf ${vanaf} (${stop.vervallen} vervallen, ${stop.afgelast} afgelast)` });
  return json({ droogloop: false, ...antwoord });
}
