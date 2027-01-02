// Een persoon bekijken en aanpassen.
//
// De bron-vlag-logica zelf staat in src/lib/persoonwijzigen.js, herbruikt door
// het sjabloon (src/routes/admin/sjabloon.js). Dit bestand is de HTTP-laag
// eromheen: uitpakken van het verzoek, valideren wat er binnenkomt, en
// loggen.

import { standVan } from '../../lib/contactbewijs.js';
import { smsAan } from '../../lib/smsdienst.js';
import { TAAL_GEKEND, TAAL_VAN_DE_CLUB } from '../../lib/taal.js';
import { meldPloegwijziging } from '../../lib/ploegwijziging.js';
import { meldOudAdres } from '../../lib/verwittigen.js';
import { meldClubbeheerders } from '../../officials/ontvangers.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { normaliseerNaam } from '../../lib/naam.js';
import { AANPASBAAR, schoon, controleer, klaarmaken, pasPersoonAan } from '../../lib/persoonwijzigen.js';
import { isMinderjarig, koppelOuder, meelezen, oudersVan, kinderenVan } from '../../lib/namens.js';
import { rondAfAlsIedereenJa } from '../meelezen.js';
import { NIET_GEVONDEN, ZONDER_DATUM, bewaarGevonden, vanEenAnder } from '../andereclub.js';
import { zoekLidnummer } from '../../lib/bondclubs.js';

export { AANPASBAAR, controleer };

const volledigeNaam = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();

const OP_DE_FICHE = [
  'id', 'voornaam', 'achternaam', 'naam_vbl', 'email', 'tel_gsm', 'tel_vast', 'geboortedatum', 'straat', 'nummer', 'bus', 'postcode', 'gemeente',
  'lid_nr', 'lid_club', 'lid_club_bewezen_op', 'lid_club_zelf_op', 'taal', 'actief',
];

export async function persoonTonen(ctx) {
  const { db, env, request, seizoen } = ctx;
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return fout(400, 'id ontbreekt');

  // Enkel wat de fiche toont (0.96.0): een sleutel of een stempel van de app zelf hoort hier niet.
  const { ouders_meelezen: gekozen, gekend, ...persoon } = (await db.prepare(`SELECT ${OP_DE_FICHE.map((k) => `p.${k}`).join(', ')}, p.ouders_meelezen, ${TAAL_GEKEND} AS gekend FROM personen p WHERE p.id = ?`).bind(id).first()) ?? {};
  if (!persoon.id) return fout(404, 'die persoon bestaat niet');

  const ploegen = await db
    .prepare(
      `SELECT t.guid, t.naam, t.categorie, ts.bij_bond, ts.bron
         FROM team_spelers ts
         JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
        WHERE ts.persoon_id = ? AND ts.seizoen = ?
        ORDER BY t.categorie`
    )
    .bind(id, seizoen.code)
    .all();

  const rollen = await db
    .prepare(
      `SELECT r.rol, r.team_guid, r.bron, coalesce(t.naam_kort, t.naam) AS team_naam
         FROM rollen r
         LEFT JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen
        WHERE r.persoon_id = ? AND (r.seizoen IS NULL OR r.seizoen = ?)`
    )
    .bind(id, seizoen.code)
    .all();

  // Ouders en kinderen (0.32.0), met bij een kind of de ouders zijn
  // berichten meekrijgen — dat verklaart waarom een ouder een mail kreeg.
  const ouders = await oudersVan(db, id);
  const kinderen = (await kinderenVan(db, id)).map((k) => ({
    id: k.id,
    voornaam: k.voornaam,
    achternaam: k.achternaam,
    ouders_meelezen: meelezen(k).aan,
  }));

  const stand = await standVan(db, persoon);
  const account = await db.prepare(`SELECT eerste_aanmelding, laatste_aanmelding FROM accounts WHERE persoon_id = ?`).bind(id).first();

  return json({
    persoon,
    // Bevestigd of niet (S104, 0.108.0), en of de club sms'en kan sturen.
    bevestigd: { email: stand.email, gsm: stand.gsm }, geweigerd: stand.geweigerd, sms: await smsAan(db, env),
    // Zo niet, dan vertrekken zijn eerste berichten in drie talen.
    taal_gekend: gekend === 1,
    account: account ?? null,
    minderjarig: persoon.geboortedatum ? isMinderjarig(persoon.geboortedatum) : null,
    ploegen: ploegen.results ?? [],
    rollen: rollen.results ?? [],
    ouders: ouders.map((o) => ({ id: o.id, voornaam: o.voornaam, achternaam: o.achternaam })),
    kinderen,
    ouders_meelezen: ouders.length ? meelezen({ ...persoon, ouders_meelezen: gekozen }).aan : null,
    aanpasbaar: Object.keys(AANPASBAAR),
  });
}

