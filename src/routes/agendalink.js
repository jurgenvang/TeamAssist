// De agendalink met alles uit Mijn agenda (0.57.0): voor een speler, een ouder
// en wie een ploeg begeleidt. Tot nu toe had enkel een official er een.
//
// De inhoud komt uit agendaVan() (agenda.js), dezelfde bron als het scherm. De
// feed is alleen-lezen en de sleutel in de URL is het enige bewijs, want een
// agenda-app kan zich niet aanmelden. Daarom staat er enkel in wat nodig is om
// op tijd op de juiste plaats te zijn: nooit waarom iemand afwezig is, en ook
// niet dat hij uitgesloten is.

import { agendakenmerk } from '../clubs.js';
import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { actiefSeizoen } from '../lib/seizoen.js';
import { rechtenVoor } from '../lib/rechten-db.js';
import { GAAT_NIET_DOOR } from '../lib/aanwezigheidregels.js';
import { dagTekst } from '../lib/klok.js';
import { agendaAntwoord, ics, lokaal, nieuweSleutel, plusTweeUur, stempel, SLEUTEL } from '../lib/ics.js';
import { agendaVan } from './agenda.js';
import { vertaalBericht } from '../lib/vertalen.js';
import { afspraakTekst } from '../../public/js/afspraak.js';

const PAD = '/api/kalender/alles/';

function titel(it) {
  const duel = it.thuis === false ? `${it.tegenstander ?? '?'} - ${it.ploeg}` : `${it.ploeg} - ${it.tegenstander ?? '?'}`;
  if (it.soort === 'training') return `Training ${it.ploeg}`;
  if (it.soort === 'activiteit') return it.ploeg;
  if (it.mentor) return `Mentor: ${duel}`;
  if (it.soort === 'fluiten') return `Fluiten: ${duel}`;
  if (it.soort === 'taak') return `${it.taak_naam}: ${duel}`;
  return duel;
}

/**
 * Van de items van Mijn agenda naar afspraken. Dezelfde training van twee
 * kinderen, of van een kind en de ploeg die je begeleidt, is één afspraak.
 *
 * Wat niet doorgaat, blijft staan met 'AFGELAST' ervoor en houdt je agenda vrij.
 * Bewust geen STATUS:CANCELLED: sommige agenda-apps laten de afspraak dan
 * gewoon verdwijnen, en dan weet je niet of ze ooit bestond.
 */
export function afspraken({ agenda, begeleiding }, kenmerk = agendakenmerk()) {
  const per = new Map();
  const zet = (it, wie) => {
    const sleutel = `${it.bond ? 'bond' : it.mentor ? 'mentor' : it.soort}-${it.id}`;
    if (!per.has(sleutel)) per.set(sleutel, { sleutel, it, wie: [] });
    const a = per.get(sleutel);
    // Eén kind op de selectie en het andere niet: dan telt wie wel mee moet.
    if (a.it.geselecteerd === false && it.geselecteerd !== false) a.it = it;
    if (wie) a.wie.push(wie);
  };
  for (const it of agenda) zet(it, it.voor.ik ? 'ik' : it.voor.kort);
  for (const b of begeleiding) for (const it of b.agenda) zet(it, null);
  return [...per.values()]
    .sort((a, b) => `${a.it.datum} ${a.it.uur}`.localeCompare(`${b.it.datum} ${b.it.uur}`))
    .map(({ sleutel, it, wie }) => {
      const weg = GAAT_NIET_DOOR.includes(it.status) || Boolean(it.forfait);
      // 'Training U14 (ik)' zegt niets; 'Fluiten: … (ik, Max)' wel.
      const namen = wie.length === 1 && wie[0] === 'ik' ? [] : wie;
      const uitleg = [
        it.status === 'verplaatst' && it.oorspronkelijke_datum && it.oorspronkelijke_datum !== it.datum ? `Verplaatst van ${dagTekst(it.oorspronkelijke_datum)}.` : '',
        it.opmerking || '',
        it.uitleg || '',
        it.nota || '',
        // Wie er niet bij is, hoeft er ook niet te staan.
        !weg && it.geselecteerd !== false ? afspraakTekst(it.afspraak) : '',
        it.opkomst ? `Aanwezig op het terrein om ${it.opkomst}.` : '',
      ].filter(Boolean).join('\n');
      return {
        // Geen adres maar een kenmerk: het blijft zo als de app verhuist, anders staat
        // elke afspraak dubbel in iemands agenda.
        uid: `${sleutel}@${kenmerk}`,
        datum: it.datum,
        begin: it.uur,
        // Een stage van drie dagen is één afspraak, tot de laatste dag.
        tot: it.tot ?? null,
        einde: it.einde ?? null,
        titel: `${weg ? (it.forfait ? 'FORFAIT: ' : it.status === 'afgelast' ? (it.soort === 'training' || it.soort === 'activiteit' ? 'AFGELAST: ' : 'UITGESTELD: ') : 'GEEN ZAAL: ') : ''}${titel(it)}${namen.length ? ` (${namen.join(', ')})` : ''}`,
        locatie: it.locatie ?? null,
        uitleg,
        vrij: [it.opmerking, it.uitleg, it.nota, it.soort === 'activiteit' && it.ploeg].filter(Boolean).join('\n'),
        weg,
      };
    });
}

