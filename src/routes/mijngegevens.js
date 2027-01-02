// Mijn gegevens: bekijken, aanpassen en opvragen (0.62.0).
//
// Zoals bij de voorkeuren wijzigt iemand hier enkel zichzelf, of zijn eigen
// minderjarig kind. De persoon komt uit het token; `voor` telt pas als
// ouder_kind het bevestigt.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf, vandaagAl } from '../lib/logboek.js';
import { schoon, pasPersoonAan, zelfInTeVullen } from '../lib/persoonwijzigen.js';
import { isMinderjarig, kinderenVan, magOpContactlijst, oudersVan } from '../lib/namens.js';
import { inzageVan } from '../lib/inzage.js';
import { gebruikCode } from '../lib/aanmeldcodes.js';
import { bevestigd, standVan } from '../lib/contactbewijs.js';
import { gsmNummer } from '../lib/gsm.js';
import { smsAan } from '../lib/smsdienst.js';
import { VIA_GSM, nieuwGeheim, sluitSessies } from '../lib/sessies.js';
import { verwittig } from '../lib/verwittigen.js';
import { stelVraag } from './clubvragen.js';
import { normaliseerEmail, neemBeurt, stuurCode } from './aanmeldlink.js';
import { brusselDatum } from '../lib/klok.js';

// Het lidnummer en de naam bij de bond horen hier bewust niet bij: die zijn van
// Basketbal Vlaanderen. Het e-mailadres heeft een eigen weg, met een code.
export const ZELF_AANPASBAAR = ['voornaam', 'achternaam', 'geboortedatum', 'tel_gsm', 'tel_vast', 'straat', 'nummer', 'bus', 'postcode', 'gemeente'];
const VERPLICHT = { voornaam: 'een voornaam is verplicht', achternaam: 'een achternaam is verplicht' };
const MAX_LENGTE = 100;
export const CODES_PER_DAG = 5;
const CODE_LOGREGEL = 'code voor een nieuw e-mailadres gevraagd';


/** De persoon om wie het gaat, of null als dat niet mag. */
export async function doelwit(db, persoon, voor) {
  if (!voor || voor === persoon.id) return { doel: persoon, namens: false };
  const kind = (await kinderenVan(db, persoon.id)).find((k) => k.id === voor);
  // Een meerderjarig kind beslist zelf over zijn gegevens.
  if (!kind || !isMinderjarig(kind.geboortedatum)) return null;
  return { doel: await db.prepare(`SELECT * FROM personen WHERE id = ?`).bind(voor).first(), namens: true };
}

/**
 * Een minderjarige met ouders in de app past zijn geboortedatum niet zelf aan:
 * wie zich meerderjarig maakt, zet daarmee het meelezen van zijn ouders uit
 * zonder hun toestemming (namens.js).
 */
async function vast(db, { doel, namens }) {
  if (namens || !isMinderjarig(doel.geboortedatum)) return [];
  return (await oudersVan(db, doel.id)).length ? ['geboortedatum'] : [];
}