/**
 * POST /api/admin/persoon/nieuw  { voornaam, achternaam, geboortedatum?, email?, tel_gsm?, toch? } (0.74.0)
 *
 * Voor wie de bond niet kent: een ouder, een vrijwilliger, een nieuw lid. Kent de
 * bond hem later wel, dan herkent ledensync.js hem aan naam en geboortedatum.
 * Staat die naam er al, dan eerst een vraag: twee fiches van één persoon samenvoegen
 * kan (samenvoegen.js), maar ze vermijden is beter.
 */
export async function persoonNieuw(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const ruw = {};
  for (const veld of ['voornaam', 'achternaam', 'geboortedatum', 'email', 'tel_gsm']) ruw[veld] = schoon(body[veld]);
  if (!ruw.voornaam || !ruw.achternaam) return fout(400, 'vul een voornaam en een achternaam in');
  if (Object.values(ruw).some((v) => v && v.length > 100)) return fout(400, 'hoogstens 100 tekens per veld');
  const { velden, fouten } = klaarmaken(ruw);
  if (fouten.length) return fout(400, fouten.join('; '));

  if (velden.email) {
    const al = await db.prepare(`SELECT voornaam, achternaam FROM personen WHERE email = ?`).bind(velden.email).first();
    if (al) return fout(409, `dat e-mailadres staat al bij ${`${al.voornaam} ${al.achternaam}`.trim() || 'iemand anders'}`);
  }
  if (body.toch !== true) {
    // In code en niet in SQL: lower() van SQLite kent geen accenten.
    const naam = normaliseerNaam(`${velden.voornaam} ${velden.achternaam}`);
    const alle = await db.prepare(`SELECT id, voornaam, achternaam, geboortedatum, actief FROM personen WHERE is_testpersoon = 0`).all();
    const zelfde = (alle.results ?? []).filter((p) => normaliseerNaam(`${p.voornaam} ${p.achternaam}`) === naam);
    if (zelfde.length) return json({ bestaat: zelfde.map((p) => ({ ...p, actief: Boolean(p.actief) })) });
  }

  const id = `p-${crypto.randomUUID()}`;
  await db
    .prepare(`INSERT INTO personen (id, voornaam, achternaam, geboortedatum, email, tel_gsm, taal) VALUES (?, ?, ?, ?, ?, ?, ${TAAL_VAN_DE_CLUB})`)
    .bind(id, velden.voornaam, velden.achternaam, velden.geboortedatum, velden.email, velden.tel_gsm)
    .run();
  await logSchrijf(db, { soort: 'beheer', wie: beheerder.id, wat: 'persoon toegevoegd', details: id });
  return json({ id });
}

