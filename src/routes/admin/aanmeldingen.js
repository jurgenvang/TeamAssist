// Wie raakt niet binnen? (0.68.0)
//
// Twee soorten in dezelfde lijst: wie op het aanmeldscherm zelf hulp vroeg (naam
// en adres, niet nagekeken), en wie zich tot 0.95.2 bij Supabase aanmeldde
// met een adres dat bij niemand staat (adres bevestigd, geen naam).
//
// Koppelen zet het adres op de fiche. Dat is de sleutel tot wat die persoon ziet,
// dus altijd met de hand, en met een bericht naar het oude adres als er een was.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { appAdres } from '../../lib/adres.js';
import { verwittig } from '../../lib/verwittigen.js';
import { BEHEERROLLEN } from '../../lib/rechten.js';
import { pasPersoonAan } from '../../lib/persoonwijzigen.js';
import { normaliseerEmail } from '../aanmeldlink.js';
import { VRAAG } from '../aanmeldhulp.js';

const MAXIMUM = 100;
const VOORSTELLEN = 3;

const woorden = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Dezelfde naam, los van volgorde, accenten en hoofdletters. */
export function zelfdeNaam(a, b) {
  const [x, y] = [woorden(a), woorden(b)].map((w) => w.sort().join(' '));
  return x !== '' && x === y;
}

/** GET /api/admin/aanmeldingen */
export async function aanmeldingenTonen({ db }) {
  const { results: rijen = [] } = await db
    .prepare(
      `SELECT w.email, max(w.naam) AS naam, max(w.laatste_poging) AS laatst, sum(w.pogingen) AS pogingen,
              max(w.sub NOT LIKE '${VRAAG}%') AS bevestigd
         FROM aanmeldingen_wachtrij w GROUP BY w.email ORDER BY laatst DESC, w.email LIMIT ${MAXIMUM}`
    )
    .all();
  if (!rijen.length) return json({ aanmeldingen: [] });

  const { results: personen = [] } = await db
    .prepare(`SELECT id, voornaam, achternaam, email, actief FROM personen WHERE is_testpersoon = 0`)
    .all();
  const kort = (p) => ({ id: p.id, naam: `${p.voornaam} ${p.achternaam}`.trim(), email: p.email ?? null });
  return json({
    aanmeldingen: rijen.map((r) => {
      const eigenaar = personen.find((p) => p.email && p.email.toLowerCase() === r.email);
      return {
        ...r,
        bevestigd: r.bevestigd === 1,
        gekend: eigenaar ? { ...kort(eigenaar), actief: eigenaar.actief === 1 } : null,
        voorstellen: eigenaar || !r.naam ? []
          : personen.filter((p) => p.actief === 1 && zelfdeNaam(kort(p).naam, r.naam)).slice(0, VOORSTELLEN).map(kort),
      };
    }),
  });
}

const vergeet = (db, email) => db.prepare(`DELETE FROM aanmeldingen_wachtrij WHERE email = ?`).bind(email).run();

/**
 * POST /api/admin/aanmeldingen/koppelen  { email, persoon_id, vorig }
 *
 * `vorig` is het adres dat de beheerder op zijn scherm zag: is dat intussen
 * anders, dan bevestigde hij iets wat niet meer klopt.
 */
export async function aanmeldingKoppelen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const email = normaliseerEmail(body.email);
  // Enkel een adres uit de lijst: een ander wijzig je op de fiche.
  if (!(await db.prepare(`SELECT 1 AS ja FROM aanmeldingen_wachtrij WHERE email = ? LIMIT 1`).bind(email).first())) {
    return fout(404, 'dat adres staat niet meer in de lijst');
  }
  const doel = await db.prepare(`SELECT * FROM personen WHERE id = ?`).bind(String(body.persoon_id ?? '')).first();
  if (!doel || doel.is_testpersoon) return fout(404, 'die persoon bestaat niet');
  if (doel.actief !== 1) return fout(409, 'die persoon staat op te verwijderen; draai dat eerst terug op de fiche');
  const vorig = doel.email ?? null;
  if ((body.vorig ?? null) !== vorig) return fout(409, 'het adres van die persoon is intussen gewijzigd; open de lijst opnieuw');
  if (await db.prepare(`SELECT 1 AS ja FROM personen WHERE lower(email) = ? AND id <> ?`).bind(email, doel.id).first()) {
    return fout(409, 'dat e-mailadres staat al bij iemand anders');
  }
  // Wie iets beheert, kan bij gegevens van anderen. Zijn adres vervangen op vraag van iemand die zich
  // enkel zo noemt, is te riskant voor één tik in een lijst.
  if (vorig && (await db.prepare(`SELECT 1 AS ja FROM rollen WHERE persoon_id = ? AND rol IN (SELECT value FROM json_each(?)) LIMIT 1`).bind(doel.id, JSON.stringify(BEHEERROLLEN)).first())) {
    return fout(409, 'dit is een beheerder; die wijzigt zijn adres zelf bij Mijn gegevens');
  }

  // Naar het oude adres, dus voor de wijziging: wie dit niet vroeg, moet het weten.
  if (vorig && vorig.toLowerCase() !== email) {
    await verwittig(ctx, {
      persoon_id: doel.id, soort: 'systeem', onderwerp: 'Je e-mailadres is gewijzigd', kort: 'Je e-mailadres is gewijzigd',
      inhoud: `De club wijzigde je adres. Je meldt je voortaan aan met ${email}.\n\nVroeg jij dit niet? Laat het meteen weten aan de club.`,
    });
  }
  const uit = await pasPersoonAan(db, doel.id, { email });
  if (uit.fout) return fout(uit.fout.includes('iemand anders') ? 409 : 400, uit.fout);
  await vergeet(db, email);
  await logSchrijf(db, { soort: 'beheer', wie: beheerder.id, wat: 'adres gekoppeld na een mislukte aanmelding', details: `${doel.voornaam} ${doel.achternaam}` });

  let bericht = false;
  let later = false;
  try {
    const r = await verwittig(ctx, {
      persoon_id: doel.id, soort: 'systeem', onderwerp: 'Je kan je nu aanmelden', kort: 'Je kan je nu aanmelden',
      inhoud: `De club kent je adres nu. Meld je aan met ${email}:\n\n${await appAdres(db, new URL(request.url).origin)}`,
    });
    later = Boolean(r?.uitgesteld && !r.omgeleid);
    bericht = Boolean(r?.verstuurd && !r.omgeleid && r.mail);
  } catch {
    // Het adres staat goed; het scherm zegt dat de mail niet vertrok.
  }
  return json({ ok: true, bericht, later });
}

/** POST /api/admin/aanmeldingen/weg  { email } */
export async function aanmeldingWeg({ db, persoon, request }) {
  const email = normaliseerEmail((await leesJson(request))?.email);
  const uit = await vergeet(db, email);
  if (!uit.meta?.changes) return fout(404, 'dat adres staat niet meer in de lijst');
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'mislukte aanmelding uit de lijst gehaald' });
  return json({ ok: true });
}
