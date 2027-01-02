// Wedstrijdtaken (T1): tafeltaken bij een wedstrijd.
//
// De taakslots zelf ontstaan automatisch bij de wedstrijdsynchronisatie (zie
// wedstrijden.js en wedstrijdtaken.js). Deze routes tonen ze en laten een
// beheerder ze invullen — dezelfde kring als de selectie
// (team.selectie.beheren), geen apart recht.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf, vandaagAl } from '../../lib/logboek.js';
import { verwittig } from '../../lib/verwittigen.js';
import { magBijActiviteit } from '../../lib/rechten.js';
import { brusselDatum, dagTekst, plusDagen } from '../../lib/klok.js';
import { GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';
import { haalAanwezigWeg, zetAanwezig } from '../../lib/taakaanwezig.js';
import { AANSLUITEN_STANDAARD, ACHTTIEN_HEM, ACHTTIEN_JIJ, NIET_VOOR_HEM, NIET_VOOR_JOU, taakRegel } from '../../lib/taakregels.js';
import { instellingLezen } from './instellingen.js';

export const TAAKNAMEN = {
  // Namen volgens Jurgen (S7, 0.81.0); de codes in de databank bleven.
  klok: 'Tijdopnemer',
  '24seconden': '24 seconden',
  tablet: 'DWF/aantekenaar',
  ploegafgevaardigde: 'Ploegafgevaardigde',
};

/** Tot zoveel dagen vooraf geeft een ouder een taak zelf terug; daarna meldt hij een probleem, want dan moet iemand het weten. */
export const TERUG_TOT_DAGEN = 2;

const wanneer = (t) => `de wedstrijd van ${dagTekst(t.datum)} om ${t.begin}${t.tegenstander ? ` tegen ${t.tegenstander}` : ''}`;

/** De weigering (S130). Zonder lidnummer hoort er een verwijzing bij: hoe sluit je aan? */
const weiger = async (db, niet, teksten) =>
  fout(409, teksten[niet], niet === 'lidnummer' ? { reden: niet, aansluiten: (await instellingLezen(db, 'aansluiten_adres', '')) || AANSLUITEN_STANDAARD } : { reden: niet });

const NIET_DOOR = GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ');
const PROBLEEM = 'probleem gemeld bij wedstrijdtaak';
const PROBLEMEN_PER_DAG = 5;

/** Alle taakslots van een wedstrijd, met naam van wie is toegewezen. */
export async function wedstrijdtakenTonen(ctx) {
  const { db, request } = ctx;
  const url = new URL(request.url);
  const wedstrijdId = url.searchParams.get('wedstrijd_id');
  if (!wedstrijdId) return fout(400, 'wedstrijd_id ontbreekt');

  const wed = await db.prepare(`SELECT id, team_guid, seizoen, datum FROM wedstrijden WHERE id = ?`).bind(wedstrijdId).first();
  if (!wed) return fout(404, 'die wedstrijd bestaat niet');
  if (!magBijActiviteit(ctx, 'team.selectie.beheren', wed)) return fout(403, 'geen recht op deze ploeg');

  const taken = await db
    .prepare(
      `SELECT t.id, t.taak, t.persoon_id, t.probleem_gemeld, t.probleem_reden,
              p.voornaam, p.achternaam, p.lid_nr, p.lid_club, p.geboortedatum
         FROM wedstrijdtaken t
         LEFT JOIN personen p ON p.id = t.persoon_id
        WHERE t.wedstrijd_id = ?
        ORDER BY t.taak`
    )
    .bind(wedstrijdId)
    .all();

  return json({
    wedstrijd_id: Number(wedstrijdId),
    taken: (taken.results ?? []).map((t) => ({
      id: t.id,
      taak: t.taak,
      taak_naam: TAAKNAMEN[t.taak] ?? t.taak,
      persoon_id: t.persoon_id,
      persoon_naam: t.persoon_id ? `${t.voornaam} ${t.achternaam}`.trim() : null,
      probleem_gemeld: Boolean(t.probleem_gemeld),
      probleem_reden: t.probleem_reden,
      // Wie de taak al had voor de regel er was, blijft staan; de coach ziet wel wat er scheelt.
      let_op: t.persoon_id ? NIET_VOOR_HEM[taakRegel(t, t.taak, wed.datum).niet] ?? null : null,
    })),
  });
}

/**
 * Wijst een persoon toe aan een taakslot. Om het even welk actief clublid
 * komt in aanmerking — geen beperking tot ouders van spelers in dat team
 * (bevestigd bij het uitklaren van dit punt). Wel wie ze volgens de regels van de
 * bond mag doen (S130, taakregels.js), en hoogstens één taak per persoon
 * bij dezelfde wedstrijd (Jurgen, 0.98.6), en wie een taak doet, is er.
 */
export async function wedstrijdtaakToewijzen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const { wedstrijdtaak_id, persoon_id } = body ?? {};
  // `null` is een keuze (niemand, 0.81.0); een veld dat ontbreekt niet.
  if (!wedstrijdtaak_id || (persoon_id !== null && !persoon_id)) return fout(400, 'wedstrijdtaak_id en persoon_id zijn verplicht');

  const taak = await db
    .prepare(
      `SELECT t.id, t.taak, t.wedstrijd_id, t.persoon_id AS was, w.team_guid, w.seizoen, w.datum, w.begin, w.tegenstander
         FROM wedstrijdtaken t
         JOIN wedstrijden w ON w.id = t.wedstrijd_id
        WHERE t.id = ?`
    )
    .bind(wedstrijdtaak_id)
    .first();
  if (!taak) return fout(404, 'die wedstrijdtaak bestaat niet');
  if (!magBijActiviteit(ctx, 'team.selectie.beheren', taak)) return fout(403, 'geen recht op deze ploeg');

  let letOp = null;
  if (persoon_id !== null) {
    const persoonRij = await db.prepare(`SELECT id, actief, is_testpersoon, lid_nr, lid_club, geboortedatum FROM personen WHERE id = ?`).bind(persoon_id).first();
    if (!persoonRij) return fout(404, 'die persoon bestaat niet');
    if (persoonRij.is_testpersoon) return fout(400, 'de testpersoon kan geen taak krijgen: die komt in de echte lijsten');
    if (!persoonRij.actief) return fout(400, 'die persoon is niet actief');
    const regel = taakRegel(persoonRij, taak.taak, taak.datum);
    if (regel.niet) return weiger(db, regel.niet, NIET_VOOR_HEM);
    if (regel.zonderDatum) letOp = ACHTTIEN_HEM;
  }

  // Dezelfde persoon opnieuw bewaren wist enkel een gemeld probleem; zijn tijdstip blijft.
  if (taak.was && taak.was !== persoon_id) await haalAanwezigWeg(db, taak.id);
  const uit = await db
    .prepare(
      `UPDATE wedstrijdtaken
          SET toegewezen_tijdstip = CASE WHEN persoon_id = ?1 THEN toegewezen_tijdstip ELSE datetime('now') END,
              persoon_id = ?1, toegewezen_door = ?2, probleem_gemeld = 0, probleem_reden = NULL, probleem_tijdstip = NULL
        WHERE id = ?3
          AND NOT EXISTS (SELECT 1 FROM wedstrijdtaken a WHERE a.wedstrijd_id = ?4 AND a.persoon_id = ?1 AND a.id <> ?3)`
    )
    .bind(persoon_id, persoon_id === null ? null : beheerder.id, taak.id, taak.wedstrijd_id)
    .run();
  if (!uit.meta?.changes) {
    if (taak.was) await zetAanwezig(db, taak.id);
    return fout(409, 'die persoon heeft al een andere taak bij deze wedstrijd');
  }
  if (persoon_id !== null) await zetAanwezig(db, taak.id);

  const taaknaam = TAAKNAMEN[taak.taak] ?? taak.taak;
  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: persoon_id === null ? 'wedstrijdtaak vrijgemaakt' : 'wedstrijdtaak toegewezen',
    details: `${taaknaam} → ${persoon_id ?? 'niemand'} (wedstrijd ${taak.wedstrijd_id})`,
  });

  // Wie de taak had, moet weten dat hij niet meer verwacht wordt — zeker als hij
  // ze zelf opnam. Tot 0.81.0 hoorde hij niets.
  if (taak.was && taak.was !== persoon_id && taak.was !== beheerder.id) {
    await verwittig(ctx, {
      persoon_id: taak.was, onderwerp: `Taak vervallen — ${taaknaam}`, soort: 'taak', activiteit: `wedstrijd:${taak.wedstrijd_id}`,
      inhoud: `Je doet ${taaknaam} niet meer bij ${wanneer(taak)}. ${persoon_id === null ? 'De begeleiding maakte de taak weer vrij.' : 'De begeleiding duidde iemand anders aan.'}`,
    });
  }
  // Dezelfde persoon opnieuw aanduiden wist enkel een gemeld probleem: geen tweede bericht.
  if (persoon_id !== null && persoon_id !== taak.was) {
    await verwittig(ctx, {
      persoon_id, onderwerp: `Taak toegewezen — ${taaknaam}`, soort: 'taak', activiteit: `wedstrijd:${taak.wedstrijd_id}`,
      inhoud: `Je bent aangeduid voor ${taaknaam} bij ${wanneer(taak)}.` +
        (letOp ? '\n\nEen ploegafgevaardigde moet minstens 18 jaar zijn. Ben je dat nog niet, laat het dan weten aan de begeleiding.' : ''),
    });
  }

  return json({ id: taak.id, taak: taak.taak, persoon_id, let_op: letOp });
}

