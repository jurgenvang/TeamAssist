// Een bericht van de coach aan zijn eigen ploeg (0.70.0).
//
// Tot nu kon enkel een beheerder iets rondsturen, en greep een coach naar WhatsApp.
// Wie mag dit: team.bericht.sturen, dus de hele begeleiding en een beheerder.
//
// Standaard een droogloop: ze zegt wie het krijgt en hoe het eruitziet. Pas met
// `uitvoeren: true` vertrekt er iets.
//
// Wie stuurt, staat er altijd bij, uit het token. In het logboek komt enkel dat er
// iets vertrok en naar hoeveel mensen, niet wat erin stond.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { ploegOntvangers, bereik } from '../../lib/ploegontvangers.js';
import { mailstand } from '../../lib/maildienst.js';
import { verwittigPloeg } from '../../lib/verwittigen.js';

export const ONDERWERP_MAX = 80;
export const TEKST_MAX = 1500;
/** Genoeg voor een drukke dag, en één ploeg kan de mails van de hele club niet opgebruiken. */
export const PER_DAG = 5;
const LOGREGEL = 'bericht aan een ploeg';
const GROEPEN = { iedereen: () => true, spelers: (r) => r.speler === 1, begeleiding: (r) => r.speler !== 1 };

/**
 * Rechten van vorig seizoen blijven bestaan, voor het inkijken. De spelers van toen
 * aanschrijven hoort daar niet bij.
 */
export const ploegVanNu = (db, team, seizoen) =>
  db.prepare(`SELECT t.naam, t.naam_kort FROM teams t JOIN seizoenen s ON s.code = t.seizoen WHERE t.guid = ? AND t.seizoen = ? AND s.actief = 1`)
    .bind(team, seizoen)
    .first();

