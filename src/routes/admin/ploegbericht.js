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

/** POST /api/admin/ploeg/bericht { team, groep, onderwerp, tekst, dringend?, uitvoeren? } */
export async function ploegBericht(ctx) {
  const { db, env, persoon, rechten, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const team = String(body.team ?? '');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.bericht.sturen', team)) return fout(403, 'geen recht op deze ploeg');
  // Rechten van vorig seizoen blijven bestaan, voor het inkijken. De spelers van
  // toen aanschrijven hoort daar niet bij.
  const ploeg = await db
    .prepare(`SELECT t.naam, t.naam_kort FROM teams t JOIN seizoenen s ON s.code = t.seizoen WHERE t.guid = ? AND t.seizoen = ? AND s.actief = 1`)
    .bind(team, seizoen.code)
    .first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');

  const groep = body.groep ?? 'iedereen';
  if (!Object.hasOwn(GROEPEN, groep)) return fout(400, `groep moet ${Object.keys(GROEPEN).join(', ')} zijn`);
  const kop = String(body.onderwerp ?? '').replace(/\s+/g, ' ').trim();
  const tekst = String(body.tekst ?? '').trim();
  if (!kop) return fout(400, 'vul in waarover het gaat');
  if (kop.length > ONDERWERP_MAX) return fout(400, `houd het onderwerp korter dan ${ONDERWERP_MAX} tekens`);
  if (!tekst) return fout(400, 'schrijf een bericht');
  if (tekst.length > TEKST_MAX) return fout(400, `houd het bericht korter dan ${TEKST_MAX} tekens`);
  const dringend = body.dringend === true;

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
  const bericht = {
    onderwerp: `${ploegnaam}: ${kop}`,
    inhoud: `${tekst}\n\n${naam(persoon)}\n\nVerstuurd met TeamAssist aan ${ploegnaam}. Antwoorden op een mail van TeamAssist komt niet aan.`,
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
    dringend,
    // Bij benadering: wie enkel meldingen wil, krijgt geen mail.
    later: stand.gebruikt + mails > (dringend ? stand.dringend : stand.gewoon),
  };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...plan });

  const uit = await verwittigPloeg(ctx, wie.rijen.map((r) => r.id), { ...bericht, soort: 'ploeg', kort: kop, dringend, vrij: `${kop}\n${tekst}`, afzender: persoon.id });
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: LOGREGEL,
    details: `${ploegnaam}, ${groep}: ${uit.omgeleid ? 'naar het testadres' : `${uit.verstuurd} van ${wie.rijen.length} verwittigd`} ${sleutel}`,
  });
  return json({ droogloop: false, ...plan, berichten: uit });
}
