// De herinnering voor de aanwezigheid (0.56.0).
//
// Wie nog niet zei of hij komt, krijgt één herinnering: de avond voor de dag
// waarop de opgavetermijn sluit. Voor een training met een termijn van een uur
// is dat de avond ervoor; bij een ploeg met selectie (48 uur) is dat voor een
// wedstrijd op zaterdag de woensdagavond. De begeleiding zet het per ploeg aan.
//
// Eén bericht per speler, ook als hij in twee ploegen speelt of als er meer dan
// één activiteit is. De ouders krijgen het mee volgens hun eigen regels
// (verwittigen.js).
//
// Elke activiteit heeft precies één avond, dus wie geen antwoord geeft, hoort er
// vanzelf maar één keer over. Loopt de taak door een storing twee keer op
// dezelfde avond, dan houdt taak_runs de tweede tegen.

import { antwoordSleutel, maakLink, linkRegels } from './antwoordlink.js';
import { appAdres } from './adres.js';
import { verwittigBundel } from './verwittigen.js';
import { alsTijd } from './maildienst.js';
import { logSchrijf } from './logboek.js';
import { FORFAIT, opgaveSluit } from './aanwezigheidregels.js';
import { brusselDatum, brusselTijd, dagTekst, plusDagen } from './klok.js';

// Meer kan het gratis plan van Resend op één dag niet versturen. Wat erboven zit,
// komt in het logboek.
export const MAX_PERSONEN = 100;
// Verder vooruit kijken heeft geen zin: niemand zet een termijn van drie weken.
const DAGEN_VOORUIT = 21;

/** 'Training U14 A' of 'U14 A tegen Lier'. */
export const activiteitNaam = (r) => (r.soort === 'training'
  ? `Training ${r.naam_kort || r.ploeg_naam}`
  : `${r.naam_kort || r.ploeg_naam} tegen ${r.tegenstander ?? '?'}`);

const regelVan = (a) => `${a.naam}: ${dagTekst(a.datum)} om ${a.begin}${a.plaats ? `, ${a.plaats}` : ''} — antwoord ${a.sluit}`;

/**
 * De mail zelf (0.66.0): dezelfde tekst, met bij elke activiteit de twee
 * links van wie de mail krijgt. In Mijn berichten staan die links niet: daar
 * leest ook een ander gezinslid mee.
 */
export async function mailOpgave(sleutel, { persoon, voornaam, activiteiten }, ontvanger, { test, app }) {
  const delen = [];
  for (const a of activiteiten) {
    const link = await maakLink(sleutel, { soort: a.soort, id: a.id, persoon, door: ontvanger.id, email: ontvanger.email, test });
    delen.push(`${regelVan(a)}\n${linkRegels(link, app)}`);
  }
  return `Dag${voornaam ? ` ${voornaam}` : ''},\n\nJe zei nog niet of je komt. Antwoorden kan meteen hier, zonder aan te melden:\n\n${delen.join('\n\n')}\n\n` +
    `Stuur deze mail niet door: wie de links heeft, kan in jouw plaats antwoorden.\n\nLiever in de app? ${app}`;
}

/** De tekst van de herinnering, voor alle activiteiten van één speler samen. */
export function tekstOpgave({ voornaam, activiteiten }, app) {
  const regels = activiteiten.map((a) => `- ${regelVan(a)}`);
  const een = activiteiten.length === 1;
  return {
    onderwerp: een ? `Kom je? ${activiteiten[0].naam}, ${dagTekst(activiteiten[0].datum)}` : `Kom je? ${activiteiten.length} keer nog geen antwoord`,
    inhoud: `Dag${voornaam ? ` ${voornaam}` : ''},\n\nJe zei nog niet of je komt:\n\n${regels.join('\n')}\n\n` +
      'Tik in de app bij Mijn agenda op Aanwezig of Afwezig: ' + app,
    kort: een ? `Kom je? ${activiteiten[0].naam}, ${dagTekst(activiteiten[0].datum)} om ${activiteiten[0].begin}` : `Kom je? ${activiteiten.length} keer nog geen antwoord`,
  };
}

/** Alles waarvan het opgeven op de dag na `vandaag` sluit, voor ploegen die het aanzetten. */
async function activiteitenDieSluiten(db, seizoen, vandaag) {
  const tot = plusDagen(vandaag, DAGEN_VOORUIT);
  const rijen = (
    await db
      .prepare(
        `SELECT 'training' AS soort, a.id, a.team_guid, a.datum, a.begin, coalesce(z.naam, a.locatie_tekst) AS plaats,
                NULL AS tegenstander, t.naam AS ploeg_naam, t.naam_kort, t.opgave_termijn_training_uren AS termijn, 0 AS selectie
           FROM trainingen a
           JOIN teams t ON t.guid = a.team_guid AND t.seizoen = a.seizoen
           LEFT JOIN zalen z ON z.id = a.zaal_id
          WHERE a.seizoen = ?1 AND a.datum > ?2 AND a.datum <= ?3 AND a.status IN ('gepland', 'verplaatst')
            AND t.herinnering_opgave = 1 AND t.opgave_toegelaten_training = 1
         UNION ALL
         SELECT 'wedstrijd', w.id, w.team_guid, w.datum, w.begin, w.locatie_tekst,
                w.tegenstander, t.naam, t.naam_kort, t.opgave_termijn_wedstrijd_uren,
                CASE WHEN t.selectie_aan = 1 AND w.selectie_gepubliceerd = 1 THEN 1 ELSE 0 END
           FROM wedstrijden w
           JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
          WHERE w.seizoen = ?1 AND w.datum > ?2 AND w.datum <= ?3 AND w.status IN ('gepland', 'verplaatst')
            AND w.bij_bond = 1 AND ${FORFAIT} IS NULL
            AND t.herinnering_opgave = 1 AND t.opgave_toegelaten_wedstrijd = 1
          ORDER BY 4, 5`
      )
      .bind(seizoen, vandaag, tot)
      .all()
  ).results ?? [];
  const morgen = plusDagen(vandaag, 1);
  return rijen
    .map((r) => ({ ...r, moment: opgaveSluit(r, r.termijn) }))
    .filter((r) => brusselDatum(r.moment) === morgen)
    .map((r) => ({
      ...r,
      sluit: `morgen voor ${brusselTijd(r.moment)}`,
      naam: activiteitNaam(r),
    }));
}

