// Eén training afgelasten, verplaatsen of toch laten doorgaan (0.56.0).
//
// Een coach of coördinator voor zijn ploeg, een beheerder voor elke ploeg. Tot
// nu kon enkel de hele reeks veranderen, en wist niemand het.
//
// Standaard een droogloop: ze zegt wat er verandert, wie bericht krijgt, wat er
// in het bericht staat, en of de zaal bezet is. Pas met `uitvoeren: true` wordt
// er iets bewaard en vertrekt er iets.
//
// Een bezette zaal is een waarschuwing, geen weigering: in een sporthal met drie
// terreinen trainen drie ploegen op hetzelfde uur, en de app kent de terreinen
// niet. Hetzelfde principe als bij de botsingen in Mijn agenda.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { magBijActiviteit } from '../../lib/rechten.js';
import { verwittig } from '../../lib/verwittigen.js';
import { meelezenSql } from '../../lib/namens.js';
import { brusselMoment, dagTekst } from '../../lib/klok.js';
import { grenzenVanSeizoen } from './trainingsreeksen.js';

const ACTIES = ['afgelasten', 'verplaatsen', 'herstellen'];
const REDEN_MAX = 200;
// Van een wedstrijd kennen we enkel het beginuur. Twee uur, zoals overal.
const WEDSTRIJD_DUUR = 120;

const minuten = (uur) => Number(uur.slice(0, 2)) * 60 + Number(uur.slice(3, 5));
const isUur = (x) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const isDatum = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  !Number.isNaN(Date.parse(`${x}T00:00:00Z`)) && new Date(`${x}T00:00:00Z`).toISOString().startsWith(x);
const ploegNaam = (t) => t.naam_kort || t.ploeg_naam || 'je ploeg';
const wanneer = (t) => `${dagTekst(t.datum)} om ${t.begin}`;
const plaats = (t) => t.zaal || t.locatie_tekst || null;

/** Onderwerp, tekst en korte regel. `antwoord`: moet er opnieuw geantwoord worden? */
export function tekstWijziging({ actie, voor, na, reden, antwoord = false }) {
  const ploeg = ploegNaam(voor);
  const waarom = reden ? `\n\nReden: ${reden}` : '';
  const waar = plaats(voor) ? ` (${plaats(voor)})` : '';
  if (actie === 'afgelasten') {
    return {
      onderwerp: `Training afgelast: ${ploeg}, ${wanneer(voor)}`,
      inhoud: `De training van ${ploeg} op ${wanneer(voor)}${waar} gaat niet door.${waarom}`,
      kort: `De training van ${wanneer(voor)} gaat niet door`,
    };
  }
  const regel = (t) => `${dagTekst(t.datum)} van ${t.begin} tot ${t.einde}${plaats(t) ? `, ${plaats(t)}` : ''}`;
  if (actie === 'herstellen') {
    return {
      onderwerp: `Training gaat toch door: ${ploeg}, ${wanneer(na)}`,
      inhoud: `De training van ${ploeg} was afgelast, maar gaat toch door: ${regel(na)}.${waarom}`,
      kort: `De training van ${wanneer(na)} gaat toch door`,
    };
  }
  return {
    onderwerp: `Training verplaatst: ${ploeg}, nu ${wanneer(na)}`,
    inhoud: `De training van ${ploeg} is verplaatst.\n\nNieuw: ${regel(na)}\nWas: ${regel(voor)}${waarom}` +
      (antwoord ? '\n\nEen eerder antwoord telt niet meer. Zeg in de app opnieuw of je komt.' : ''),
    kort: `De training van ${wanneer(voor)} is verplaatst naar ${wanneer(na)}${plaats(na) ? `, ${plaats(na)}` : ''}`,
  };
}

