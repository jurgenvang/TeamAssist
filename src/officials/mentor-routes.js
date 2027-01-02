// De routes van de Youth Official Mentor (S128, 0.113.0). Wie de rol heeft, zegt waar hij
// kan komen begeleiden; wie officials.beheren heeft, duidt aan. Waarom in eigen tabellen:
// zie mentor.js.

import { json, fout, leesJson } from '../lib/http.js';
import { brusselDatum, dagTekst } from '../lib/klok.js';
import { logSchrijf } from '../lib/logboek.js';
import { verwittig } from '../lib/verwittigen.js';
import { conflicten, opkomstUur } from './regels.js';
import { isMentorVan, naamVan } from './mentor.js';
import { aanduidingenRond, bondRond, lijstVoor, omschrijving, voorWie, wedstrijdVoor, wedstrijdVoorBeheer } from './routes.js';

/** GET /api/officials/mentor[?namens=] — waar een mentor kan begeleiden, vanaf vandaag. */
export async function mentorWedstrijden(ctx) {
  const wie = await voorWie(ctx, new URL(ctx.request.url).searchParams.get('namens'));
  if (wie.fout) return wie.fout;
  if (!wie.rechten.mag('officials.begeleiden')) return fout(403, 'geen Youth Official Mentor');
  const lijst = await lijstVoor(ctx, wie.id, { mentor: true });
  // Fluit er niemand van de club, dan valt er niemand te begeleiden.
  return json({ namens: wie.namens, bond: [], wedstrijden: lijst.filter((w) => w.toegewezen || w.nodig > 0 || w.club_refs.length > 0) });
}

/** POST /api/officials/mentor  { wedstrijd_id, status: 'ja'|'nee'|null, namens? } */
export async function mentorBeschikbaar(ctx) {
  const { db, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const id = Number(body.wedstrijd_id);
  if (!Number.isInteger(id)) return fout(400, 'wedstrijd_id ontbreekt');
  if (!['ja', 'nee', null].includes(body.status)) return fout(400, "status moet 'ja', 'nee' of null zijn");
  const wie = await voorWie(ctx, body.namens);
  if (wie.fout) return wie.fout;
  if (!wie.rechten.mag('officials.begeleiden')) return fout(403, 'geen Youth Official Mentor');
  const w = await wedstrijdVoor(db, seizoen.code, id, true);
  if (!w) return fout(404, 'deze wedstrijd staat niet in jouw lijst');
  if (body.status !== null && w.forfait) return fout(409, 'deze wedstrijd gaat niet door: er is forfait gegeven');
  if (body.status !== null && w.datum < brusselDatum()) return fout(409, 'deze wedstrijd is al voorbij');
  if (await isMentorVan(db, id, wie.id)) return fout(409, 'je bent mentor bij deze wedstrijd; meld een probleem als het niet lukt');

  if (body.status === null) {
    await db.prepare(`DELETE FROM officials_mentor_beschikbaarheid WHERE persoon_id = ? AND wedstrijd_id = ?`).bind(wie.id, id).run();
  } else {
    await db
      .prepare(
        `INSERT INTO officials_mentor_beschikbaarheid (persoon_id, wedstrijd_id, status) VALUES (?, ?, ?)
         ON CONFLICT (persoon_id, wedstrijd_id) DO UPDATE SET status = excluded.status, gewijzigd = datetime('now')`
      )
      .bind(wie.id, id, body.status)
      .run();
  }
  return json({ wedstrijd_id: id, status: body.status, namens: wie.namens });
}

const botsingenVan = async (db, w, persoonId, bond) => conflicten(
  { id: `mentor-${w.id}`, datum: w.datum, uur: w.begin, accGuid: w.vbl_acc_guid },
  [...(await aanduidingenRond(db, persoonId, w.datum)), ...(bond.get(persoonId) ?? [])]
).map((b) => `${dagTekst(b.datum)} ${b.uur} ${b.ploeg}`);

/** GET /api/admin/officials/mentor?wedstrijd_id= — iedereen met de rol, met zijn antwoord en een botsing. */
export async function mentorKandidaten(ctx) {
  const { db, request } = ctx;
  const id = Number(new URL(request.url).searchParams.get('wedstrijd_id'));
  const w = Number.isInteger(id) ? await wedstrijdVoorBeheer(db, id) : null;
  if (!w) return fout(404, 'onbekende wedstrijd');
  const mensen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam, b.status AS beschikbaarheid
           FROM rollen ro
           JOIN personen p ON p.id = ro.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
           LEFT JOIN officials_mentor_beschikbaarheid b ON b.persoon_id = p.id AND b.wedstrijd_id = ?
          WHERE ro.rol = 'MENTOR' ORDER BY p.voornaam, p.achternaam`
      )
      .bind(id)
      .all()
  ).results ?? [];
  const bond = await bondRond(db, mensen.map((p) => p.id), w.datum);
  const kandidaten = [];
  for (const p of mensen) {
    kandidaten.push({ id: p.id, naam: naamVan(p), beschikbaarheid: p.beschikbaarheid ?? null, botsingen: await botsingenVan(db, w, p.id, bond) });
  }
  return json({ kandidaten });
}

/**
 * POST /api/admin/officials/mentor  { wedstrijd_id, persoon_id, forceer? }
 * Dezelfde regels als bij een official: een 'nee' of een botsing enkel met
 * forceer, en op een voorbije wedstrijd een rechtzetting zonder bericht.
 */
export async function mentorAanduiden(ctx) {
  const { db, persoon: beheerder } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const id = Number(body.wedstrijd_id);
  if (!Number.isInteger(id) || typeof body.persoon_id !== 'string') return fout(400, 'wedstrijd_id en persoon_id zijn nodig');
  const w = await wedstrijdVoorBeheer(db, id);
  if (!w || !w.bij_bond) return fout(404, 'deze wedstrijd bestaat niet of staat niet meer bij de bond');
  if (!w.scope) return fout(409, 'zet deze wedstrijd eerst in de aanduidingslijst');
  if (w.forfait) return fout(409, 'deze wedstrijd gaat niet door: er is forfait gegeven');
  const p = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam FROM personen p JOIN rollen r ON r.persoon_id = p.id AND r.rol = 'MENTOR'
        WHERE p.id = ? AND p.actief = 1 AND p.is_testpersoon = 0`
    )
    .bind(body.persoon_id)
    .first();
  if (!p) return fout(409, 'die persoon is geen Youth Official Mentor');
  const fluit = await db
    .prepare(`SELECT 1 AS ja FROM officials_aanduidingen WHERE wedstrijd_id = ? AND persoon_id = ? AND status = 'toegewezen'`)
    .bind(id, p.id)
    .first();
  if (fluit) return fout(409, `${p.voornaam} fluit deze wedstrijd zelf`);

  const botsingen = await botsingenVan(db, w, p.id, await bondRond(db, [p.id], w.datum));
  if (body.forceer !== true) {
    const antwoord = await db
      .prepare(`SELECT status FROM officials_mentor_beschikbaarheid WHERE wedstrijd_id = ? AND persoon_id = ?`).bind(id, p.id).first('status');
    if (antwoord === 'nee') return fout(409, `${p.voornaam} zette zich niet beschikbaar; bevestig om toch aan te duiden`);
    if (botsingen.length) return fout(409, `${p.voornaam} staat al op ${botsingen.join(' en ')}; bevestig om toch aan te duiden`);
  }
  // Hoogstens één: de sleutel van de tabel beslist, ook als twee beheerders tegelijk tikken.
  const uit = await db
    .prepare(`INSERT INTO officials_mentors (wedstrijd_id, persoon_id, toegewezen_door) VALUES (?, ?, ?) ON CONFLICT (wedstrijd_id) DO NOTHING`)
    .bind(id, p.id, beheerder.id)
    .run();
  if (!uit.meta?.changes) return fout(409, 'deze wedstrijd heeft al een mentor; geef die eerst vrij');
  await logSchrijf(db, { soort: 'officials', wie: beheerder.id, wat: `mentor aangeduid: ${omschrijving(w)}`, details: naamVan(p) });

  const voorbij = w.datum < brusselDatum();
  if (voorbij) return json({ aangeduid: true, voorbij, verwittigd: false });
  const bericht = await verwittig(ctx, {
    persoon_id: p.id,
    soort: 'aanduiding',
    activiteit: `wedstrijd:${w.id}`,
    onderwerp: `Mentor: ${w.ploeg} — ${w.tegenstander ?? ''}`.trim(),
    kort: `${dagTekst(w.datum)} om ${w.begin}${w.locatie_tekst ? ` — ${w.locatie_tekst}` : ''}`,
    inhoud:
      `Hallo ${p.voornaam},\n\nJe begeleidt als mentor de youth officials bij:\n\n${w.ploeg} — ${w.tegenstander ?? ''}\n` +
      `${dagTekst(w.datum)} om ${w.begin}\n${w.locatie_tekst || 'locatie volgt nog'}\n\n` +
      `Aanwezig op het terrein om ${opkomstUur(w.begin) ?? w.begin}.\n\n` +
      'Wie er fluit, zie je in de app bij deze wedstrijd. Lukt het niet, meld dat dan daar.',
  }).catch(() => null);
  return json({ aangeduid: true, voorbij, verwittigd: Boolean(bericht?.verstuurd) });
}

