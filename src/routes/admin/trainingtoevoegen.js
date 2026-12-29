// Een losse training toevoegen (S19, 0.83.0).
//
// Tot nu ontstond een training enkel uit een vaste reeks. Een coach of
// coördinator voegt er nu zelf een toe voor zijn ploeg, een beheerder voor elke
// ploeg. Zoals bij het wijzigen: eerst een droogloop, en een bezette zaal is een
// waarschuwing. Wie de zalen beheert, krijgt bericht met diezelfde waarschuwing
// (beslist door Jurgen, 28 december 2026); de coördinator zit bij de begeleiding.

import { brusselDatum, isDatum } from '../../lib/klok.js';
import { vrijVoorPloeg } from '../../lib/zaalgebruik.js';
import { totActiviteit } from '../../lib/maildienst.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { magBijActiviteit } from '../../lib/rechten.js';
import { verwittigBundel } from '../../lib/verwittigen.js';
import { werkAfwezighedenBij } from '../../lib/afwezigheid.js';
import { ploegOntvangers, bereik } from '../../lib/ploegontvangers.js';
import { meldZaalbeheer, zaalbeheerders } from '../../lib/zaalbeheer.js';
import { REDEN_MAX, leesMoment, naam, plaats, ploegNaam, tekstWijziging, tekstZaalbeheer, waarschuwingenVoor } from './trainingwijzigen.js';

const STAAT_ER_AL = 'de ploeg heeft op dat uur al een training';

/** POST /api/admin/trainingen/toevoegen { team, datum, begin, einde, zaal_id | locatie_tekst, reden?, uitvoeren? } */
export async function trainingToevoegen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const team_guid = String(body.team ?? '');
  if (!team_guid) return fout(400, 'team ontbreekt');
  if (!magBijActiviteit(ctx, 'team.trainingen.wijzigen', { team_guid, seizoen: seizoen.code })) return fout(403, 'geen recht op deze ploeg');
  const ploeg = await db
    .prepare(`SELECT guid, naam AS ploeg_naam, naam_kort, opgave_toegelaten_training FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(team_guid, seizoen.code)
    .first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  const reden = String(body.reden ?? '').trim();
  if (reden.length > REDEN_MAX) return fout(400, `houd de reden korter dan ${REDEN_MAX} tekens`);
  const gelezen = await leesMoment(db, body, seizoen.code, new Date());
  if (gelezen.fout) return fout(400, gelezen.fout);
  const { na } = gelezen;
  const zelfde = `SELECT 1 FROM trainingen WHERE team_guid = ? AND seizoen = ? AND datum = ? AND begin = ? AND status <> 'afgelast'`;
  const sleutel = [team_guid, seizoen.code, na.datum, na.begin];
  if (await db.prepare(zelfde).bind(...sleutel).first()) return fout(400, STAAT_ER_AL);

  const { rijen, ouders, zonder } = bereik(await ploegOntvangers(db, { team_guid, seizoen: seizoen.code }, persoon.id));
  const zaal = await zaalbeheerders(db, new Set([persoon.id, ...rijen.map((r) => r.id)]));
  const gegevens = { actie: 'toevoegen', voor: ploeg, na, reden };
  const berichtSpeler = tekstWijziging({ ...gegevens, antwoord: ploeg.opgave_toegelaten_training === 1 });
  const plan = {
    actie: 'toevoegen',
    na: { datum: na.datum, begin: na.begin, einde: na.einde, plaats: plaats(na) },
    waarschuwingen: await waarschuwingenVoor(db, { id: 0, team_guid, seizoen: seizoen.code }, na),
    antwoorden_vervallen: 0,
    ontvangers: {
      spelers: rijen.filter((r) => r.speler).map(naam),
      begeleiding: rijen.filter((r) => !r.speler).map(naam),
      ouders,
      onbereikbaar: zonder.map(naam),
      zaalbeheer: zaal.map(naam),
    },
    bericht: { onderwerp: berichtSpeler.onderwerp, inhoud: berichtSpeler.inhoud },
  };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...plan });

  // De voorwaarde ook in de opdracht zelf: twee keer tikken mag er geen twee geven.
  const uit = await db
    .prepare(
      `INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, zaal_id, locatie_tekst, bron, opmerking)
       SELECT ?, ?, ?, ?, ?, ?, ?, 'handmatig', ? WHERE NOT EXISTS (${zelfde})`
    )
    .bind(team_guid, seizoen.code, na.datum, na.begin, na.einde, na.zaal_id, na.locatie_tekst, reden || null, ...sleutel)
    .run();
  if (!uit.meta.changes) return fout(400, STAAT_ER_AL);
  // Wie dan met vakantie is, staat meteen op afwezig (0.72.0).
  await werkAfwezighedenBij(db);

  const geldigTot = totActiviteit(na.datum, na.begin);
  const berichtBegeleiding = tekstWijziging(gegevens);
  const b = await verwittigBundel(ctx, rijen.map((r) => ({ persoon_id: r.id, geldigTot, vrij: reden, activiteit: `training:${uit.meta.last_row_id}`, ...(r.speler ? berichtSpeler : berichtBegeleiding) })), { soort: 'training' })
    .catch((e) => ({ verstuurd: 0, uitgesteld: 0, niet: rijen.length, reden: String(e?.message ?? e) }));
  await meldZaalbeheer(ctx, zaal, { ...tekstZaalbeheer({ ...gegevens, wie: naam(persoon), waarschuwingen: plan.waarschuwingen }), geldigTot });
  const berichten = { verstuurd: b.verstuurd, uitgesteld: b.uitgesteld, omgeleid: b.omgeleid ?? 0, niet: b.niet, reden: b.reden };
  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'losse training toegevoegd',
    details: `${ploegNaam(ploeg)}, ${na.datum} ${na.begin}, ${plaats(na)}${reden ? ` — ${reden}` : ''} (${berichten.verstuurd + berichten.omgeleid} van ${rijen.length} verwittigd)`,
  });
  return json({ droogloop: false, ...plan, id: uit.meta.last_row_id, berichten });
}

/**
 * GET /api/admin/trainingen/vrij?van=jjjj-mm-dd met ?training=… (verplaatsen) of ?team=… (toevoegen)
 *
 * De vrije zaaluren van een week, om uit te kiezen (C60, 0.98.0). Tot 0.97.0 koos een coach eerst, en
 * zei de app dan pas dat de zaal bezet was.
 */
export async function trainingVrij(ctx) {
  const { db, seizoen, request } = ctx;
  const p = new URL(request.url).searchParams;
  const id = Number(p.get('training')) || 0;
  const plek = id
    ? await db.prepare(`SELECT id, team_guid, seizoen FROM trainingen WHERE id = ?`).bind(id).first()
    : { team_guid: String(p.get('team') ?? ''), seizoen: seizoen.code };
  if (!plek) return fout(404, 'die training bestaat niet');
  if (!plek.team_guid || !magBijActiviteit(ctx, 'team.trainingen.wijzigen', plek)) return fout(403, 'geen recht op deze ploeg');
  const vandaag = brusselDatum();
  const van = p.get('van');
  if (!isDatum(van)) return fout(400, 'kies een dag');
  return json(await vrijVoorPloeg(db, van > vandaag ? van : vandaag, plek.seizoen, { behalve: id }));
}