/** GET /api/mij/gegevens?voor= */
export async function gegevensTonen({ db, env, persoon, request }) {
  const wie = await doelwit(db, persoon, new URL(request.url).searchParams.get('voor'));
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');
  const { doel } = wie;
  const kinderen = (await kinderenVan(db, persoon.id)).filter((k) => isMinderjarig(k.geboortedatum));
  const ouders = await oudersVan(db, doel.id);
  const stand = await standVan(db, doel);
  return json({
    id: doel.id,
    velden: Object.fromEntries(ZELF_AANPASBAAR.map((v) => [v, doel[v] ?? null])),
    vast: await vast(db, wie),
    email: doel.email ?? null,
    email_aanpasbaar: !wie.namens,
    // Of het bevestigd is (S104, 0.108.0): niet verplicht, en enkel voor jezelf. `gsm_kan`: de club stuurt sms'en.
    bevestigd: wie.namens ? null : { email: stand.email?.stand ?? null, gsm: stand.gsm?.stand ?? null },
    gsm_kan: !wie.namens && Boolean(gsmNummer(doel.tel_gsm)) && (await smsAan(db, env)),
    lid_nr: doel.lid_nr ?? null,
    lid_club: doel.lid_club ?? null,
    lid_zelf: zelfInTeVullen(doel),
    foto: { ja: doel.foto_toestemming === null || doel.foto_toestemming === undefined ? null : doel.foto_toestemming === 1, op: doel.foto_op ?? null, zelf: magFotoZetten(wie, ouders) },
    // null: niet te kiezen, want het nummer van een minderjarige delen we nooit.
    contactlijst: !wie.namens && magOpContactlijst(doel, ouders) ? doel.gsm_delen === 'team' : null,
    ouders: wie.namens ? ouders.map((o) => `${o.voornaam} ${o.achternaam}`.trim()) : null,
    ouder_gevraagd: wie.namens
      ? ((await db.prepare(`SELECT voornaam, achternaam FROM ouder_vragen WHERE kind_id = ? ORDER BY id`).bind(doel.id).all()).results ?? []).map((v) => `${v.voornaam} ${v.achternaam}`)
      : null,
    kinderen: kinderen.map((k) => ({ id: k.id, naam: `${k.voornaam} ${k.achternaam}`.trim() })),
  });
}

/** Voor een minderjarige beslist zijn ouder over foto's, als die in de app staat. */
const magFotoZetten = (wie, ouders) => wie.namens || !isMinderjarig(wie.doel.geboortedatum) || !ouders.length;

/**
 * GET /api/mij/aanvullen: wat ontbreekt nog, om het één keer te vragen (C47, 0.95.0).
 *
 * Aan een minderjarige met ouders in de app vragen we niets: over foto's beslist zijn ouder, en
 * de begeleiding belt de ouder.
 */
export async function aanvullenTonen({ db, persoon, met }) {
  const zelf = magFotoZetten({ doel: persoon, namens: false }, await oudersVan(db, persoon.id));
  const kinderen = (await kinderenVan(db, persoon.id)).filter((k) => isMinderjarig(k.geboortedatum));
  const nietGezegd = (p) => (p.foto_toestemming ?? null) === null;
  return json({
    gsm: zelf && !schoon(persoon.tel_gsm),
    // Binnengekomen met een sms (S123, 0.108.0): met een e-mailadres of Face ID kost de volgende keer niets.
    email: Boolean(met?.startsWith(VIA_GSM)) && (await standVan(db, persoon)).email?.stand !== 'ja',
    foto: [
      ...(zelf && nietGezegd(persoon) ? [{ id: persoon.id, zelf: true }] : []),
      ...kinderen.filter(nietGezegd).map((k) => ({ id: k.id, naam: `${k.voornaam} ${k.achternaam}`.trim() })),
    ],
  });
}

/**
 * POST /api/mij/toestemming  { voor?, foto?: ja/nee, contactlijst?: ja/nee } (0.88.0)
 *
 * Twee keuzes die altijd te herroepen zijn. Geen antwoord is geen toestemming: de
 * begeleiding ziet dan dat er nog niets gezegd is.
 */
