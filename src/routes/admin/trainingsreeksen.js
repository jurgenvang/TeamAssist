// Trainingsreeksen en het uitschrijven ervan naar concrete trainingen.
//
// Een reeks aanmaken mag ADMIN en COORD. Dat een coach zelf geen blok kan
// claimen is een bewuste keuze uit de architectuur: anders ontstaat er een
// race tussen ploegen om de goede uren. Binnen zijn toegewezen blok verfijnt
// een coach wel het uur van zijn eigen reeks.

import { stilWeg } from './aanwezigheid-overzicht.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { werkAfwezighedenBij } from '../../lib/afwezigheid.js';
import { logSchrijf } from '../../lib/logboek.js';
import { dagTekst } from '../../lib/klok.js';
import { huidigeStart } from '../../lib/trainingsstart.js';
import { genereerTrainingen } from '../../lib/trainingsgenerator.js';

export function grenzenVanSeizoen(seizoenCode) {
  // Ten vroegste 1 augustus, ten laatste 30 juni — over de jaargrens heen.
  const jaar = Number(seizoenCode.slice(0, 4));
  return { van: `${jaar}-08-01`, tot: `${jaar + 1}-06-30` };
}

export async function reeksenTonen(ctx) {
  const { db, request, seizoen } = ctx;
  const team = new URL(request.url).searchParams.get('team');
  if (!team) return fout(400, 'team ontbreekt');

  const reeksen = await db
    .prepare(
      `SELECT r.*, z.naam AS zaal_naam FROM trainingsreeksen r
         LEFT JOIN zalen z ON z.id = r.zaal_id
        WHERE r.team_guid = ? AND r.seizoen = ? AND r.actief = 1
        ORDER BY r.weekdag, r.begin`
    )
    .bind(team, seizoen.code)
    .all();

  // De begindag van de ploeg (0.87.0): het scherm stelt ze voor bij een nieuwe reeks.
  const start = await db.prepare(`SELECT trainingen_vanaf FROM teams WHERE guid = ? AND seizoen = ?`).bind(team, seizoen.code).first('trainingen_vanaf');
  return json({ reeksen: reeksen.results ?? [], begin: huidigeStart(start, reeksen.results ?? []), grenzen: grenzenVanSeizoen(seizoen.code) });
}

export async function reeksAanmaken(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const body = await leesJson(request);
  const { team_guid, weekdag, begin, einde, zaal_id, locatie_tekst, van, tot } = body ?? {};

  if (!team_guid || !weekdag || !begin || !einde || !van || !tot) {
    return fout(400, 'team_guid, weekdag, begin, einde, van en tot zijn verplicht');
  }
  if (weekdag < 1 || weekdag > 7) return fout(400, 'weekdag moet 1 (maandag) tot 7 (zondag) zijn');
  if (einde <= begin) return fout(400, 'einde moet na begin liggen');
  if (tot < van) return fout(400, 'tot moet na van liggen');
  if (!zaal_id && !locatie_tekst) return fout(400, 'geef een zaal of een vrije locatie op');

  const grenzen = grenzenVanSeizoen(seizoen.code);
  if (van < grenzen.van || tot > grenzen.tot) {
    return fout(400, `de trainingsperiode moet binnen het seizoen vallen (${grenzen.van} tot ${grenzen.tot})`);
  }

  const ploeg = await db
    .prepare(`SELECT guid, trainingen_vanaf FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(team_guid, seizoen.code)
    .first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  if (ploeg.trainingen_vanaf && van < ploeg.trainingen_vanaf) return fout(400, `de trainingen van deze ploeg beginnen op ${dagTekst(ploeg.trainingen_vanaf)}; wijzig eerst die dag`);

  const uit = await db
    .prepare(
      `INSERT INTO trainingsreeksen
             (team_guid, seizoen, weekdag, begin, einde, zaal_id, locatie_tekst, van, tot, vakantie_doorlopen)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      team_guid,
      seizoen.code,
      weekdag,
      begin,
      einde,
      zaal_id || null,
      locatie_tekst || null,
      van,
      tot,
      body?.vakantie_doorlopen ? 1 : 0
    )
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'trainingsreeks aangemaakt',
    details: `${team_guid}: dag ${weekdag} ${begin}-${einde}`,
  });

  return json({ id: uit.meta.last_row_id });
}