export async function persoonBewaren(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const id = body?.id;
  if (!id) return fout(400, 'id ontbreekt');

  // Enkel velden die aangepast mogen worden. Wat er verder in de body staat,
  // wordt genegeerd in plaats van geweigerd: een frontend die een extra veld
  // meestuurt, hoort daar niet op vast te lopen.
  const velden = {};
  for (const veld of Object.keys(AANPASBAAR)) {
    if (Object.hasOwn(body, veld)) velden[veld] = schoon(body[veld]);
  }
  if (!Object.keys(velden).length) return fout(400, 'er valt niets te wijzigen');

  const voordien = await db.prepare(`SELECT email, taal FROM personen WHERE id = ?`).bind(id).first();
  // Geen taal: nog niet gekozen (0.108.0). Dan geldt die van de club, en gaan de eerste berichten in drie talen.
  const taalKeuze = Object.hasOwn(velden, 'taal') ? Number(velden.taal !== null) : null;
  if (taalKeuze === 0) velden.taal = await db.prepare(`SELECT ${TAAL_VAN_DE_CLUB} AS taal`).first('taal');
  const uitkomst = await pasPersoonAan(db, id, velden);
  if (uitkomst.fout === 'bestaat niet') return fout(404, 'die persoon bestaat niet');
  if (uitkomst.fout) {
    const isConflict = uitkomst.fout.includes('iemand anders');
    return fout(isConflict ? 409 : 400, uitkomst.fout);
  }

  if (taalKeuze !== null) await db.prepare(`UPDATE personen SET taal_gekozen = ? WHERE id = ?`).bind(taalKeuze, id).run();

  if (uitkomst.gewijzigd.length) {
    await logSchrijf(db, {
      soort: 'beheer',
      wie: beheerder.id,
      wat: 'persoon aangepast',
      details: `${id}: ${uitkomst.gewijzigd.join(', ')}`,
    });
  }

  if (uitkomst.gewijzigd.includes('email')) {
    const nieuw = await db.prepare(`SELECT email FROM personen WHERE id = ?`).bind(id).first('email');
    await meldOudAdres(ctx, { oud: voordien.email, nieuw, taal: voordien.taal });
  }

  return json({ id, gewijzigd: uitkomst.gewijzigd, bron_gezet: uitkomst.bronnen ?? [] });
}

/**
 * POST /api/admin/persoon/andere-club  { id, lid_nr, lid_club } (S23, 0.88.0)
 *
 * Wie bij een andere club aangesloten is maar hier meedoet (een coach, een ouder). Het
 * nummer vult iemand met de hand in, of de app zoekt het bij de gekozen club (S129).
 * Vulde iemand het zelf in (S117), dan is het hiermee nagekeken.
 * `lid_club` leeg: weer gewoon van onze club, en dan volgt de app de bond opnieuw.
 */
export async function persoonAndereClub({ db, persoon: beheerder, request }) {
  const body = (await leesJson(request)) ?? {};
  const lid_club = schoon(body.lid_club);
  const lid_nr = schoon(body.lid_nr);
  if ((lid_club?.length ?? 0) > 100 || (lid_nr?.length ?? 0) > 30) return fout(400, 'dat is te lang');
  if (lid_club && !/^[\dA-Za-z./ -]+$/.test(lid_nr ?? '')) return fout(400, 'vul ook het lidnummer in');
  const oud = await db.prepare(`SELECT lid_nr FROM personen WHERE id = ?`).bind(body.id ?? '').first();
  if (!oud) return fout(404, 'die persoon bestaat niet');
  const nummer = lid_club ? lid_nr : oud.lid_nr;
  await db
    .prepare(`UPDATE personen SET lid_club = ?1, lid_nr = ?2, lid_club_bewezen_op = CASE WHEN ?1 IS NOT NULL AND lid_nr IS ?2 THEN lid_club_bewezen_op END, lid_club_zelf_op = NULL, gewijzigd = datetime('now') WHERE id = ?3`)
    .bind(lid_club, nummer, body.id)
    .run();
  await logSchrijf(db, { soort: 'beheer', wie: beheerder.id, wat: lid_club ? 'lid bij een andere club' : 'niet meer lid bij een andere club', details: `${body.id}${lid_club ? `: ${lid_club}` : ''}` });
  return json({ ok: true });
}