export async function toestemmingZetten({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const wie = await doelwit(db, persoon, body.voor);
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');
  const ouders = await oudersVan(db, wie.doel.id);
  if (typeof body.foto === 'boolean') {
    if (!magFotoZetten(wie, ouders)) return fout(403, 'over foto\'s beslist je ouder');
    await db
      .prepare(`UPDATE personen SET foto_toestemming = ?, foto_op = datetime('now'), foto_door = ? WHERE id = ?`)
      .bind(body.foto ? 1 : 0, persoon.id, wie.doel.id)
      .run();
    // Te bewijzen: een toestemming die later betwist wordt, moet ergens staan.
    await logSchrijf(db, {
      soort: 'beheer', wie: persoon.id, wat: body.foto ? "toestemming voor foto's gegeven" : "geen toestemming voor foto's",
      details: `${wie.doel.voornaam} ${wie.doel.achternaam}`.trim(),
    });
  } else if (typeof body.contactlijst === 'boolean') {
    if (wie.namens || !magOpContactlijst(wie.doel, ouders)) return fout(403, 'het nummer van een minderjarige komt niet op de contactlijst');
    await db.prepare(`UPDATE personen SET gsm_delen = ? WHERE id = ?`).bind(body.contactlijst ? 'team' : 'begeleiding', persoon.id).run();
  } else return fout(400, 'er valt niets te kiezen');
  return json({ ok: true });
}

/** POST /api/mij/gegevens  { voor?, voornaam?, … } */
export async function gegevensBewaren({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const wie = await doelwit(db, persoon, body.voor);
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');

  const velden = {};
  for (const veld of ZELF_AANPASBAAR) if (Object.hasOwn(body, veld)) velden[veld] = schoon(body[veld]);
  if (!Object.keys(velden).length) return fout(400, 'er valt niets te wijzigen');
  for (const [veld, uitleg] of Object.entries(VERPLICHT)) {
    if (Object.hasOwn(velden, veld) && !velden[veld]) return fout(400, uitleg);
  }
  if (Object.values(velden).some((v) => v && v.length > MAX_LENGTE)) return fout(400, `hoogstens ${MAX_LENGTE} tekens per veld`);
  const vandaag = brusselDatum();
  if (velden.geboortedatum && (velden.geboortedatum > vandaag || velden.geboortedatum < '1900')) return fout(400, 'die geboortedatum kan niet');
  for (const veld of await vast(db, wie)) {
    if (Object.hasOwn(velden, veld) && velden[veld] !== (wie.doel[veld] ?? null)) {
      return fout(403, 'je geboortedatum laat je door je ouder of de club aanpassen');
    }
  }

  const uit = await pasPersoonAan(db, wie.doel.id, velden);
  if (uit.fout) return fout(400, uit.fout);
  if (uit.gewijzigd.length) {
    // De namen van de velden, niet de waarden: het logboek is geen adreslijst.
    await logSchrijf(db, {
      soort: 'beheer', wie: persoon.id, wat: wie.namens ? 'gegevens van een kind aangepast' : 'eigen gegevens aangepast',
      details: `${wie.doel.voornaam} ${wie.doel.achternaam}: ${uit.gewijzigd.join(', ')}`,
    });
  }
  return json({ gewijzigd: uit.gewijzigd });
}

/**
 * POST /api/mij/email/code  { email } — stap 1 van een nieuw adres.
 *
 * Het adres is de sleutel om binnen te raken. Een tikfout sluit iemand buiten,
 * en met andermans adres kan die binnen. Daarom vertrekt er eerst een code
 * naar het nieuwe adres, zoals bij het aanmelden.
 */
export async function emailCode(ctx) {
  const { db, persoon, request } = ctx;
  const email = normaliseerEmail((await leesJson(request))?.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > MAX_LENGTE) return fout(400, 'dat is geen e-mailadres');
  // Je eigen adres kan ook: dan bevestig je het enkel (S104, 0.108.0).
  const eigen = email === String(persoon.email ?? '').toLowerCase();
  if (eigen && (await standVan(db, persoon)).email?.stand === 'ja') return fout(400, 'dat is al je adres');

  if ((await vandaagAl(db, persoon.id, CODE_LOGREGEL)) >= CODES_PER_DAG) return fout(429, 'dat was de laatste poging voor vandaag; vraag de club om je adres te wijzigen');
  if (!(await neemBeurt(db, persoon.id))) return fout(429, 'er vertrok net al een mail; wacht een minuut');
  // Eerst noteren: zonder regel telt de grens niet, en dan vertrekt er niets.
  if (!(await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: CODE_LOGREGEL }))) return fout(503, 'dat lukt nu even niet');

  // Staat het adres al bij iemand, dan vertrekt er niets, en is het antwoord
  // hetzelfde: anders kan elk lid uitzoeken wie er nog lid is.
  const poging = nieuwGeheim(16);
  const bezet = await db.prepare(`SELECT 1 AS ja FROM personen WHERE email = ? AND id <> ?`).bind(email, persoon.id).first();
  if (!bezet) {
    try {
      await stuurCode(ctx, { email, taal: persoon.taal, doel: 'adres', persoonId: persoon.id, poging });
    } catch (e) {
      await logSchrijf(db, { soort: 'fout', wie: persoon.id, wat: 'code voor een nieuw e-mailadres niet verstuurd', details: String(e.message || e), afgehandeld: 0 });
      return fout(502, 'de mail kon niet vertrekken; probeer het straks opnieuw');
    }
  }
  return json({ ok: true, poging });
}