/** Wat er op dat moment al staat: in de zaal, of bij de ploeg zelf. */
async function waarschuwingenVoor(db, training, na) {
  const uit = [];
  const trainingen = (
    await db
      .prepare(
        `SELECT tr.begin, tr.einde, tr.zaal_id, tr.team_guid, t.naam AS ploeg_naam, t.naam_kort
           FROM trainingen tr
           LEFT JOIN teams t ON t.guid = tr.team_guid AND t.seizoen = tr.seizoen
          WHERE tr.datum = ?1 AND tr.id <> ?2 AND tr.status IN ('gepland', 'verplaatst')
            AND tr.begin < ?4 AND tr.einde > ?3
            AND ((?5 IS NOT NULL AND tr.zaal_id = ?5) OR (tr.team_guid = ?6 AND tr.seizoen = ?7))
          ORDER BY tr.begin`
      )
      .bind(na.datum, training.id, na.begin, na.einde, na.zaal_id, training.team_guid, training.seizoen)
      .all()
  ).results ?? [];
  for (const t of trainingen) {
    const eigen = t.team_guid === training.team_guid;
    uit.push(eigen
      ? `De ploeg heeft dan al een andere training (${t.begin}–${t.einde}).`
      : `De zaal is bezet: ${ploegNaam(t)} traint er van ${t.begin} tot ${t.einde}.`);
  }

  const zaal = na.zaal_id
    ? await db.prepare(`SELECT vbl_acc_guid, open_op_feestdagen FROM zalen WHERE id = ?`).bind(na.zaal_id).first()
    : null;
  const wedstrijden = (
    await db
      .prepare(
        `SELECT w.wedstrijd_guid, w.begin, w.team_guid, w.tegenstander, t.naam AS ploeg_naam, t.naam_kort
           FROM wedstrijden w
           LEFT JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
          WHERE w.datum = ?1 AND w.bij_bond = 1 AND w.status <> 'afgelast' AND o.forfait IS NULL
            AND ((?2 IS NOT NULL AND w.vbl_acc_guid = ?2) OR (w.team_guid = ?3 AND w.seizoen = ?4))
          ORDER BY w.begin`
      )
      .bind(na.datum, zaal?.vbl_acc_guid ?? null, training.team_guid, training.seizoen)
      .all()
  ).results ?? [];
  const gehad = new Set();
  for (const w of wedstrijden) {
    if (minuten(w.begin) >= minuten(na.einde) || minuten(w.begin) + WEDSTRIJD_DUUR <= minuten(na.begin)) continue;
    // Een wedstrijd tussen twee eigen ploegen staat er twee keer.
    if (gehad.has(w.wedstrijd_guid)) continue;
    gehad.add(w.wedstrijd_guid);
    uit.push(w.team_guid === training.team_guid
      ? `De ploeg speelt dan zelf: om ${w.begin} tegen ${w.tegenstander ?? '?'}.`
      : `De zaal is bezet: wedstrijd van ${ploegNaam(w)} om ${w.begin}.`);
  }

  const dicht = await sluitingOp(db, na);
  if (dicht) uit.push(`De zaal is dan gesloten${dicht.reden ? `: ${dicht.reden}` : ''}.`);
  if (zaal && !zaal.open_op_feestdagen) {
    const feest = await db
      .prepare(`SELECT naam FROM periodes WHERE soort = 'feestdag' AND doelgroep = 'iedereen' AND van <= ?1 AND tot >= ?1`)
      .bind(na.datum)
      .first();
    if (feest) uit.push(`Die dag is een feestdag (${feest.naam}), en de zaal is dan gewoonlijk dicht.`);
  }
  return [...new Set(uit)];
}

async function sluitingOp(db, t) {
  if (!t.zaal_id) return null;
  return db
    .prepare(`SELECT reden FROM zaal_sluitingen WHERE zaal_id = ? AND van <= ? AND tot >= ?`)
    .bind(t.zaal_id, t.datum, t.datum)
    .first();
}

/**
 * Wie bericht krijgt: de spelers en de begeleiding van de ploeg, behalve wie de
 * wijziging zelf doet. De ouders volgen vanzelf (verwittigen.js); hier staat
 * enkel hoeveel het er zijn, en wie geen enkele mail kan krijgen.
 */
async function ontvangersVan(db, training, doorWie) {
  const rijen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam,
                EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.team_guid = ?1 AND ts.seizoen = ?2) AS speler,
                CASE WHEN ${meelezenSql('p')} THEN 1 ELSE 0 END AS leest_mee,
                CASE WHEN p.email IS NULL OR p.email = '' THEN 0 ELSE 1 END AS mail
           FROM personen p
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id <> ?3
            AND (EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.team_guid = ?1 AND ts.seizoen = ?2)
              OR EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = p.id AND r.team_guid = ?1 AND r.seizoen = ?2
                          AND r.rol IN ('COACH', 'COORD', 'PLOEGV')))
          ORDER BY p.voornaam, p.achternaam`
      )
      .bind(training.team_guid, training.seizoen, doorWie)
      .all()
  ).results ?? [];
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, ok.ouder_id FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id
          WHERE o.actief = 1 AND o.is_testpersoon = 0 AND o.email <> ''
            AND ok.kind_id IN (SELECT value FROM json_each(?))`
      )
      .bind(JSON.stringify(rijen.filter((r) => r.leest_mee).map((r) => r.id)))
      .all()
  ).results ?? [];
  const metOuder = new Set(ouders.map((o) => o.kind_id));
  return { rijen, ouders: new Set(ouders.map((o) => o.ouder_id)).size, zonder: rijen.filter((r) => !r.mail && !metOuder.has(r.id)) };
}

