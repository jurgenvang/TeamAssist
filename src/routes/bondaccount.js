// Mijn account bij Basketbal Vlaanderen (0.73.0, T25 stap 1).
//
// Elke gebruiker geeft zijn eigen account op, en enkel voor zichzelf: geen
// `voor`, dus geen ouder voor zijn kind, en alle routes zijn `enkelZelf`. Er
// wordt pas iets bewaard als de bond het aanvaardt. Het wachtwoord gaat er
// versleuteld in (kluis.js) en komt nooit terug naar het scherm.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { BondFout, meldAanBijBond } from '../lib/bondlogin.js';
import { kluisKlaar, ontgrendel, vergrendel } from '../lib/kluis.js';
import { verwittig } from '../lib/verwittigen.js';
import { instellingLezen } from './admin/instellingen.js';

/** De bond sluit een account na een aantal foute pogingen. Daar blijven we ruim onder. */
export const POGINGEN_PER_DAG = 5;
const MAX_LENGTE = 200;
const PROBEER = 'account van Basketbal Vlaanderen getest';
/** Wat de app zelf opvraagt met een bewaard account (0.94.0). Ruim voor een coach, krap voor een lus. */
export const VERLOOP_PER_DAG = 25;
const VERLOOP = 'wedstrijdverloop gevraagd met het account van Basketbal Vlaanderen';
const FUNCTIES = ['COACH', 'COORD', 'PLOEGV'];

/** Wie mag dit instellen (Configuratie → Instellingen)? */
export async function magHet({ db, rechten }) {
  const wie = await instellingLezen(db, 'bond_account', 'begeleiding');
  if (wie === 'iedereen') return true;
  return wie === 'begeleiding' && (rechten.mag('systeem.beheren') || FUNCTIES.some((f) => rechten.ploegenAls(f).length > 0));
}

export const bondRij = (db, id) => db.prepare(`SELECT * FROM bond_accounts WHERE persoon_id = ?`).bind(id).first();

/** GET /api/mij/bond */
export async function mijnBondTonen(ctx) {
  const { db, env, persoon } = ctx;
  const r = await bondRij(db, persoon.id);
  // Wie er al een heeft, moet het altijd kunnen wissen.
  const mag = await magHet(ctx);
  if (!mag && !r) return json({ tonen: false });
  const open = r ? await ontgrendel(env, persoon.id, r.versleuteld) : null;
  return json({
    tonen: true, kan: mag && kluisKlaar(env),
    account: r ? { gebruiker: open?.gebruiker ?? null, getest_op: r.getest_op, geweigerd_op: r.geweigerd_op } : null,
  });
}

/** Eén poging bij de bond, binnen de grens. Geeft { uit } of { mis: Response, soort }. */
async function probeer({ db, persoon }, gegevens, { wat = PROBEER, grens = POGINGEN_PER_DAG, teVeel = null } = {}) {
  const al = await db
    .prepare(`SELECT count(*) AS n FROM logboek WHERE wie = ? AND wat = ? AND tijdstip > datetime('now', '-1 day')`)
    .bind(persoon.id, wat)
    .first('n');
  if (al >= grens) return { mis: fout(429, teVeel ?? `dat waren ${POGINGEN_PER_DAG} pogingen vandaag. Probeer het morgen opnieuw, zodat de bond je account niet afsluit`) };
  // Eerst noteren: zonder regel telt de grens niet, en dan proberen we niet.
  if (!(await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat }))) return { mis: fout(503, 'dat lukt nu even niet') };
  try {
    return { uit: await meldAanBijBond(gegevens) };
  } catch (e) {
    const soort = e instanceof BondFout ? e.soort : 'onverwacht';
    const tekst = {
      verkeerd: [400, 'Basketbal Vlaanderen aanvaardt die gebruikersnaam of dat wachtwoord niet'],
      geweigerd: [400, 'Basketbal Vlaanderen laat dit account nu niet toe. Meld je eerst aan op hun website en probeer het daarna opnieuw'],
      extra: [400, 'je wachtwoord klopt, maar Basketbal Vlaanderen vraagt nog iets, zoals nieuwe voorwaarden. Meld je eerst aan op hun website en probeer het daarna opnieuw'],
      onbereikbaar: [503, 'Basketbal Vlaanderen antwoordt nu niet. Probeer het later opnieuw'],
      onverwacht: [502, 'het aanmelden bij Basketbal Vlaanderen werkt nu niet zoals verwacht. De beheerder kan het zien in het logboek'],
    }[soort];
    // Een foutief wachtwoord is geen storing; de rest wil de beheerder weten. De
    // details komen uit onze eigen tekst (bondlogin.js), nooit van de bond.
    if (soort !== 'verkeerd') {
      await logSchrijf(db, { soort: 'fout', wat: 'aanmelden bij Basketbal Vlaanderen mislukt', details: e instanceof BondFout ? e.message : 'onbekende fout', afgehandeld: soort === 'onverwacht' ? 0 : 1 });
    }
    return { mis: fout(...tekst), soort };
  }
}