export async function reeksStoppen(ctx) {
  const { db, persoon, request } = ctx;
  const body = await leesJson(request);
  const id = body?.id;
  if (!id) return fout(400, 'id ontbreekt');

  // Nooit verwijderen: de trainingen die eruit voortkwamen verwijzen naar
  // reeks_id, en die geschiedenis moet blijven staan.
  await db.prepare(`UPDATE trainingsreeksen SET actief = 0 WHERE id = ?`).bind(id).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'trainingsreeks gestopt', details: String(id) });
  return json({ id });
}

export async function contextVoorReeks(db, reeks) {
  const ploeg = await db
    .prepare(`SELECT onderwijsgroep FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(reeks.team_guid, reeks.seizoen)
    .first();

  const periodes = await db
    .prepare(`SELECT * FROM periodes WHERE seizoen = ?`)
    .bind(reeks.seizoen)
    .all();

  const sluitingen = reeks.zaal_id
    ? await db
        .prepare(`SELECT * FROM zaal_sluitingen WHERE zaal_id = ? AND van <= ? AND tot >= ?`)
        .bind(reeks.zaal_id, reeks.tot, reeks.van)
        .all()
    : { results: [] };

  const zaal = reeks.zaal_id
    ? await db.prepare(`SELECT open_op_feestdagen FROM zalen WHERE id = ?`).bind(reeks.zaal_id).first()
    : null;

  const bestaand = await db
    .prepare(`SELECT * FROM trainingen WHERE reeks_id = ?`)
    .bind(reeks.id)
    .all();

  return {
    onderwijsgroep: ploeg?.onderwijsgroep ?? 'geen',
    periodes: periodes.results ?? [],
    sluitingen: sluitingen.results ?? [],
    bestaandeTrainingen: bestaand.results ?? [],
    zaalOpenOpFeestdagen: Boolean(zaal?.open_op_feestdagen),
  };
}

export async function reeksGenereren(ctx) {
  const { db, persoon, request } = ctx;
  const url = new URL(request.url);
  const uitvoeren = url.searchParams.get('uitvoeren') === '1';
  const id = url.searchParams.get('reeks');
  if (!id) return fout(400, 'reeks ontbreekt');

  const reeks = await db.prepare(`SELECT * FROM trainingsreeksen WHERE id = ?`).bind(id).first();
  if (!reeks) return fout(404, 'die reeks bestaat niet');

  const context = await contextVoorReeks(db, reeks);
  const plan = genereerTrainingen({ reeks, ...context });

  if (!uitvoeren) return json({ droogloop: true, ...plan });

  for (const t of plan.nieuw) {
    if (t.bestaand_id) {
      await db
        .prepare(
          `UPDATE trainingen SET begin = ?, einde = ?, status = ?, zaal_id = ?, locatie_tekst = ?
            WHERE id = ?`
        )
        .bind(t.begin, t.einde, t.status, reeks.zaal_id, reeks.locatie_tekst, t.bestaand_id)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO trainingen
                 (team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id, locatie_tekst, status, bron)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'reeks')`
        )
        .bind(
          reeks.team_guid,
          reeks.seizoen,
          reeks.id,
          t.datum,
          t.begin,
          t.einde,
          reeks.zaal_id,
          reeks.locatie_tekst,
          t.status
        )
        .run();
    }
  }
  if (plan.nieuw.length) await werkAfwezighedenBij(db);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'trainingen gegenereerd',
    details:
      `reeks ${id}: ${plan.nieuw.length} aangemaakt of bijgewerkt, ` +
      `${plan.behouden.length} handmatig gewijzigd (ongemoeid gelaten), ` +
      `${plan.overgeslagen_vakantie.length} vakantie, ` +
      `${plan.overgeslagen_sluiting.length} zaalsluiting`,
  });

  return json({ droogloop: false, ...plan });
}