/** POST /api/admin/persoon/andere-club/zoeken { id, lid_club } — het lidnummer opzoeken bij de gekozen club, en bewaren (S129, 0.112.0). */
export async function persoonAndereClubZoeken({ db, persoon: beheerder, request }) {
  const body = (await leesJson(request)) ?? {};
  const club = schoon(body.lid_club);
  if (!club || club.length > 100) return fout(400, 'kies eerst een club');
  const doel = await db.prepare(`SELECT id, voornaam, achternaam, geboortedatum FROM personen WHERE id = ? AND is_testpersoon = 0`).bind(body.id ?? '').first();
  if (!doel) return fout(404, 'die persoon bestaat niet');
  if (!doel.geboortedatum) return fout(409, ZONDER_DATUM);
  const uit = await zoekLidnummer(doel, club);
  if (!uit.lid_nr) {
    return fout(404, uit.reden === 'datum' ? 'er is wel iemand met die naam, maar met een andere geboortedatum. Kijk de geboortedatum op de fiche na' : NIET_GEVONDEN[uit.reden]);
  }
  const ander = await vanEenAnder(db, uit.lid_nr, doel.id);
  if (ander) return fout(409, `lidnummer ${uit.lid_nr} staat al bij ${volledigeNaam(ander)}. Is dat dezelfde persoon, voeg de twee fiches dan samen`);
  await bewaarGevonden(db, doel.id, uit);
  await logSchrijf(db, { soort: 'beheer', wie: beheerder.id, wat: 'lid bij een andere club', details: `${doel.id}: ${uit.club} (gevonden bij de bond)` });
  return json({ ok: true, lid_club: uit.club, lid_nr: uit.lid_nr });
}

/**
 * Markeren als te verwijderen, of dat terugdraaien.
 *
 * Verwijderen is nooit onmiddellijk: de persoon wordt inactief en is enkel nog
 * zichtbaar voor een beheerder. Het werkelijke wissen gebeurt later door een
 * geplande taak, zodat een vergissing dezelfde dag nog recht te zetten is.
 */
export async function persoonActief(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const id = body?.id;
  const actief = body?.actief ? 1 : 0;
  if (!id) return fout(400, 'id ontbreekt');

  if (id === beheerder.id && !actief) {
    return fout(400, 'je kan jezelf niet op te verwijderen zetten');
  }

  const bestaand = await db.prepare(`SELECT id FROM personen WHERE id = ?`).bind(id).first();
  if (!bestaand) return fout(404, 'die persoon bestaat niet');

  await db
    .prepare(
      `UPDATE personen
          SET actief = ?, inactief_sinds = CASE WHEN ? = 0 THEN datetime('now') ELSE NULL END,
              gewijzigd = datetime('now')
        WHERE id = ?`
    )
    .bind(actief, actief, id)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: actief ? 'persoon weer actief' : 'persoon op te verwijderen gezet',
    details: id,
  });

  return json({ id, actief: Boolean(actief) });
}

/**
 * Koppelt een bestaande persoon handmatig aan een team als speler, met
 * bron 'club'. Bedoeld voor wie de bond nog niet kent (een recreatieve
 * groep, iemand die net is toegetreden) én voor de testrol: er bestond tot
 * nu toe geen manier om zelf als speler in een ploeg te staan zonder erop te
 * wachten dat de bond het doorgeeft (backlog, punt Y).
 *
 * ledensync.js beschermt een bron-'club'-koppeling expliciet tegen de
 * eerstvolgende VBL-synchronisatie — die zet ze nooit stil op bij_bond = 0.
 */