/** POST /api/admin/ploeg/bericht { team, groep, onderwerp, tekst, dringend?, uitvoeren? } */
export async function ploegBericht(ctx) {
  const { db, rechten, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const team = String(body.team ?? '');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.bericht.sturen', team)) return fout(403, 'geen recht op deze ploeg');
  const ploeg = await ploegVanNu(db, team, seizoen.code);
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');

  const groep = body.groep ?? 'iedereen';
  if (!Object.hasOwn(GROEPEN, groep)) return fout(400, `groep moet ${Object.keys(GROEPEN).join(', ')} zijn`);
  const kop = String(body.onderwerp ?? '').replace(/\s+/g, ' ').trim();
  const tekst = String(body.tekst ?? '').trim();
  if (!kop) return fout(400, 'vul in waarover het gaat');
  if (kop.length > ONDERWERP_MAX) return fout(400, `houd het onderwerp korter dan ${ONDERWERP_MAX} tekens`);
  if (!tekst) return fout(400, 'schrijf een bericht');
  if (tekst.length > TEKST_MAX) return fout(400, `houd het bericht korter dan ${TEKST_MAX} tekens`);
  return stuurAanPloeg(ctx, { team, ploeg, groep, kop, tekst, dringend: body.dringend === true, uitvoeren: body.uitvoeren === true });
}

/**
 * Een bericht aan één ploeg, met een droogloop vooraf en hoogstens PER_DAG per dag. Ook
 * voor een nota bij een training (nota.js): die telt mee in dezelfde grens.
 *
 * @param {string} [o.activiteit]  waarover het gaat, voor de knop naar de agenda
 */
export async function stuurAanPloeg(ctx, { team, ploeg, groep, kop, tekst, dringend = false, activiteit = null, uitvoeren }) {
  const { db, env, persoon, seizoen } = ctx;
  const alle = await ploegOntvangers(db, { team_guid: team, seizoen: seizoen.code }, persoon.id);
  // Een ouder die zelf stuurt, hoeft geen kopie voor zijn eigen kind.
  const wie = bereik({ rijen: alle.rijen.filter(GROEPEN[groep]), ouders: alle.ouders.filter((o) => o.ouder_id !== persoon.id) });
  if (!wie.rijen.length) return fout(400, 'daar is niemand om te verwittigen');

  const sleutel = `[${team}]`;
  const al = await db
    .prepare(`SELECT count(*) AS n FROM logboek WHERE wat = ?1 AND instr(details, ?2) > 0 AND tijdstip > datetime('now', '-24 hours')`)
    .bind(LOGREGEL, sleutel)
    .first('n');
  if (al >= PER_DAG) return fout(429, `naar deze ploeg vertrokken vandaag al ${PER_DAG} berichten. Probeer het morgen opnieuw`);

  const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();
  const ploegnaam = ploeg.naam_kort || ploeg.naam;
  const slot = persoon.email
    ? `Verstuurd met TeamAssist aan ${ploegnaam}. Een antwoord op deze mail gaat naar ${naam(persoon)}.`
    : `Verstuurd met TeamAssist aan ${ploegnaam}. Antwoorden op een mail van TeamAssist komt niet aan.`;
  const bericht = {
    onderwerp: `${ploegnaam}: ${kop}`,
    inhoud: `${tekst}\n\n${naam(persoon)}\n\n${slot}`,
  };
  const stand = await mailstand(db, env);
  const mails = wie.rijen.filter((r) => r.mail).length + wie.ouders;
  const plan = {
    ontvangers: {
      spelers: wie.rijen.filter((r) => r.speler).map(naam),
      begeleiding: wie.rijen.filter((r) => !r.speler).map(naam),
      ouders: wie.ouders,
      onbereikbaar: wie.zonder.map(naam),
    },
    bericht,
    // Wie antwoordt, schrijft naar de afzender zelf (S51, 0.93.0). Die moet dat vooraf weten.
    antwoord_aan: persoon.email || null,
    dringend,
    // Bij benadering: wie enkel meldingen wil, krijgt geen mail.
    later: stand.gebruikt + mails > (dringend ? stand.dringend : stand.gewoon),
  };
  if (!uitvoeren) return json({ droogloop: true, ...plan });

  const uit = await verwittigPloeg(ctx, wie.rijen.map((r) => r.id), { ...bericht, soort: 'ploeg', kort: kop, dringend, vrij: `${kop}\n${tekst}`, afzender: persoon.id, activiteit, antwoordAan: persoon.email || null });
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: LOGREGEL,
    details: `${ploegnaam}, ${groep}: ${uit.omgeleid ? 'naar het testadres' : `${uit.verstuurd} van ${wie.rijen.length} verwittigd`} ${sleutel}`,
  });
  // Om na te lezen en opnieuw te gebruiken (S57). Staat het versturen uit, dan is er niets gestuurd.
  if (uit.verstuurd || uit.uitgesteld || uit.omgeleid) {
    await db
      .prepare(`INSERT INTO ploegberichten (team_guid, seizoen, persoon_id, groep, onderwerp, tekst, dringend, ontvangers) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(team, seizoen.code, persoon.id, groep, kop, tekst, dringend ? 1 : 0, uit.verstuurd + uit.uitgesteld)
      .run();
  }
  return json({ droogloop: false, ...plan, berichten: uit });
}

/** GET /api/admin/ploeg/berichten?team= — wat er dit seizoen naar de ploeg vertrok, voor de hele begeleiding (S57). */
export async function ploegBerichten(ctx) {
  const { db, rechten, seizoen } = ctx;
  const team = new URL(ctx.request.url).searchParams.get('team') ?? '';
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.bericht.sturen', team)) return fout(403, 'geen recht op deze ploeg');
  const { results = [] } = await db
    .prepare(
      `SELECT b.id, b.groep, b.onderwerp, b.tekst, b.dringend, b.ontvangers, b.verstuurd, trim(coalesce(p.voornaam, '') || ' ' || coalesce(p.achternaam, '')) AS wie
         FROM ploegberichten b LEFT JOIN personen p ON p.id = b.persoon_id
        WHERE b.team_guid = ? AND b.seizoen = ? ORDER BY b.id DESC LIMIT 40`
    )
    .bind(team, seizoen.code)
    .all();
  return json({ berichten: results.map((b) => ({ ...b, dringend: b.dringend === 1, wie: b.wie || null })) });
}