/**
 * Toont de eerstvolgende geplande trainingen van een ploeg — nodig om vanuit
 * het scherm naar een specifieke training te kunnen klikken voor de
 * aanwezigheid, wat tot nu toe enkel via de reeksen zichtbaar was.
 */
export async function trainingenTonen(ctx) {
  const { db, rechten, request, seizoen } = ctx;
  const team = new URL(request.url).searchParams.get('team');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.aanwezigheid.bekijken', team)) return fout(403, 'geen recht op deze ploeg');

  const rijen = await db
    .prepare(
      // De zaal en de ploeg erbij, voor de kaart (T21).
      `SELECT tr.id, tr.datum, tr.begin, tr.einde, tr.status, tr.locatie_tekst, tr.zaal_id,
              tr.opmerking, tr.oorspronkelijke_datum, z.naam AS zaal, n.tekst AS nota,
              t.naam AS ploeg_naam, t.naam_kort
         FROM trainingen tr
         LEFT JOIN zalen z ON z.id = tr.zaal_id
         LEFT JOIN activiteit_notas n ON n.soort = 'training' AND n.activiteit_id = tr.id
         LEFT JOIN teams t ON t.guid = tr.team_guid AND t.seizoen = tr.seizoen
        WHERE tr.team_guid = ? AND tr.seizoen = ? AND tr.datum >= date('now', '-7 days')
        ORDER BY tr.datum, tr.begin
        LIMIT 30`
    )
    .bind(team, seizoen.code)
    .all();

  // Wat het scherm mag aanbieden (0.56.0): gemak, geen beveiliging. De zalen
  // enkel voor wie een training kan verplaatsen, en enkel id en naam.
  const mag = { wijzigen: rechten.mag('team.trainingen.wijzigen', team), configureren: rechten.mag('team.configureren', team), bericht: rechten.mag('team.bericht.sturen', team), vaststellen: rechten.mag('team.aanwezigheid.vaststellen', team) };
  const zalen = mag.wijzigen
    ? (await db.prepare(`SELECT id, naam FROM zalen WHERE actief = 1 ORDER BY naam`).all()).results ?? []
    : [];
  // Hoeveel spelers komen er (0.58.0)? Per training en wedstrijd, zodat de coach
  // het op de kaart ziet. Wie uitgesloten is, komt niet, wat hij ook antwoordde.
  const wieTelt = `FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0`;
  const antwoorden = await db
    .prepare(
      `SELECT a.soort, a.activiteit_id AS id,
              sum(a.uitgesloten = 0 AND a.opgave_status = 'aanwezig') AS ja,
              sum(a.uitgesloten = 1 OR a.opgave_status = 'afwezig') AS nee,
              sum(a.vaststelling_status IS NOT NULL) AS vast
         ${wieTelt}
         JOIN aanwezigheden a ON a.persoon_id = ts.persoon_id AND a.team_guid = ts.team_guid AND a.seizoen = ts.seizoen
        WHERE ts.team_guid = ? AND ts.seizoen = ?
        GROUP BY a.soort, a.activiteit_id`
    )
    .bind(team, seizoen.code)
    .all();
  const spelers = await db.prepare(`SELECT count(*) AS n ${wieTelt} WHERE ts.team_guid = ? AND ts.seizoen = ?`).bind(team, seizoen.code).first('n');

  const vraagt = await db
    .prepare(`SELECT opgave_toegelaten_training AS training, opgave_toegelaten_wedstrijd AS wedstrijd FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(team, seizoen.code)
    .first();

  return json({
    // Wie al enkele keren wegbleef zonder iets te zeggen (S56, 0.93.0): voor coach en coördinator.
    stil: rechten.mag('team.aanwezigheid.vaststellen', team) ? await stilWeg(db, team, seizoen.code) : [],
    trainingen: rijen.results ?? [],
    mag,
    vraagt: { training: vraagt?.training === 1, wedstrijd: vraagt?.wedstrijd === 1 },
    zalen,
    spelers: spelers ?? 0,
    antwoorden: (antwoorden.results ?? []).map((r) => ({ soort: r.soort, id: r.id, ja: r.ja ?? 0, nee: r.nee ?? 0, vast: r.vast ?? 0 })),
  });
}