/**
 * De kandidaten voor een wedstrijdtaak: elk actief clublid, enkel id en naam.
 *
 * Een eigen route in plaats van `/api/admin/personen` (personenZoeken): die
 * vraagt `personen.beheren`, wat een coach niet heeft, en weigert bewust een
 * volledige lijst zonder zoekterm terug te geven. Hier is een volledige lijst
 * net wel nodig — T1 klaarde uit dat om het even welk actief clublid in
 * aanmerking komt — maar dan zonder de gevoelige velden die personenZoeken
 * wél meegeeft (e-mail, geboortedatum, lidnummer, rel_guid). Enkel wat een
 * keuzelijst nodig heeft, en waarom iemand een taak niet kan doen (S130): `niet.tafel`
 * en `niet.ploegafgevaardigde`.
 *
 * `ouder`: van een speler van deze ploeg; die staan bovenaan, wie het minst deed eerst.
 * `keer`: bij hoeveel andere wedstrijden iemand dit seizoen al een taak had (S79, 0.97.0).
 * De app verdeelt niets zelf: dat besliste Jurgen bij S7.
 */
export async function taakKandidaten(ctx) {
  const { db, request } = ctx;
  const wedstrijdId = new URL(request.url).searchParams.get('wedstrijd_id');
  if (!wedstrijdId) return fout(400, 'wedstrijd_id ontbreekt');

  const wed = await db.prepare(`SELECT team_guid, seizoen, datum FROM wedstrijden WHERE id = ?`).bind(wedstrijdId).first();
  if (!wed) return fout(404, 'die wedstrijd bestaat niet');
  if (!magBijActiviteit(ctx, 'team.selectie.beheren', wed)) return fout(403, 'geen recht op deze ploeg');

  const rijen = await db
    .prepare(
      `WITH beurten AS (
         SELECT t.persoon_id, count(DISTINCT t.wedstrijd_id) AS keer FROM wedstrijden w JOIN wedstrijdtaken t ON t.wedstrijd_id = w.id
          WHERE w.seizoen = ?2 AND w.id <> ?3 AND w.bij_bond = 1 AND w.status NOT IN (${NIET_DOOR}) AND t.persoon_id IS NOT NULL GROUP BY t.persoon_id)
       , ouders AS (
         SELECT DISTINCT ok.ouder_id AS id FROM team_spelers ts JOIN personen k ON k.id = ts.persoon_id AND k.actief = 1 AND k.is_testpersoon = 0
           JOIN ouder_kind ok ON ok.kind_id = ts.persoon_id WHERE ts.team_guid = ?1 AND ts.seizoen = ?2)
       SELECT p.id, p.voornaam, p.achternaam, p.lid_nr, p.lid_club, p.geboortedatum, p.id IN (SELECT id FROM ouders) AS ouder, coalesce(b.keer, 0) AS keer
         FROM personen p LEFT JOIN beurten b ON b.persoon_id = p.id
        WHERE p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY ouder DESC, CASE WHEN p.id IN (SELECT id FROM ouders) THEN coalesce(b.keer, 0) ELSE 0 END, lower(p.achternaam), lower(p.voornaam)`
    )
    .bind(wed.team_guid, wed.seizoen, Number(wedstrijdId))
    .all();

  const waarom = (p, taak) => taakRegel(p, taak, wed.datum).niet ?? undefined;
  return json({
    kandidaten: (rijen.results ?? []).map(({ lid_nr, lid_club, geboortedatum, ...p }) => {
      const wie = { lid_nr, lid_club, geboortedatum };
      return { ...p, ouder: p.ouder === 1, niet: { tafel: waarom(wie, 'klok'), ploegafgevaardigde: waarom(wie, 'ploegafgevaardigde') } };
    }),
  });
}

