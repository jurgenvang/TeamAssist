// De aanduidingen van een hele maand of het hele seizoen vrijgeven (C19, 0.88.0, uit YOAssist).
//
// Enkel wat nog moet komen: wat gefloten is, hoort bij de vergoeding. Anders dan in
// YOAssist krijgt elke official één bericht met zijn wedstrijden, tenzij de beheerder
// dat uitzet: anders staat er iemand voor niets in de zaal.

import { fout, json, leesJson } from '../lib/http.js';
import { brusselDatum } from '../lib/klok.js';
import { logSchrijf } from '../lib/logboek.js';
import { verwittigBundel } from '../lib/verwittigen.js';
import { maandBereik } from './vergoeding.js';
import { OP_WEDSTRIJD } from './mentor.js';

const dagTekst = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });

/** POST /api/admin/officials/vrijgeven-periode  { maand?: 'jjjj-mm', uitvoeren?, verwittigen? } */
export async function vrijgevenPeriode(ctx) {
  const { db, persoon: beheerder, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const maand = body.maand || null;
  const bereik = maand ? maandBereik(maand) : { van: '0000', tot: '9999' };
  if (!bereik) return fout(400, 'die maand klopt niet');
  const vandaag = brusselDatum();
  const van = bereik.van > vandaag ? bereik.van : vandaag;

  const rijen = (await db.prepare(
    `SELECT a.wedstrijd_id, a.persoon_id, a.mentor, p.voornaam, trim(p.voornaam || ' ' || p.achternaam) || CASE a.mentor WHEN 1 THEN ' (mentor)' ELSE '' END AS naam, w.datum, w.begin, w.tegenstander, coalesce(t.naam_kort, t.naam) AS ploeg
       FROM ${OP_WEDSTRIJD} a
       JOIN wedstrijden w ON w.id = a.wedstrijd_id
       JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
       JOIN personen p ON p.id = a.persoon_id
      WHERE a.status = 'toegewezen' AND w.seizoen = ?1 AND w.datum BETWEEN ?2 AND ?3
      ORDER BY w.datum, w.begin, naam`
  ).bind(seizoen.code, van, bereik.tot).all()).results ?? [];
  const officials = new Map();
  for (const r of rijen) officials.set(r.persoon_id, [...(officials.get(r.persoon_id) ?? []), r]);
  const antwoord = {
    aanduidingen: rijen.length, wedstrijden: new Set(rijen.map((r) => r.wedstrijd_id)).size, officials: officials.size,
    lijst: rijen.map((r) => ({ naam: r.naam, datum: r.datum, begin: r.begin, wedstrijd: `${r.ploeg} - ${r.tegenstander ?? ''}`.trim() })),
  };
  if (body.uitvoeren !== true) return json({ uitgevoerd: false, ...antwoord });
  if (!rijen.length) return fout(409, 'er valt niets vrij te geven');

  // Precies wat hier getoond wordt, en niet opnieuw de periode: tussendoor kan er iemand bijgekomen zijn.
  const PRECIES = `EXISTS (SELECT 1 FROM json_each(?1) j WHERE j.value ->> 0 = wedstrijd_id AND j.value ->> 1 = persoon_id)`;
  const deze = (mentor) => JSON.stringify(rijen.filter((r) => r.mentor === mentor).map((r) => [r.wedstrijd_id, r.persoon_id]));
  await db.batch([
    db.prepare(`UPDATE officials_aanduidingen SET status = 'vrijgegeven', gewijzigd_op = datetime('now') WHERE status = 'toegewezen' AND ${PRECIES}`).bind(deze(0)),
    db.prepare(`DELETE FROM officials_mentors WHERE ${PRECIES}`).bind(deze(1)),
  ]);
  await logSchrijf(db, { soort: 'officials', wie: beheerder.id, wat: `aanduidingen vrijgegeven: ${maand ?? 'rest van het seizoen'}`, details: `${rijen.length} aanduidingen van ${officials.size} officials` });

  const berichten = body.verwittigen === false ? [] : [...officials].map(([persoon_id, lijst]) => ({
    persoon_id,
    onderwerp: lijst.length === 1 ? 'Aanduiding vervallen' : `${lijst.length} aanduidingen vervallen`,
    kort: lijst.length === 1 ? 'Je staat weer als beschikbaar' : `${lijst.length} wedstrijden: je staat weer als beschikbaar`,
    inhoud: `Hallo ${lijst[0].voornaam},\n\nDeze aanduidingen zijn ingetrokken:\n\n${lijst.map((r) => `  ${dagTekst(r.datum)} ${r.begin ?? ''} ${r.ploeg} - ${r.tegenstander ?? ''}${r.mentor ? ' (als mentor)' : ''}`.trimEnd()).join('\n')}\n\nJe staat er weer als beschikbaar.`,
  }));
  if (berichten.length) await verwittigBundel(ctx, berichten, { soort: 'vrijgave' }).catch(() => null);
  return json({ uitgevoerd: true, ...antwoord, verwittigd: berichten.length });
}
