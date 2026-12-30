// Wedstrijden synchroniseren en bekijken.
//
// Per gevolgde ploeg wordt TeamMatchesByGuid opgehaald, thuis en uit — anders
// dan YOAssist, dat enkel thuiswedstrijden nodig heeft. Standaard een
// droogloop.
//
// Een rij per wedstrijd én ploeg: een wedstrijd tussen twee eigen ploegen
// staat er twee keer, één keer thuis en één keer uit, elk met eigen selectie
// en taken. Elke UPDATE hier filtert daarom ook op team_guid — enkel op
// wedstrijd_guid zou de andere ploeg mee overschrijven.

import { json, fout } from '../../lib/http.js';
import { logSchrijf, logSchrijfAlle } from '../../lib/logboek.js';
import { voerBundelUit } from '../../lib/bundel.js';
import { modulesUit } from '../../lib/modules.js';
import { verwittigBundel } from '../../lib/verwittigen.js';
import { bijAndereDag, meldWedstrijden, vraagtAandacht } from '../../lib/wedstrijdbericht.js';
import { brusselDatum } from '../../lib/klok.js';
import { haalVbl, teamMatchesUrl, leesWedstrijden } from '../../lib/vbl.js';
import { maakWedstrijdplan } from '../../lib/wedstrijdsync.js';
import { volgerRegels, bundelPerPersoon } from '../../lib/mijnclub.js';
import { takenVoorWedstrijd } from '../../lib/wedstrijdtaken.js';
import { werkTakenBij } from '../../lib/taakaanwezig.js';
import { seizoenVanWedstrijd } from '../../lib/seizoensgrens.js';
import { GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';
import { vervoerKort } from '../vervoer.js';
import { kanVerloop, verloopStand } from '../verloop.js';
import { afspraakVan } from '../../../public/js/afspraak.js';
import { onthoudZalen } from '../../lib/reistijd.js';
import { instellingLezen } from './instellingen.js';

const DAGNAMEN = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

export function wedstrijdBeschrijving(w) {
  const dag = new Date(`${w.datum}T00:00:00Z`).getUTCDay();
  return `${DAGNAMEN[dag === 0 ? 7 : dag]} ${w.datum} om ${w.begin}${w.locatie_tekst ? ` in ${w.locatie_tekst}` : ''}${w.tegenstander ? ` tegen ${w.tegenstander}` : ''}`;
}

async function gevolgdePloegen(db, seizoen, alleen) {
  if (alleen) {
    const rij = await db
      .prepare(`SELECT guid, naam, naam_kort, categorie, opgave_toegelaten_wedstrijd, selectie_aan FROM teams WHERE guid = ? AND seizoen = ? AND gevolgd = 1`)
      .bind(alleen, seizoen)
      .first();
    return rij ? [rij] : [];
  }
  const rijen = await db
    .prepare(`SELECT guid, naam, naam_kort, categorie, opgave_toegelaten_wedstrijd, selectie_aan FROM teams WHERE seizoen = ? AND gevolgd = 1 AND bij_bond = 1 ORDER BY categorie`)
    .bind(seizoen)
    .all();
  return rijen.results ?? [];
}

async function stillePeriodes(db) {
  const ruw = await instellingLezen(db, 'stille_periodes', '[]');
  try {
    const lijst = JSON.parse(ruw);
    return Array.isArray(lijst) && lijst.length ? lijst : undefined; // undefined -> functiedefault
  } catch {
    return undefined;
  }
}

async function verwerkPloeg(ctx, ploeg, seizoen, uitvoeren, periodes) {
  const { db } = ctx;
  const data = await haalVbl(teamMatchesUrl(ploeg.guid));
  // De bond kent geen seizoen per ploeg: rond de wissel zitten er wedstrijden van
  // een ander seizoen bij. Die horen niet in dit seizoen (seizoensgrens.js).
  const alles = leesWedstrijden(data, ploeg.guid);
  const gevonden = alles.filter((w) => (seizoenVanWedstrijd(w.wedstrijd_guid) ?? seizoen) === seizoen);

  // Enkel wat van de bond komt: een eigen wedstrijd (0.52.0) kent de bond niet,
  // en zou anders bij elke ophaling als verdwenen gemarkeerd worden.
  const bestaand = await db
    .prepare(`SELECT * FROM wedstrijden WHERE team_guid = ? AND seizoen = ? AND bron = 'vbl'`)
    .bind(ploeg.guid, seizoen)
    .all();

  const plan = maakWedstrijdplan(gevonden, bestaand.results ?? [], periodes, brusselDatum());
  plan.ander_seizoen = alles.length - gevonden.length;

  if (!uitvoeren) return { ploeg: ploeg.guid, naam: ploeg.naam, ...plan };

  const wijzig = (w) =>
    db
      .prepare(
        `UPDATE wedstrijden
            SET datum = ?, begin = ?, thuis = ?, tegenstander = ?, locatie_tekst = ?,
                vbl_acc_guid = ?, uitslag = ?, wijzigingshash = ?, status = 'gepland',
                bij_bond = 1, laatst_gezien = datetime('now')
          WHERE wedstrijd_guid = ? AND team_guid = ?`
      )
      .bind(
        w.datum, w.begin, w.thuis ? 1 : 0, w.tegenstander, w.locatie_tekst, w.vbl_acc_guid,
        // Tot 0.32.0 ontbrak de uitslag hier: wijzigde er tegelijk iets anders
        // (in 0.30.1 bij elke thuiswedstrijd de tegenstander), dan kwam de
        // uitslag pas een synchronisatie later binnen.
        w.uitslag, w.hash, w.wedstrijd_guid, ploeg.guid
      );

  // Alles van één ploeg in één bundel (zie bundel.js).
  const opdrachten = [];
  for (const w of plan.nieuw) {
    opdrachten.push(
      db
        .prepare(
          `INSERT INTO wedstrijden
                 (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander,
                  locatie_tekst, vbl_acc_guid, uitslag, wijzigingshash, laatst_gezien)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        )
        .bind(
          w.wedstrijd_guid, ploeg.guid, seizoen, w.datum, w.begin, w.thuis ? 1 : 0,
          w.tegenstander, w.locatie_tekst, w.vbl_acc_guid, w.uitslag, w.hash
        )
    );
    // De open taakslots (T1) ontstaan hier meteen mee — eerst de behoefte,
    // dan de invulling. Geen taken bij een onbekende categorie: liever niets
    // dan verkeerd gokken (zie wedstrijdtaken.js). Het id zoekt D1 zelf op:
    // binnen een bundel is het hier nog niet gekend.
    for (const taak of takenVoorWedstrijd({ categorie: ploeg.categorie, thuis: w.thuis })) {
      opdrachten.push(
        db
          .prepare(
            `INSERT INTO wedstrijdtaken (wedstrijd_id, taak)
             SELECT id, ? FROM wedstrijden WHERE wedstrijd_guid = ? AND team_guid = ?`
          )
          .bind(taak, w.wedstrijd_guid, ploeg.guid)
      );
    }
  }

  // Geen bericht (stille periode), maar op een andere dag geldt een antwoord
  // evenmin nog: dan staat de vraag gewoon weer open.
  for (const w of plan.gewijzigd) if (!w.meldbaar) opdrachten.push(wijzig(w), ...bijAndereDag(db, { ...w, id: w.was.id }));

  for (const w of plan.uitslag_bijgewerkt) {
    opdrachten.push(
      db
        .prepare(`UPDATE wedstrijden SET uitslag = ?, laatst_gezien = datetime('now') WHERE wedstrijd_guid = ? AND team_guid = ?`)
        .bind(w.uitslag, w.wedstrijd_guid, ploeg.guid)
    );
  }

  // Een onvolledige wedstrijd (datum of uur weg bij de bond) is wel gezien:
  // ze houdt haar gekende moment, maar telt niet als verdwenen. Als één
  // JSON-parameter: D1 staat er honderd toe per opdracht.
  const metGuids = (sql, lijst) => {
    if (lijst.length) opdrachten.push(db.prepare(sql).bind(ploeg.guid, JSON.stringify(lijst.map((w) => w.wedstrijd_guid))));
  };
  metGuids(
    `UPDATE wedstrijden SET laatst_gezien = datetime('now')
      WHERE team_guid = ? AND wedstrijd_guid IN (SELECT value FROM json_each(?))`,
    [...plan.ongewijzigd, ...plan.onvolledig]
  );
  metGuids(
    `UPDATE wedstrijden SET bij_bond = 0 WHERE team_guid = ? AND wedstrijd_guid IN (SELECT value FROM json_each(?))`,
    plan.verdwenen
  );
  await voerBundelUit(db, opdrachten);

  // Wat gemeld moet worden, wacht op de andere ploegen: verwerkMeldbaar().
  const meldbaar = plan.gewijzigd.filter((w) => w.meldbaar).map((w) => ({
    rij: { ...w, id: w.was.id, ploeg, antwoorden: ploeg.opgave_toegelaten_wedstrijd === 1, selectie: ploeg.selectie_aan === 1 && w.was.selectie_gepubliceerd === 1 },
    opdracht: wijzig(w),
  }));
  return { ploeg: ploeg.guid, naam: ploeg.naam, ...plan, meldbaar, uit: gevonden };
}

/**
 * De wijzigingen van alle ploegen samen bewaren en melden, vlak na elkaar.
 * Breekt de Worker vroeger af, dan ziet de volgende ronde ze nog altijd als
 * gewijzigd, en mist niemand zijn bericht.
 */
async function verwerkMeldbaar(ctx, meldbaar) {
  const { db } = ctx;
  if (!meldbaar.length) return;
  const rijen = meldbaar.map((m) => m.rij);
  await voerBundelUit(db, meldbaar.flatMap((m) => [m.opdracht, ...bijAndereDag(db, m.rij)]));
  let uit = { per: new Map() };
  try {
    const uitgezet = await modulesUit(db);
    // Zolang YOAssist de officials verwittigt, doet TeamAssist dat niet ook.
    uit = await meldWedstrijden(ctx, rijen, {
      officials: !uitgezet.has('officials') && (await instellingLezen(db, 'officials_automatisch', '0')) === '1', ploegwerking: !uitgezet.has('ploegwerking'),
    });
  } catch (e) {
    await logSchrijf(db, { soort: 'fout', wat: 'gewijzigde wedstrijden melden mislukt', details: String(e?.message ?? e), afgehandeld: 0 });
  }
  await logSchrijfAlle(db, rijen.map((w) => {
    const aantal = uit.per.get(w.id) ?? 0;
    const oud = !vraagtAandacht(w);
    return {
      soort: 'sync',
      wat: `wedstrijd gewijzigd: ${w.wedstrijd_guid}`,
      details: `${w.ploeg.naam}: was ${w.was.datum} ${w.was.begin}, wordt ${w.datum} ${w.begin} — ${oud ? 'al gespeeld, geen bericht' : `${aantal} verwittigd`}`,
      afgehandeld: oud || aantal > 0 ? 1 : 0,
    };
  }));
}

/**
 * Mijn club (T7): wie een ploeg 'op de hoogte houdt', krijgt na een ophaling
 * één bericht met alles wat er voor zijn ploegen veranderde — een gewijzigde
 * datum, uur of zaal, of een nieuwe uitslag. Enkel als er iets is. Een fout
 * hier laat de synchronisatie zelf niet mislukken: die is dan al gebeurd.
 */
export async function verwittigVolgers(ctx, ploegen, uitslagen) {
  const { db } = ctx;
  try {
    const opGuid = new Map(ploegen.map((p) => [p.guid, p]));
    const regels = uitslagen
      .filter((u) => u.status !== 'fout' && opGuid.has(u.ploeg))
      .flatMap((u) => volgerRegels(opGuid.get(u.ploeg), u));
    if (!regels.length) return 0;
    const volgers = await db
      .prepare(
        `SELECT m.persoon_id, m.team_guid FROM mijnclub_ploegen m
           JOIN personen p ON p.id = m.persoon_id
          WHERE m.op_de_hoogte = 1 AND p.actief = 1`
      )
      .all();
    const perPersoon = bundelPerPersoon(regels, volgers.results ?? []);
    // Niet dringend: wie erbij moet zijn, krijgt een eigen bericht.
    if (perPersoon.size) await verwittigBundel(ctx, [...perPersoon].map(([persoon_id, lijst]) => ({
      persoon_id,
      onderwerp: `Mijn club — ${lijst.length === 1 ? '1 wijziging' : `${lijst.length} wijzigingen`}`,
      kort: lijst.length === 1 ? lijst[0] : `${lijst.length} wijzigingen bij de ploegen die je volgt`,
      inhoud: `Bij de ploegen die je volgt in Mijn club:\n\n${lijst.map((r) => `• ${r}`).join('\n')}`,
    })), { soort: 'wedstrijd', dringend: false });
    return perPersoon.size;
  } catch (e) {
    await logSchrijf(db, { soort: 'fout', wat: 'Mijn club: volgers verwittigen mislukt', details: String(e.message), afgehandeld: 0 });
    return 0;
  }
}

export async function wedstrijdenSync(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const url = new URL(request.url);
  const uitvoeren = url.searchParams.get('uitvoeren') === '1';
  const alleen = url.searchParams.get('team');

  const ploegen = await gevolgdePloegen(db, seizoen.code, alleen);
  if (!ploegen.length) return fout(400, 'er is geen enkele gevolgde ploeg om te synchroniseren');

  const periodes = await stillePeriodes(db);
  const uitslagen = [];
  const teMelden = [];
  const gezien = [];
  for (const ploeg of ploegen) {
    try {
      const { meldbaar = [], uit: gevonden = [], ...uit } = await verwerkPloeg(ctx, ploeg, seizoen.code, uitvoeren, periodes);
      teMelden.push(...meldbaar);
      gezien.push(...gevonden);
      uitslagen.push(uit);
    } catch (e) {
      uitslagen.push({ ploeg: ploeg.guid, naam: ploeg.naam, status: 'fout', melding: e.message });
      await logSchrijf(db, {
        soort: 'fout', wie: persoon.id, wat: 'wedstrijden ophalen mislukt',
        details: `${ploeg.guid} — ${e.message}`, afgehandeld: 0,
      });
    }
  }

  const tel = (veld) => uitslagen.reduce((n, u) => n + (u[veld]?.length ?? 0), 0);
  const totalen = {
    nieuw: tel('nieuw'), gewijzigd: tel('gewijzigd'), ongewijzigd: tel('ongewijzigd'),
    uitslag_bijgewerkt: tel('uitslag_bijgewerkt'), verdwenen: tel('verdwenen'),
    onvolledig: tel('onvolledig'), zonder_moment: tel('zonder_moment'),
    ander_seizoen: uitslagen.reduce((n, u) => n + (u.ander_seizoen ?? 0), 0),
  };

  if (uitvoeren) {
    await verwerkMeldbaar(ctx, teMelden);
    const taken = await werkTakenBij(db, seizoen.code, ploegen.map((p) => p.guid), brusselDatum());
    await onthoudZalen(db, gezien);
    if (!(await modulesUit(db)).has('kalender')) await verwittigVolgers(ctx, ploegen, uitslagen);
    await logSchrijf(db, {
      soort: 'sync', wie: persoon.id, wat: 'wedstrijden gesynchroniseerd',
      details: `${ploegen.length} ploegen: ${totalen.nieuw} nieuw, ${totalen.gewijzigd} gewijzigd, ` +
        `${totalen.uitslag_bijgewerkt} uitslagen bijgewerkt` +
        (taken.erbij + taken.weg ? `; taken: ${taken.erbij} erbij, ${taken.weg} niet meer nodig` : '') +
        (totalen.zonder_moment ? `; ${totalen.zonder_moment} nog zonder datum of uur bij de bond` : '') +
        (totalen.ander_seizoen ? `; ${totalen.ander_seizoen} van een ander seizoen overgeslagen` : ''),
    });
  }

  return json({ droogloop: !uitvoeren, seizoen: seizoen.code, totalen, ploegen: uitslagen });
}

export async function wedstrijdenTonen(ctx) {
  const { db, request, seizoen } = ctx;
  const team = new URL(request.url).searchParams.get('team');
  if (!team) return fout(400, 'team ontbreekt');

  const rijen = await db
    .prepare(
      // De naam van de ploeg erbij, voor de kaart (T21).
      `SELECT w.*, t.naam AS ploeg_naam, t.naam_kort, t.afspraak_minuten, rt.minuten AS reistijd, n.tekst AS nota, o.forfait
         FROM wedstrijden w
         LEFT JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         LEFT JOIN reistijden rt ON rt.acc_guid = w.vbl_acc_guid
         LEFT JOIN activiteit_notas n ON n.soort = 'wedstrijd' AND n.activiteit_id = w.id
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE w.team_guid = ? AND w.seizoen = ?
        ORDER BY w.datum, w.begin`
    )
    .bind(team, seizoen.code)
    .all();

  // Hoe het met het vervoer staat, voor de coach (S3, 0.88.0).
  const vandaag = brusselDatum();
  const weg = !ctx.rechten?.heeftModule('ploegwerking') ? [] : (rijen.results ?? []).filter((w) => w.thuis === 0 && w.datum >= vandaag && w.bij_bond === 1 && !GAAT_NIET_DOOR.includes(w.status)).map((w) => w.id);
  const vervoer = await vervoerKort(db, weg, []);

  return json({
    verloop: await verloopStand(ctx),
    wedstrijden: (rijen.results ?? []).map(({ afspraak_minuten, reistijd, ...w }) => ({
      ...w, verloop: kanVerloop(w), vervoer: vervoer.has(w.id) ? { ...vervoer.get(w.id), geregeld: false } : null, afspraak: afspraakVan({ ...w, afspraak_minuten, reistijd }),
    })),
  });
}