/** POST /api/admin/officials/mentor/vrijgeven  { wedstrijd_id } — er is er maar één. */
export async function mentorVrijgeven(ctx) {
  const { db, persoon: beheerder } = ctx;
  const id = Number(((await leesJson(ctx.request)) ?? {}).wedstrijd_id);
  if (!Number.isInteger(id)) return fout(400, 'wedstrijd_id ontbreekt');
  const p = await db
    .prepare(`SELECT p.id, p.voornaam, p.achternaam FROM officials_mentors m JOIN personen p ON p.id = m.persoon_id WHERE m.wedstrijd_id = ?`)
    .bind(id)
    .first();
  if (!p) return fout(404, 'deze wedstrijd heeft geen mentor');
  await db.prepare(`DELETE FROM officials_mentors WHERE wedstrijd_id = ? AND persoon_id = ?`).bind(id, p.id).run();
  const w = await wedstrijdVoorBeheer(db, id);
  await logSchrijf(db, { soort: 'officials', wie: beheerder.id, wat: `mentor vrijgegeven: ${omschrijving(w)}`, details: naamVan(p) });
  const voorbij = w.datum < brusselDatum();
  if (!voorbij) {
    await verwittig(ctx, {
      persoon_id: p.id,
      soort: 'vrijgave',
      onderwerp: `Niet meer mentor: ${w.ploeg} — ${w.tegenstander ?? ''}`.trim(),
      kort: `${dagTekst(w.datum)} om ${w.begin} — je staat weer als beschikbaar`,
      inhoud: `Hallo ${p.voornaam},\n\nJe bent niet langer mentor bij ${omschrijving(w)}.\n\nJe staat weer als beschikbaar voor deze wedstrijd.`,
    }).catch(() => null);
  }
  return json({ vrijgegeven: true, voorbij });
}