/** Staat de training weer precies zoals haar reeks ze zou zetten? */
async function zoalsReeks(db, training, na, vanDag) {
  if (!training.reeks_id || na.datum !== vanDag) return false;
  const r = await db.prepare(`SELECT * FROM trainingsreeksen WHERE id = ? AND actief = 1`).bind(training.reeks_id).first();
  return Boolean(r) && r.begin === na.begin && r.einde === na.einde &&
    (r.zaal_id ?? null) === na.zaal_id && (r.locatie_tekst ?? null) === na.locatie_tekst;
}

/**
 * POST /api/admin/trainingen/wijzigen
 * { id, actie, reden?, uitvoeren?, en bij verplaatsen: datum, begin, einde, zaal_id | locatie_tekst }
 */
export async function trainingWijzigen(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const { actie } = body;
  if (!ACTIES.includes(actie)) return fout(400, `actie moet ${ACTIES.join(', ')} zijn`);

  const training = await db
    .prepare(
      `SELECT tr.*, z.naam AS zaal, t.naam AS ploeg_naam, t.naam_kort, t.opgave_toegelaten_training
         FROM trainingen tr
         LEFT JOIN zalen z ON z.id = tr.zaal_id
         LEFT JOIN teams t ON t.guid = tr.team_guid AND t.seizoen = tr.seizoen
        WHERE tr.id = ?`
    )
    .bind(Number(body.id) || 0)
    .first();
  if (!training) return fout(404, 'die training bestaat niet');
  if (!magBijActiviteit(ctx, 'team.trainingen.wijzigen', training)) return fout(403, 'geen recht op deze ploeg');

  const nu = new Date();
  if (brusselMoment(training.datum, training.begin) <= nu) return fout(400, 'die training is al begonnen of voorbij');
  const reden = String(body.reden ?? '').trim();
  if (reden.length > REDEN_MAX) return fout(400, `houd de reden korter dan ${REDEN_MAX} tekens`);

  const na = {
    datum: training.datum, begin: training.begin, einde: training.einde,
    zaal_id: training.zaal_id ?? null, zaal: training.zaal ?? null, locatie_tekst: training.locatie_tekst ?? null,
  };
  const vanDag = training.oorspronkelijke_datum ?? training.datum;
  let status = 'afgelast';
  let oorspronkelijk = training.oorspronkelijke_datum ?? null;
  let handmatig = 1;

  if (actie === 'afgelasten' && training.status === 'afgelast') return fout(400, 'die training is al afgelast');
  if (actie === 'herstellen') {
    if (training.status !== 'afgelast') return fout(400, 'die training is niet afgelast');
  }
  if (actie === 'verplaatsen') {
    const { datum, begin, einde } = body;
    if (!isDatum(datum)) return fout(400, 'kies een dag');
    if (!isUur(begin) || !isUur(einde)) return fout(400, 'geef een begin en een einde op');
    if (einde <= begin) return fout(400, 'het einde moet na het begin liggen');
    const grenzen = grenzenVanSeizoen(training.seizoen);
    if (datum < grenzen.van || datum > grenzen.tot) return fout(400, 'die dag valt buiten het seizoen');
    if (brusselMoment(datum, begin) <= nu) return fout(400, 'dat moment is al voorbij');
    const zaal = body.zaal_id
      ? await db.prepare(`SELECT id, naam FROM zalen WHERE id = ? AND actief = 1`).bind(String(body.zaal_id)).first()
      : null;
    if (body.zaal_id && !zaal) return fout(400, 'die zaal bestaat niet');
    const vrij = zaal ? null : String(body.locatie_tekst ?? '').trim().slice(0, 200) || null;
    if (!zaal && !vrij) return fout(400, 'kies een zaal of vul een plaats in');
    Object.assign(na, { datum, begin, einde, zaal_id: zaal?.id ?? null, zaal: zaal?.naam ?? null, locatie_tekst: vrij });
    const zelfde = ['datum', 'begin', 'einde'].every((k) => na[k] === training[k]) &&
      na.zaal_id === (training.zaal_id ?? null) && na.locatie_tekst === (training.zaal_id ? null : training.locatie_tekst ?? null);
    if (zelfde && training.status !== 'afgelast') return fout(400, 'er verandert niets aan die training');
    oorspronkelijk = vanDag;
  }
  if (actie !== 'afgelasten') {
    status = oorspronkelijk ? 'verplaatst' : 'gepland';
    // Weer zoals de reeks: dan is er niets verplaatst, en mag een wijziging aan
    // de reeks later weer gelden.
    if (await zoalsReeks(db, training, na, vanDag)) {
      status = (await sluitingOp(db, na)) ? 'zaal_niet_beschikbaar' : 'gepland';
      oorspronkelijk = null;
      handmatig = 0;
    }
  }

  // Wie zei dat hij dinsdag komt, zei niets over donderdag. Een ander uur of een
  // andere zaal laat het antwoord staan.
  const andereDag = na.datum !== training.datum;
  const vervallen = andereDag
    ? await db
        .prepare(`SELECT count(*) AS n FROM aanwezigheden WHERE soort = 'training' AND activiteit_id = ? AND opgave_status IS NOT NULL`)
        .bind(training.id)
        .first('n')
    : 0;
  const { rijen, ouders, zonder } = await ontvangersVan(db, training, persoon.id);
  const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();
  const gegevens = { actie, voor: training, na, reden };
  const antwoord = andereDag && training.opgave_toegelaten_training === 1;
  const berichtSpeler = tekstWijziging({ ...gegevens, antwoord });
  const plan = {
    id: training.id,
    actie,
    voor: { datum: training.datum, begin: training.begin, einde: training.einde, plaats: plaats(training) },
    na: { datum: na.datum, begin: na.begin, einde: na.einde, plaats: plaats(na) },
    waarschuwingen: actie === 'afgelasten' ? [] : await waarschuwingenVoor(db, training, na),
    antwoorden_vervallen: vervallen,
    ontvangers: {
      spelers: rijen.filter((r) => r.speler).map(naam),
      begeleiding: rijen.filter((r) => !r.speler).map(naam),
      ouders,
      onbereikbaar: zonder.map(naam),
    },
    bericht: { onderwerp: berichtSpeler.onderwerp, inhoud: berichtSpeler.inhoud },
  };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...plan });

  // Eerst bewaren, dan verwittigen: een bericht over een wijziging die er niet
  // staat, is erger dan een wijziging zonder bericht.
  await db.batch([
    db
      .prepare(
        `UPDATE trainingen SET datum = ?, begin = ?, einde = ?, zaal_id = ?, locatie_tekst = ?, status = ?,
                oorspronkelijke_datum = ?, handmatig_gewijzigd = ?, opmerking = ?
          WHERE id = ?`
      )
      .bind(na.datum, na.begin, na.einde, na.zaal_id, na.locatie_tekst, status, oorspronkelijk, handmatig, reden || null, training.id),
    ...(andereDag
      ? [
          db
            .prepare(
              `UPDATE aanwezigheden SET opgave_status = NULL, opgave_reden = NULL, opgave_toelichting = NULL,
                      opgave_door = NULL, opgave_tijdstip = NULL
                WHERE soort = 'training' AND activiteit_id = ?`
            )
            .bind(training.id),
        ]
      : []),
  ]);

  const berichtBegeleiding = tekstWijziging(gegevens);
  const berichten = { verstuurd: 0, omgeleid: 0, niet: 0, reden: null };
  for (const r of rijen) {
    const uit = await verwittig(ctx, { persoon_id: r.id, soort: 'training', ...(r.speler ? berichtSpeler : berichtBegeleiding) })
      .catch((e) => ({ verstuurd: false, reden: String(e?.message ?? e) }));
    if (uit.omgeleid) berichten.omgeleid += 1;
    else if (uit.verstuurd) berichten.verstuurd += 1;
    else {
      berichten.niet += 1;
      berichten.reden ??= uit.reden ?? null;
    }
  }

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: { afgelasten: 'training afgelast', verplaatsen: 'training verplaatst', herstellen: 'training gaat toch door' }[actie],
    details:
      `${ploegNaam(training)}, ${training.datum} ${training.begin}` +
      (actie === 'verplaatsen' ? ` → ${na.datum} ${na.begin}, ${plaats(na)}` : '') +
      `${reden ? ` — ${reden}` : ''} (${berichten.verstuurd + berichten.omgeleid} van ${rijen.length} verwittigd)`,
  });
  return json({ droogloop: false, ...plan, status, berichten });
}

/** POST /api/admin/trainingen/herinnering { team, aan } — de herinnering voor wie nog niet antwoordde. */
export async function herinneringZetten(ctx) {
  const { db, persoon, rechten, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const team = String(body.team ?? '');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.configureren', team)) return fout(403, 'geen recht op deze ploeg');
  const aan = body.aan === true ? 1 : 0;
  const uit = await db
    .prepare(`UPDATE teams SET herinnering_opgave = ? WHERE guid = ? AND seizoen = ?`)
    .bind(aan, team, seizoen.code)
    .run();
  if (!uit.meta.changes) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: aan ? 'herinnering voor de aanwezigheid aangezet' : 'herinnering voor de aanwezigheid uitgezet',
    details: team,
  });
  return json({ team, aan: Boolean(aan) });
}