const cijfers = (nr) => String(nr ?? '').replace(/\D/g, '').replace(/^0+/, '');
/** Hoort het account bij een ander lid? Enkel een waarschuwing: we weten niet hoe zeker dit nummer is. */
const anderLid = (persoon, uit) => Boolean(cijfers(persoon.lid_nr) && cijfers(uit.lid_nr) && cijfers(persoon.lid_nr) !== cijfers(uit.lid_nr));

/** POST /api/mij/bond { gebruiker, wachtwoord }: testen, en pas dan bewaren. */
export async function mijnBondBewaren(ctx) {
  const { db, env, persoon, request } = ctx;
  if (!(await magHet(ctx))) return fout(403, 'de club heeft dit niet voor jou aangezet');
  if (!kluisKlaar(env)) return fout(503, 'dit is op deze installatie nog niet ingesteld');
  const body = (await leesJson(request)) ?? {};
  const gebruiker = typeof body.gebruiker === 'string' ? body.gebruiker.trim() : '';
  // Een wachtwoord nooit bijknippen: een spatie kan erbij horen.
  const wachtwoord = typeof body.wachtwoord === 'string' ? body.wachtwoord : '';
  if (!gebruiker || !wachtwoord) return fout(400, 'vul je gebruikersnaam en je wachtwoord in');
  if (gebruiker.length > MAX_LENGTE || wachtwoord.length > MAX_LENGTE) return fout(400, `hoogstens ${MAX_LENGTE} tekens`);

  const { uit, mis } = await probeer(ctx, { gebruiker, wachtwoord });
  if (mis) return mis;

  const nieuw = !(await bondRij(db, persoon.id));
  await db
    .prepare(
      `INSERT INTO bond_accounts (persoon_id, versleuteld) VALUES (?, ?)
       ON CONFLICT (persoon_id) DO UPDATE SET versleuteld = excluded.versleuteld, getest_op = datetime('now'), geweigerd_op = NULL`
    )
    .bind(persoon.id, await vergrendel(env, persoon.id, { gebruiker, wachtwoord }))
    .run();
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: `account van Basketbal Vlaanderen ${nieuw ? 'ingesteld' : 'gewijzigd'}`,
    details: `aanmelden gelukt, toegangsbewijs ${uit.toegang ? 'gekregen' : 'niet gekregen'}`,
  });
  // Aanmelden met het account bewijst het nummer (S23, 0.88.0): bij een lid van een andere
  // club, en bij wie nog geen nummer had. Een ander nummer overschrijven doen we niet.
  const zelfde = cijfers(persoon.lid_nr) === cijfers(uit.lid_nr);
  if (cijfers(uit.lid_nr) && (zelfde || !persoon.lid_nr)) {
    await db.prepare(`UPDATE personen SET lid_nr = coalesce(lid_nr, ?), lid_club_bewezen_op = datetime('now') WHERE id = ?`).bind(String(uit.lid_nr), persoon.id).run();
  }
  // Zo merkt iemand het ook als een ander dit in zijn naam deed. Mislukt het
  // bericht, dan is het account wel bewaard.
  await verwittig(ctx, {
    persoon_id: persoon.id,
    onderwerp: 'Je account van Basketbal Vlaanderen is ingesteld',
    inhoud: 'Het aanmelden bij Basketbal Vlaanderen is gelukt, en je account is versleuteld bewaard in TeamAssist. ' +
      'Je kan het altijd wissen: open Mijn gegevens onder je naam.\n\nWas jij dit niet? Wijzig dan je wachtwoord bij Basketbal Vlaanderen en laat het weten aan de club.',
    kort: 'Je account van Basketbal Vlaanderen is getest en bewaard.',
    soort: 'account',
  }).catch(() => {});
  return json({ ok: true, ander_lid: anderLid(persoon, uit) });
}