/**
 * Een toegewezen persoon kan zijn taak niet zelf wijzigen, wel een probleem
 * melden — hetzelfde patroon als aanwezigheid. Gaat naar de begeleiding van
 * dat team (COACH/COORD/PLOEGV), niet naar de persoon zelf.
 */
export async function wedstrijdtaakProbleemMelden(ctx) {
  const { db, persoon, request } = ctx;
  const body = await leesJson(request);
  const { wedstrijdtaak_id } = body ?? {};
  const reden = String(body?.reden ?? '').trim().slice(0, 500);
  if (!wedstrijdtaak_id || !reden) return fout(400, 'wedstrijdtaak_id en reden zijn verplicht');

  const taak = await db
    .prepare(
      `SELECT t.id, t.taak, t.persoon_id, t.wedstrijd_id, w.team_guid, w.seizoen, w.datum, w.begin
         FROM wedstrijdtaken t
         JOIN wedstrijden w ON w.id = t.wedstrijd_id
        WHERE t.id = ?`
    )
    .bind(wedstrijdtaak_id)
    .first();
  if (!taak) return fout(404, 'die wedstrijdtaak bestaat niet');
  if (taak.persoon_id !== persoon.id) return fout(403, 'dit is niet jouw taak');
  // Elke melding is een bericht aan de hele begeleiding (0.96.0).
  if ((await vandaagAl(db, persoon.id, PROBLEEM)) >= PROBLEMEN_PER_DAG) return fout(429, 'je meldde vandaag al genoeg; spreek de begeleiding rechtstreeks aan');

  await db
    .prepare(
      `UPDATE wedstrijdtaken
          SET probleem_gemeld = 1, probleem_reden = ?, probleem_tijdstip = datetime('now')
        WHERE id = ?`
    )
    .bind(reden, wedstrijdtaak_id)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: PROBLEEM,
    details: `${TAAKNAMEN[taak.taak] ?? taak.taak} (wedstrijd ${taak.wedstrijd_id}): ${reden}`,
    afgehandeld: 0,
  });

  const begeleiding = await db
    .prepare(
      `SELECT DISTINCT persoon_id FROM rollen
        WHERE team_guid = ? AND seizoen = ? AND rol IN ('COORD', 'COACH', 'PLOEGV')`
    )
    .bind(taak.team_guid, taak.seizoen)
    .all();

  const onderwerp = `Probleem gemeld — ${TAAKNAMEN[taak.taak] ?? taak.taak}`;
  const inhoud = `Er is een probleem gemeld bij ${TAAKNAMEN[taak.taak] ?? taak.taak} voor de wedstrijd van ${dagTekst(taak.datum)} om ${taak.begin}: ${reden}`;
  for (const rij of begeleiding.results ?? []) {
    await verwittig(ctx, { persoon_id: rij.persoon_id, onderwerp, inhoud, soort: 'taak', activiteit: `wedstrijd:${taak.wedstrijd_id}` });
  }

  return json({ id: taak.id, probleem_gemeld: true });
}

