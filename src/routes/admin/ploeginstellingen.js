// Hoe een ploeg met aanwezigheden werkt (0.58.0): tot wanneer kan er geantwoord
// worden, werkt ze met een selectie, en krijgt wie zweeg een herinnering?
//
// De kolommen bestonden al, maar enkel de herinnering had een scherm: elke ploeg
// stond vast op 'tot een uur ervoor'. Wie mag dit: team.configureren, dus ook
// een ploegverantwoordelijke.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';

// Verder dan twee weken vooraf sluiten heeft geen zin, en de herinnering kijkt
// maar drie weken vooruit (opgaveherinnering.js).
export const MAX_TERMIJN_UREN = 14 * 24;
// Hoelang vooraf ter plaatse bij een wedstrijd (0.82.0). 0: geen uur tonen.
export const MAX_AFSPRAAK = 180;

const lees = (db, team, seizoen) =>
  db
    .prepare(
      `SELECT opgave_toegelaten_training, opgave_termijn_training_uren, opgave_toegelaten_wedstrijd,
              opgave_termijn_wedstrijd_uren, selectie_aan, herinnering_opgave, afspraak_minuten
         FROM teams WHERE guid = ? AND seizoen = ?`
    )
    .bind(team, seizoen)
    .first();

/** null: er wordt niets gevraagd. Anders: hoeveel uur vooraf het sluit. */
const vorm = (r) => ({
  antwoord_training: r.opgave_toegelaten_training === 1 ? r.opgave_termijn_training_uren : null,
  antwoord_wedstrijd: r.opgave_toegelaten_wedstrijd === 1 ? r.opgave_termijn_wedstrijd_uren : null,
  selectie: r.selectie_aan === 1,
  herinnering: r.herinnering_opgave === 1,
  afspraak: r.afspraak_minuten,
});

/** GET /api/admin/ploeg/instellingen?team= */
export async function ploegInstellingenTonen({ db, rechten, request, seizoen }) {
  const team = new URL(request.url).searchParams.get('team');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.configureren', team)) return fout(403, 'geen recht op deze ploeg');
  const rij = await lees(db, team, seizoen.code);
  return rij ? json(vorm(rij)) : fout(404, 'die ploeg bestaat niet in dit seizoen');
}

/** POST /api/admin/ploeg/instellingen { team, en wat er verandert } */
export async function ploegInstellingenBewaren(ctx) {
  const { db, persoon, rechten, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const team = String(body.team ?? '');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.configureren', team)) return fout(403, 'geen recht op deze ploeg');
  const rij = await lees(db, team, seizoen.code);
  if (!rij) return fout(404, 'die ploeg bestaat niet in dit seizoen');

  const oud = vorm(rij);
  const nieuw = { ...oud };
  for (const veld of ['antwoord_training', 'antwoord_wedstrijd']) {
    if (body[veld] === undefined) continue;
    const uren = body[veld];
    if (uren !== null && !(Number.isInteger(uren) && uren >= 0 && uren <= MAX_TERMIJN_UREN)) {
      return fout(400, `de termijn moet tussen 0 en ${MAX_TERMIJN_UREN} uur liggen`);
    }
    nieuw[veld] = uren;
  }
  for (const veld of ['selectie', 'herinnering']) {
    if (body[veld] === undefined) continue;
    if (typeof body[veld] !== 'boolean') return fout(400, `${veld} moet waar of onwaar zijn`);
    nieuw[veld] = body[veld];
  }

  if (body.afspraak !== undefined) {
    if (!(Number.isInteger(body.afspraak) && body.afspraak >= 0 && body.afspraak <= MAX_AFSPRAAK)) return fout(400, `de afspraak moet tussen 0 en ${MAX_AFSPRAAK} minuten vooraf liggen`);
    nieuw.afspraak = body.afspraak;
  }

  const anders = Object.keys(nieuw).filter((k) => nieuw[k] !== oud[k]);
  if (!anders.length) return json(nieuw);
  // Wie het vragen uitzet, houdt zijn termijn: zet hij het weer aan met een
  // andere waarde, dan staat die er gewoon bij.
  await db
    .prepare(
      `UPDATE teams SET opgave_toegelaten_training = ?, opgave_termijn_training_uren = coalesce(?, opgave_termijn_training_uren),
              opgave_toegelaten_wedstrijd = ?, opgave_termijn_wedstrijd_uren = coalesce(?, opgave_termijn_wedstrijd_uren),
              selectie_aan = ?, herinnering_opgave = ?, afspraak_minuten = ?
        WHERE guid = ? AND seizoen = ?`
    )
    .bind(
      nieuw.antwoord_training === null ? 0 : 1, nieuw.antwoord_training, nieuw.antwoord_wedstrijd === null ? 0 : 1, nieuw.antwoord_wedstrijd,
      nieuw.selectie ? 1 : 0, nieuw.herinnering ? 1 : 0, nieuw.afspraak, team, seizoen.code
    )
    .run();
  const tekst = (k, v) => (k === 'afspraak' ? `${v} minuten` : v === null ? 'niet vragen' : v === true ? 'aan' : v === false ? 'uit' : `${v} uur`);
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'instellingen van een ploeg gewijzigd',
    details: `${team}: ${anders.map((k) => `${k.replace('_', ' ')} ${tekst(k, oud[k])} → ${tekst(k, nieuw[k])}`).join(', ')}`,
  });
  return json(nieuw);
}