/** POST /api/mij/bond/test: werkt het bewaarde account nog? */
export async function mijnBondTesten(ctx) {
  const { db, env, persoon } = ctx;
  const r = await bondRij(db, persoon.id);
  if (!r) return fout(404, 'er is geen account bewaard');
  if (!(await magHet(ctx))) return fout(403, 'de club heeft dit niet voor jou aangezet');
  const gegevens = await ontgrendel(env, persoon.id, r.versleuteld);
  if (!gegevens) return fout(409, 'het bewaarde account is niet meer te lezen. Vul het opnieuw in');
  const { mis, soort } = await probeer(ctx, gegevens);
  if (soort === 'verkeerd') await db.prepare(`UPDATE bond_accounts SET geweigerd_op = datetime('now') WHERE persoon_id = ?`).bind(persoon.id).run();
  if (mis) return mis;
  await db.prepare(`UPDATE bond_accounts SET getest_op = datetime('now'), geweigerd_op = NULL WHERE persoon_id = ?`).bind(persoon.id).run();
  return json({ ok: true });
}

/** Waarom de app stopt met een account, en wat iemand eraan doet. */
const STOP = {
  verkeerd: 'Basketbal Vlaanderen aanvaardt de gebruikersnaam of het wachtwoord niet meer. Vul je account opnieuw in.',
  geweigerd: 'Basketbal Vlaanderen laat je account nu niet toe. Meld je eerst aan op hun website, en klik daarna op Opnieuw testen.',
  extra: 'Basketbal Vlaanderen vraagt nog iets, zoals nieuwe voorwaarden. Meld je eerst aan op hun website, en klik daarna op Opnieuw testen.',
};

/**
 * Aanmelden met het bewaarde account, voor iets wat iemand wil zien (0.94.0).
 *
 * Weigert de bond, dan stopt de app meteen: elke volgende poging met hetzelfde wachtwoord
 * brengt iemand dichter bij een afgesloten account. Hij krijgt één bericht, en tot hij het
 * zelf rechtzet, wordt er niets meer geprobeerd.
 */
export async function aanmeldenMetBewaard(ctx, r) {
  const { db, env, persoon } = ctx;
  const gegevens = await ontgrendel(env, persoon.id, r.versleuteld);
  if (!gegevens) return { mis: fout(409, 'je bewaarde account is niet meer te lezen. Vul het opnieuw in bij Mijn gegevens') };
  const uit = await probeer(ctx, gegevens, { wat: VERLOOP, grens: VERLOOP_PER_DAG, teVeel: 'dat is genoeg voor vandaag, zodat de bond je account niet afsluit. Probeer het morgen opnieuw' });
  if (!STOP[uit.soort]) return uit;
  const gestopt = await db.prepare(`UPDATE bond_accounts SET geweigerd_op = datetime('now') WHERE persoon_id = ? AND geweigerd_op IS NULL`).bind(persoon.id).run();
  if (gestopt.meta?.changes) {
    await verwittig(ctx, {
      persoon_id: persoon.id,
      onderwerp: 'Je account van Basketbal Vlaanderen werkt niet meer',
      inhoud: `${STOP[uit.soort]}\n\nDat doe je in TeamAssist bij Mijn gegevens, onder je naam. Tot dan probeert TeamAssist het niet meer, zodat de bond je account niet afsluit. De rest van de app werkt gewoon verder.`,
      kort: 'Je account van Basketbal Vlaanderen werkt niet meer. Kijk bij Mijn gegevens.',
      soort: 'account',
    }).catch(() => {});
  }
  return uit;
}

/** POST /api/mij/bond/wissen: kan altijd, ook als de club het intussen uitzette. */
export async function mijnBondWissen({ db, persoon }) {
  const uit = await db.prepare(`DELETE FROM bond_accounts WHERE persoon_id = ?`).bind(persoon.id).run();
  if (uit.meta?.changes) await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'account van Basketbal Vlaanderen gewist' });
  return json({ ok: true });
}