const taakMetWedstrijd = (db, id) =>
  db
    .prepare(
      `SELECT t.id, t.taak, t.persoon_id, t.toegewezen_door, t.wedstrijd_id, w.team_guid, w.seizoen, w.datum, w.begin, w.status, w.bij_bond
         FROM wedstrijdtaken t JOIN wedstrijden w ON w.id = t.wedstrijd_id
        WHERE t.id = ?`
    )
    .bind(id)
    .first();

/**
 * Een ouder neemt zelf een vrije taak op, bij een ploeg van zijn kind (S7, 0.81.0).
 *
 * Voor zichzelf, nooit voor iemand anders: wie, komt uit het token. Eén taak per
 * wedstrijd, want niemand zit tegelijk aan de tijd en de 24 seconden.
 */
export async function wedstrijdtaakOpnemen(ctx) {
  const { db, persoon, request } = ctx;
  const { wedstrijdtaak_id } = (await leesJson(request)) ?? {};
  if (!wedstrijdtaak_id) return fout(400, 'wedstrijdtaak_id ontbreekt');
  const taak = await taakMetWedstrijd(db, wedstrijdtaak_id);
  if (!taak) return fout(404, 'die taak bestaat niet');
  if (!magBijActiviteit(ctx, 'team.taak.opnemen', taak)) return fout(403, 'dit kan enkel een ouder van een speler van deze ploeg');
  if (persoon.is_testpersoon) return fout(400, 'de testpersoon kan geen taak krijgen: die komt in de echte lijsten');
  if (taak.datum < brusselDatum()) return fout(409, 'deze wedstrijd is voorbij');
  if (taak.bij_bond !== 1 || GAAT_NIET_DOOR.includes(taak.status)) return fout(409, 'deze wedstrijd gaat niet door');

  const regel = taakRegel(persoon, taak.taak, taak.datum);
  if (regel.niet) return weiger(db, regel.niet, NIET_VOOR_JOU);

  // Beide voorwaarden in de opdracht zelf: twee ouders tikken soms op hetzelfde moment.
  const uit = await db
    .prepare(
      `UPDATE wedstrijdtaken
          SET persoon_id = ?1, toegewezen_door = ?1, toegewezen_tijdstip = datetime('now'),
              probleem_gemeld = 0, probleem_reden = NULL, probleem_tijdstip = NULL
        WHERE id = ?2 AND persoon_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM wedstrijdtaken a WHERE a.wedstrijd_id = ?3 AND a.persoon_id = ?1)`
    )
    .bind(persoon.id, taak.id, taak.wedstrijd_id)
    .run();
  if (!uit.meta?.changes) {
    const nu = await taakMetWedstrijd(db, taak.id);
    return fout(409, nu?.persoon_id && nu.persoon_id !== persoon.id ? 'iemand anders was net voor' : 'je hebt al een taak bij deze wedstrijd');
  }
  await zetAanwezig(db, taak.id);
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'wedstrijdtaak zelf opgenomen',
    details: `${TAAKNAMEN[taak.taak] ?? taak.taak} (wedstrijd ${taak.wedstrijd_id})`,
  });
  return json({ id: taak.id, taak: taak.taak, let_op: regel.zonderDatum ? ACHTTIEN_JIJ : null });
}