/**
 * POST /api/mij/email  { code, pogingen } — stap 2. Het adres komt uit de code, nooit uit het
 * verzoek zelf.
 */
export async function emailWijzigen(ctx) {
  const { db, persoon, sessie, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const bewijs = await gebruikCode(db, { code: body.code, pogingen: body.pogingen, doel: 'adres', persoonId: persoon.id });
  if (!bewijs) return fout(400, 'die code klopt niet, of ze is niet meer geldig');
  const { email } = bewijs;
  if (await db.prepare(`SELECT 1 AS ja FROM personen WHERE email = ? AND id <> ?`).bind(email, persoon.id).first()) {
    return fout(409, 'dat e-mailadres staat al bij iemand anders');
  }
  if (persoon.email && persoon.email.toLowerCase() === email) {
    // Hetzelfde adres: er verandert niets, dus blijft hij overal aangemeld.
    await bevestigd(db, persoon.id, 'email', email).run();
    await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: 'e-mailadres bevestigd' });
    return json({ email });
  }
  // Naar het oude adres, dus voor de wijziging: wie dit niet zelf deed, moet het weten.
  if (persoon.email) {
    await verwittig(ctx, {
      persoon_id: persoon.id, soort: 'systeem', onderwerp: 'Je e-mailadres is gewijzigd', kort: 'Je e-mailadres is gewijzigd',
      inhoud: `Je meldt je voortaan aan met ${email}.\n\nWas jij dit niet? Laat het meteen weten aan de club.`,
    });
  }
  const uit = await pasPersoonAan(db, persoon.id, { email }, { bewezen: true });
  if (uit.fout) return fout(uit.fout.includes('iemand anders') ? 409 : 400, uit.fout);
  // Hier blijft hij aangemeld. Elders bewees hij enkel het oude adres: daar meldt hij zich opnieuw aan.
  await db.batch([
    db.prepare(`UPDATE sessies SET email = ? WHERE id = ? AND persoon_id = ?`).bind(email, sessie ?? '', persoon.id),
    db.prepare(`UPDATE accounts SET email = ? WHERE persoon_id = ?`).bind(email, persoon.id),
    // Face ID of een vingerafdruk (0.98.0): enkel wat op dit toestel dient, gaat mee naar het nieuwe adres.
    db.prepare(`DELETE FROM passkeys WHERE persoon_id = ? AND sessie_id IS NOT ?`).bind(persoon.id, sessie ?? ''),
    db.prepare(`UPDATE passkeys SET email = ? WHERE persoon_id = ?`).bind(email, persoon.id),
    bevestigd(db, persoon.id, 'email', email),
  ]);
  await sluitSessies(db, 'persoon_id = ? AND id <> ?', persoon.id, sessie ?? '');
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'eigen e-mailadres gewijzigd' });
  return json({ email });
}

/** GET /api/mij/inzage?voor= — alles wat er over iemand bewaard is. */
export async function inzage({ db, persoon, request }) {
  const wie = await doelwit(db, persoon, new URL(request.url).searchParams.get('voor'));
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');
  return json({
    naam: `${wie.doel.voornaam} ${wie.doel.achternaam}`.trim(),
    opgemaakt: new Date().toISOString(),
    groepen: await inzageVan(db, wie.doel, { doorOuder: wie.namens }),
  });
}

/**
 * POST /api/mij/gegevens/vraag  { voor?, tekst } — iets laten verbeteren of wissen.
 *
 * Ze staat bij de vragen aan de club tot een beheerder antwoordt (clubvragen.js): de club
 * heeft daar een maand voor, ook als de mail niet aankwam.
 */
export async function vraagAanClub(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const wie = await doelwit(db, persoon, body.voor);
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');
  return stelVraag(ctx, { soort: 'gegevens', tekst: body.tekst, over: wie.namens ? wie.doel : null });
}