export async function teamKoppelen(ctx) {
  const { db, persoon: beheerder, request, seizoen } = ctx;
  const body = await leesJson(request);
  const { persoon_id, team_guid } = body ?? {};
  if (!persoon_id || !team_guid) return fout(400, 'persoon_id en team_guid zijn verplicht');

  const persoon = await db.prepare(`SELECT id, voornaam, achternaam, is_testpersoon FROM personen WHERE id = ?`).bind(persoon_id).first();
  if (!persoon) return fout(404, 'die persoon bestaat niet');

  const team = await db
    .prepare(`SELECT guid, naam FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(team_guid, seizoen.code)
    .first();
  if (!team) return fout(404, 'dat team bestaat niet in dit seizoen');

  const zet = await db
    .prepare(
      `INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond)
            VALUES (?, ?, ?, 'club', 0)
       ON CONFLICT (persoon_id, team_guid, seizoen) DO NOTHING`
    )
    .bind(persoon_id, team_guid, seizoen.code)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'persoon handmatig aan team gekoppeld',
    details: `${persoon_id} → ${team.naam}`,
  });
  if (zet.meta?.changes && !persoon.is_testpersoon) await meldPloegwijziging(ctx, [{ guid: team_guid, naam: team.naam, bij: [volledigeNaam(persoon)], weg: [] }]);

  return json({ persoon_id, team_guid, seizoen: seizoen.code });
}

/**
 * Ontkoppelt een handmatige teamkoppeling. Enkel bron 'club' — een
 * VBL-gesynchroniseerde koppeling verwijder je hier niet, die loopt via de
 * synchronisatie zelf (bij_bond = 0 wanneer de bond iemand niet meer geeft).
 */
export async function teamOntkoppelen(ctx) {
  const { persoon_id, team_guid } = (await leesJson(ctx.request)) ?? {};
  if (!persoon_id || !team_guid) return fout(400, 'persoon_id en team_guid zijn verplicht');
  const uit = await ontkoppelSpeler(ctx, { persoon_id, team_guid });
  return uit.nee ?? json({ persoon_id, team_guid });
}

/** Ook voor een coach bij zijn eigen ploeg (vrijespelers.js). Geeft { naam } of { nee: Response }. */
export async function ontkoppelSpeler(ctx, { persoon_id, team_guid }) {
  const { db, persoon: beheerder, seizoen } = ctx;
  const rij = await db
    .prepare(
      `SELECT ts.bron, p.voornaam, p.achternaam, p.is_testpersoon, t.naam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
         LEFT JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
        WHERE ts.persoon_id = ? AND ts.team_guid = ? AND ts.seizoen = ?`
    )
    .bind(persoon_id, team_guid, seizoen.code)
    .first();
  if (!rij) return { nee: fout(404, 'die koppeling bestaat niet') };
  if (rij.bron !== 'club') {
    return { nee: fout(400, 'een koppeling van de bond ontkoppel je hier niet — dat loopt via de synchronisatie') };
  }

  await db
    .prepare(`DELETE FROM team_spelers WHERE persoon_id = ? AND team_guid = ? AND seizoen = ?`)
    .bind(persoon_id, team_guid, seizoen.code)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'handmatige teamkoppeling verwijderd',
    details: `${persoon_id} van team ${team_guid}`,
  });
  if (!rij.is_testpersoon) await meldPloegwijziging(ctx, [{ guid: team_guid, naam: rij.naam ?? 'je ploeg', bij: [], weg: [volledigeNaam(rij)] }]);

  return { naam: volledigeNaam(rij) };
}

// YOADM, YO en YOPLUS sinds 0.30.0 (de module Officials): clubbreed, zoals
// ADMIN en FINADM — een official fluit voor de club, niet voor één ploeg.
const GELDIGE_ROLLEN = ['ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'MENTOR', 'BACKUP', 'COORD', 'COACH', 'PLOEGV'];
const CLUBBREDE_ROLLEN = ['ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'MENTOR', 'BACKUP'];

/**
 * Koppelt een bestaande persoon handmatig aan een rol, met bron 'club'.
 *
 * Enige weg vandaag om iemand COORD, PLOEGV, een tweede ADMIN of FINADM te
 * maken — geen daarvan komt automatisch mee via de VBL-synchronisatie (die
 * maakt enkel de rol COACH aan, uit tvlijst). Ook de allereerste ADMIN is zo
 * ontstaan: met een losse INSERT bij de opstart, niet via een scherm.
 *
 * ledensync.js beschermt een bron-'club'-rol al expliciet tegen de
 * eerstvolgende synchronisatie (rollenWeg filtert op bron === 'vbl') —
 * dezelfde bescherming die een handmatig gekoppelde speler in team_spelers
 * al had sinds 0.17.0.
 */
export async function rolKoppelen(ctx) {
  const { db, persoon: beheerder, request, seizoen } = ctx;
  const body = await leesJson(request);
  const { persoon_id, rol, team_guid } = body ?? {};

  if (!persoon_id || !rol) return fout(400, 'persoon_id en rol zijn verplicht');
  if (!GELDIGE_ROLLEN.includes(rol)) return fout(400, `rol moet een van ${GELDIGE_ROLLEN.join(', ')} zijn`);

  const clubbreed = CLUBBREDE_ROLLEN.includes(rol);
  if (clubbreed && team_guid) return fout(400, `${rol} is een clubbrede rol, geen team_guid nodig`);
  if (!clubbreed && !team_guid) return fout(400, `${rol} vraagt een team_guid`);

  const persoonRij = await db.prepare(`SELECT id, email FROM personen WHERE id = ?`).bind(persoon_id).first();
  if (!persoonRij) return fout(404, 'die persoon bestaat niet');

  // Zonder adres kan hij niet aanmelden, en telt de rol niet (src/lib/techniek.js).
  if (rol === 'ITADM' && !persoonRij.email) return fout(400, 'een IT Admin heeft een e-mailadres nodig');

  if (rol === 'ZAALADM' && !persoonRij.email) return fout(400, 'een Zaal Admin heeft een e-mailadres nodig');

  // Zonder ADMIN doet BACKUP niets; dat hoort niemand achteraf te ontdekken.
  if (rol === 'BACKUP' && !(await db.prepare(`SELECT 1 AS ja FROM rollen WHERE persoon_id = ? AND rol = 'ADMIN'`).bind(persoon_id).first())) {
    return fout(400, 'Volledige backup kan enkel bij iemand die ook Club Admin is');
  }

  let teamNaam = null;
  if (!clubbreed) {
    const team = await db
      .prepare(`SELECT guid, naam FROM teams WHERE guid = ? AND seizoen = ?`)
      .bind(team_guid, seizoen.code)
      .first();
    if (!team) return fout(404, 'dat team bestaat niet in dit seizoen');
    teamNaam = team.naam;
  }

  const gekoppeld = await db
    .prepare(
      `INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron)
            VALUES (?, ?, ?, ?, 'club')
       ON CONFLICT (persoon_id, rol, ifnull(team_guid, ''), ifnull(seizoen, '')) DO NOTHING`
    )
    .bind(persoon_id, rol, clubbreed ? null : team_guid, clubbreed ? null : seizoen.code)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'rol handmatig gekoppeld',
    details: `${persoon_id} → ${rol}${teamNaam ? ` (${teamNaam})` : ''}`,
  });

  if (MACHTIG[rol] && gekoppeld.meta?.changes) await meldRol(ctx, persoon_id, rol);

  return json({ persoon_id, rol, team_guid: clubbreed ? null : team_guid });
}

// Wat iemand met die rol kan, voor het bericht. Enkel de rollen waarmee je bij gegevens
// of geld van anderen komt.
const MACHTIG = {
  ADMIN: 'alles van de club bekijken en wijzigen, en zelf rollen geven',
  ITADM: 'de technische instellingen, het logboek en de backup beheren',
  ZAALADM: 'de zalen en de trainingen van elke ploeg beheren',
  FINADM: 'de vergoedingen van officials en coaches beheren, en het lidgeld',
  YOADM: 'de officials en hun aanduidingen beheren',
  BACKUP: 'alle persoonsgegevens van de club downloaden en terugzetten',
};

/**
 * Een beheerder kan elke rol geven, ook aan zichzelf. Dat valt niet te beletten, wel op te
 * merken: elke beheerder krijgt een bericht, ook wie de rol gaf. Deed iemand anders dat met zijn
 * account, dan ziet hij het zo (0.64.0 voor BACKUP, 0.96.0 voor de andere).
 */
async function meldRol(ctx, persoonId, rol) {
  const { db, persoon: beheerder } = ctx;
  const wie = await db.prepare(`SELECT voornaam, achternaam FROM personen WHERE id = ?`).bind(persoonId).first();
  const naam = (p) => `${p.voornaam} ${p.achternaam}`.trim();
  const backup = rol === 'BACKUP';
  await meldClubbeheerders(ctx, {
    onderwerp: backup ? 'Iemand kan nu een volledige backup nemen' : `${naam(wie)} kreeg de rol ${rol}`,
    kort: `${naam(wie)} kreeg de rol ${rol}`,
    inhoud: `${naam(beheerder)} gaf ${naam(wie)} de rol ${rol}. Die persoon kan nu ${MACHTIG[rol]}.\n\nWas dat niet de bedoeling? Neem de rol weg op de fiche van die persoon${backup ? ', en kijk in het logboek of er al een backup genomen is' : ''}.`,
  });
}

/**
 * Ontkoppelt een handmatige rol. Enkel bron 'club' — een
 * VBL-gesynchroniseerde rol (vandaag enkel COACH) verwijder je hier niet, die
 * loopt via de synchronisatie zelf.
 *
 * Een ADMIN kan zijn eigen ADMIN-rol niet verwijderen — dat zou de club
 * zonder beheerder kunnen achterlaten, dezelfde soort bescherming als bij
 * persoonActief (een beheerder kan zichzelf ook niet op te verwijderen
 * zetten).
 */
export async function rolOntkoppelen(ctx) {
  const { db, persoon: beheerder, request, seizoen } = ctx;
  const body = await leesJson(request);
  const { persoon_id, rol, team_guid } = body ?? {};

  if (!persoon_id || !rol) return fout(400, 'persoon_id en rol zijn verplicht');

  if (rol === 'ADMIN' && persoon_id === beheerder.id) {
    return fout(400, 'je kan je eigen rol als Club Admin niet weghalen');
  }

  const clubbreed = CLUBBREDE_ROLLEN.includes(rol);
  const rij = await db
    .prepare(
      `SELECT bron FROM rollen
        WHERE persoon_id = ? AND rol = ?
          AND ifnull(team_guid, '') = ifnull(?, '')
          AND ifnull(seizoen, '') = ifnull(?, '')`
    )
    .bind(persoon_id, rol, clubbreed ? null : team_guid, clubbreed ? null : seizoen.code)
    .first();

  if (!rij) return fout(404, 'die rol bestaat niet bij deze persoon');
  if (rij.bron !== 'club') {
    return fout(400, 'een rol van de bond ontkoppel je hier niet — dat loopt via de synchronisatie');
  }

  await db
    .prepare(
      `DELETE FROM rollen
        WHERE persoon_id = ? AND rol = ?
          AND ifnull(team_guid, '') = ifnull(?, '')
          AND ifnull(seizoen, '') = ifnull(?, '')`
    )
    .bind(persoon_id, rol, clubbreed ? null : team_guid, clubbreed ? null : seizoen.code)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'handmatige rol verwijderd',
    details: `${persoon_id}: ${rol}${team_guid ? ` (${team_guid})` : ''}`,
  });

  return json({ persoon_id, rol });
}

/** POST /api/admin/persoon/ouder-koppelen  { kind_id, ouder_id } — de regels staan bij koppelOuder. */
export async function ouderKoppelen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const { kind_id, ouder_id } = (await leesJson(request)) ?? {};
  if (!kind_id || !ouder_id) return fout(400, 'kind_id en ouder_id zijn nodig');
  if (kind_id === ouder_id) return fout(400, 'iemand is niet zijn eigen ouder');

  const bestaan = await db
    .prepare(`SELECT count(*) AS n FROM personen WHERE id IN (?, ?)`)
    .bind(kind_id, ouder_id)
    .first('n');
  if (bestaan !== 2) return fout(404, 'die persoon bestaat niet');

  const mis = await koppelOuder(db, ouder_id, kind_id);
  if (mis) return fout(400, mis);
  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'ouder gekoppeld',
    details: `${ouder_id} is ouder van ${kind_id}`,
  });
  return json({ gekoppeld: true });
}

/**
 * POST /api/admin/persoon/ouder-ontkoppelen  { kind_id, ouder_id }
 *
 * Wachtte een vraag om toestemming nog op net die ouder, dan valt zijn stem
 * weg — en hadden alle anderen al ja gezegd, dan is ze daarmee beslist.
 */
export async function ouderOntkoppelen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const { kind_id, ouder_id } = (await leesJson(request)) ?? {};
  if (!kind_id || !ouder_id) return fout(400, 'kind_id en ouder_id zijn nodig');

  const uit = await db
    .prepare(`DELETE FROM ouder_kind WHERE ouder_id = ? AND kind_id = ?`)
    .bind(ouder_id, kind_id)
    .run();
  if (!uit.meta?.changes) return fout(404, 'die koppeling bestaat niet');

  await db.prepare(`DELETE FROM ouder_toestemming WHERE kind_id = ? AND ouder_id = ?`).bind(kind_id, ouder_id).run();
  await rondAfAlsIedereenJa(ctx, kind_id);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'ouder ontkoppeld',
    details: `${ouder_id} niet langer ouder van ${kind_id}`,
  });
  return json({ ontkoppeld: true });
}