/** Kan iemand deze taak nog zelf teruggeven? Enkel wat hij zelf opnam, en niet op het laatste moment. */
export const magTeruggeven = (t, wie, vandaag = brusselDatum()) =>
  t.persoon_id === wie && t.toegewezen_door === wie && t.datum >= plusDagen(vandaag, TERUG_TOT_DAGEN);

export async function wedstrijdtaakTeruggeven(ctx) {
  const { db, persoon, request } = ctx;
  const { wedstrijdtaak_id } = (await leesJson(request)) ?? {};
  if (!wedstrijdtaak_id) return fout(400, 'wedstrijdtaak_id ontbreekt');
  const taak = await taakMetWedstrijd(db, wedstrijdtaak_id);
  if (!taak) return fout(404, 'die taak bestaat niet');
  if (taak.persoon_id !== persoon.id) return fout(403, 'dit is niet jouw taak');
  if (!magTeruggeven(taak, persoon.id)) return fout(409, 'teruggeven kan niet meer. Meld een probleem, dan weet de begeleiding het');
  await haalAanwezigWeg(db, taak.id);
  await db
    .prepare(
      `UPDATE wedstrijdtaken SET persoon_id = NULL, toegewezen_door = NULL, toegewezen_tijdstip = NULL,
              probleem_gemeld = 0, probleem_reden = NULL, probleem_tijdstip = NULL
        WHERE id = ? AND persoon_id = ?`
    )
    .bind(taak.id, persoon.id)
    .run();
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'wedstrijdtaak teruggegeven',
    details: `${TAAKNAMEN[taak.taak] ?? taak.taak} (wedstrijd ${taak.wedstrijd_id})`,
  });
  return json({ id: taak.id });
}