const event = (a, nu) =>
  [
    'BEGIN:VEVENT',
    `UID:${a.uid}`,
    `DTSTAMP:${nu}`,
    `DTSTART;TZID=Europe/Brussels:${lokaal(a.datum, a.begin)}`,
    `DTEND;TZID=Europe/Brussels:${a.einde ? lokaal(a.tot ?? a.datum, a.einde) : plusTweeUur(a.tot ?? a.datum, a.begin)}`,
    `SUMMARY:${ics(a.titel)}`,
    a.locatie ? `LOCATION:${ics(a.locatie)}` : null,
    a.uitleg ? `DESCRIPTION:${ics(a.uitleg)}` : null,
    a.weg ? 'TRANSP:TRANSPARENT' : null,
    'END:VEVENT',
  ].filter(Boolean).join('\r\n');

/** GET /api/kalender/alles/<sleutel>.ics — zonder aanmelden, de sleutel is het bewijs. */
export async function kalenderAlles({ db, env, request }) {
  const ongeldig = () => fout(404, 'deze agendalink is niet (meer) geldig');
  const sleutel = new URL(request.url).pathname.slice(PAD.length).replace(/\.ics$/, '');
  if (!SLEUTEL.test(sleutel)) return ongeldig();
  const persoon = await db
    .prepare(`SELECT id, voornaam, achternaam, taal FROM personen WHERE agenda_sleutel_alles = ? AND actief = 1`)
    .bind(sleutel)
    .first();
  if (!persoon) return ongeldig();

  // De rechten van de persoon zelf, bij elke ophaling opnieuw: wie geen coach
  // meer is, ziet die ploeg ook in zijn agenda niet meer.
  const seizoen = await actiefSeizoen(db);
  const events = seizoen
    ? afspraken(await agendaVan({ db, persoon, rechten: await rechtenVoor(db, persoon.id, seizoen.code), seizoen }, { bondVoorAgenda: true }), agendakenmerk(env?.CLUB))
    : [];
  const nu = stempel();
  return agendaAntwoord({ naam: 'TeamAssist', bestand: 'teamassist.ics', prodid: 'agenda', events: events.map((a) => event({ ...a, titel: vertaalBericht(a.titel, persoon.taal, a.vrij), uitleg: vertaalBericht(a.uitleg, persoon.taal, a.vrij) }, nu)) });
}

/** POST /api/mij/agendalink { vernieuw? | uit? } — de link van wie aangemeld is, nooit die van een ander. */
export async function agendalinkAlles(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const bestaand = await db.prepare(`SELECT agenda_sleutel_alles FROM personen WHERE id = ?`).bind(persoon.id).first('agenda_sleutel_alles');
  if (body.uit === true) {
    if (bestaand) {
      await db.prepare(`UPDATE personen SET agenda_sleutel_alles = NULL WHERE id = ?`).bind(persoon.id).run();
      await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'agendalink uitgezet' });
    }
    return json({ uit: true });
  }
  if (bestaand && body.vernieuw !== true) return json({ pad: `${PAD}${bestaand}.ics`, vernieuwd: false });
  const sleutel = nieuweSleutel();
  await db.prepare(`UPDATE personen SET agenda_sleutel_alles = ? WHERE id = ?`).bind(sleutel, persoon.id).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: bestaand ? 'agendalink vernieuwd' : 'agendalink gemaakt' });
  return json({ pad: `${PAD}${sleutel}.ics`, vernieuwd: Boolean(bestaand) });
}