/**
 * Wie erbij hoort en nog niets zei. Een uitgesloten speler hoeft niet te
 * antwoorden, en kan het ook niet. Wie niet op een gepubliceerde selectie
 * staat, hoeft er niet te zijn (0.58.0).
 */
export async function wieNietAntwoordde(db, activiteiten, seizoen) {
  return (
    await db
      .prepare(
        `SELECT json_extract(j.value, '$.soort') AS soort, json_extract(j.value, '$.id') AS id, p.id AS persoon_id, p.voornaam, p.achternaam
           FROM json_each(?1) j
           JOIN team_spelers ts ON ts.team_guid = json_extract(j.value, '$.team') AND ts.seizoen = ?2
           JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
           LEFT JOIN aanwezigheden a ON a.soort = json_extract(j.value, '$.soort')
                AND a.activiteit_id = json_extract(j.value, '$.id') AND a.persoon_id = p.id
          WHERE a.opgave_status IS NULL AND coalesce(a.uitgesloten, 0) = 0
            AND (json_extract(j.value, '$.selectie') = 0 OR EXISTS (
              SELECT 1 FROM wedstrijdselecties s WHERE s.wedstrijd_id = json_extract(j.value, '$.id') AND s.persoon_id = p.id))
          ORDER BY p.id`
      )
      .bind(JSON.stringify(activiteiten.map((a) => ({ soort: a.soort, id: a.id, team: a.team_guid, selectie: a.selectie }))), seizoen)
      .all()
  ).results ?? [];
}

/** De herinnering versturen. `lijst`: [persoon_id, { voornaam, activiteiten }]. */
export async function stuurOpgave(ctx, lijst) {
  if (!lijst.length) return { verstuurd: 0, uitgesteld: 0, niet: 0, namen: [], reden: null };
  const sleutel = await antwoordSleutel(ctx.db, { maken: true });
  const app = await appAdres(ctx.db);
  return verwittigBundel(ctx, lijst.map(([persoon_id, p]) => ({
    persoon_id, ...tekstOpgave(p, app), activiteit: `${p.activiteiten[0].soort}:${p.activiteiten[0].id}`,
    // Na de eerste termijn klopt de mail niet meer.
    geldigTot: alsTijd(new Date(Math.min(...p.activiteiten.map((a) => a.moment)))),
    mailInhoud: (ontvanger, hoe) => mailOpgave(sleutel, { persoon: persoon_id, ...p }, ontvanger, { ...hoe, app }),
  })), { soort: 'herinnering' });
}

/** Elke avond om 19 uur (planner.js). */
export async function herinnerOpgave(ctx, { nu = new Date() } = {}) {
  const { db, seizoen } = ctx;
  const al = await db
    .prepare(`SELECT 1 AS ja FROM taak_runs WHERE taak = 'herinnering-opgave' AND status = 'ok' AND geeindigd > datetime(?, '-12 hours')`)
    .bind(nu.toISOString().slice(0, 19).replace('T', ' '))
    .first();
  if (al) return { overgeslagen: 'vanavond al verstuurd' };

  const activiteiten = await activiteitenDieSluiten(db, seizoen.code, brusselDatum(nu));
  if (!activiteiten.length) return { activiteiten: 0, personen: 0, verstuurd: 0 };

  const wie = await wieNietAntwoordde(db, activiteiten, seizoen.code);

  const per = new Map();
  for (const a of activiteiten) {
    for (const w of wie) {
      if (w.soort !== a.soort || w.id !== a.id) continue;
      if (!per.has(w.persoon_id)) per.set(w.persoon_id, { voornaam: w.voornaam, activiteiten: [] });
      per.get(w.persoon_id).activiteiten.push(a);
    }
  }

  const lijst = [...per];
  const uit = await stuurOpgave(ctx, lijst.slice(0, MAX_PERSONEN));
  const verstuurd = uit.omgeleid ?? uit.verstuurd;
  if (lijst.length > MAX_PERSONEN) {
    await logSchrijf(db, {
      soort: 'taak',
      wat: `herinnering voor de aanwezigheid: ${lijst.length - MAX_PERSONEN} speler(s) kregen er geen`,
      details: `Er vertrekken er hoogstens ${MAX_PERSONEN} per avond. Zet de herinnering bij minder ploegen aan.`,
      afgehandeld: 0,
    });
  }
  return { activiteiten: activiteiten.length, personen: lijst.length, verstuurd };
}
