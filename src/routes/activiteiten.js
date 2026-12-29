// Een activiteit maken, wijzigen, afgelasten, en erop antwoorden (S4, 0.88.0).
// Wie erbij hoort: lib/activiteiten.js.

import { json, fout, leesJson } from '../lib/http.js';
import { brusselDatum, brusselMoment, dagTekst, isDatum } from '../lib/klok.js';
import { logSchrijf } from '../lib/logboek.js';
import { totActiviteit } from '../lib/maildienst.js';
import { isHuidigSeizoen } from '../lib/seizoen.js';
import { verwittigBundel } from '../lib/verwittigen.js';
import { DOELGROEPEN, hoortBij, ingeschreven, inschrijvenKan, metInschrijving, verschoven, wieHoortBij } from '../lib/activiteiten.js';

export const RECHT = 'team.activiteit.beheren';
const isUur = (x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x ?? '');
const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();
// Wie ziet wie er komt, ziet ook de activiteiten van zijn ploeg; wijzigen vraagt meer (0.88.1).
const magZien = (ctx, g) => ctx.rechten.mag(RECHT, g) || ctx.rechten.mag('team.aanwezigheid.bekijken', g);
const clubbreed = (ctx) => ctx.rechten.ploegenMet(RECHT) === '*';

const wanneer = (a) => `${dagTekst(a.datum)}${a.tot && a.tot !== a.datum ? ` tot ${dagTekst(a.tot)}` : ''}, ${a.begin}${a.einde ? ` tot ${a.einde}` : ''}`;

export function tekstActiviteit(a, actie) {
  const kop = { nieuw: `Nieuw: ${a.naam}`, gewijzigd: `Gewijzigd: ${a.naam}`, afgelast: `Gaat niet door: ${a.naam}` }[actie];
  const feiten = [`Wanneer: ${wanneer(a)}`, a.plaats && `Waar: ${a.plaats}`, a.plaatsen && `Plaatsen: ${a.plaatsen}`, a.inschrijven_tot && `Inschrijven: tot en met ${dagTekst(a.inschrijven_tot)}`,
    a.prijs && `Prijs: ${a.prijs} (betalen gebeurt niet in de app)`, a.uitleg && `\n${a.uitleg}`].filter(Boolean).join('\n');
  return {
    onderwerp: `${kop}, ${dagTekst(a.datum)}`,
    inhoud: actie === 'afgelast' ? `${a.naam} op ${wanneer(a)} gaat niet door.` : `${a.naam}\n\n${feiten}${!a.antwoord ? '' : metInschrijving(a) ? '\n\nInschrijven doe je in de app, bij Mijn agenda.' : '\n\nZeg in de app, bij Mijn agenda, of je komt.'}`,
    kort: `${kop}, ${dagTekst(a.datum)} om ${a.begin}`,
    geldigTot: totActiviteit(a.datum, a.begin),
    vrij: [a.naam, a.uitleg, a.plaats].filter(Boolean).join('\n'),
  };
}

/** Wat iemand krijgt die van de wachtlijst schuift, of er net op belandt (C44). */
export function tekstPlaats(a, omhoog) {
  return {
    onderwerp: omhoog ? `Je hebt een plaats: ${a.naam}, ${dagTekst(a.datum)}` : `Je staat op de wachtlijst: ${a.naam}, ${dagTekst(a.datum)}`,
    inhoud: omhoog
      ? `Er is een plaats vrijgekomen voor ${a.naam} op ${wanneer(a)}. Je staat niet meer op de wachtlijst.\n\nKan je niet meer? Zeg het dan in de app, bij Mijn agenda. Dan gaat de plaats naar de volgende.`
      : `Voor ${a.naam} op ${wanneer(a)} zijn er minder plaatsen dan eerst. Je staat nu op de wachtlijst. Komt er een plaats vrij, dan krijg je een bericht.`,
    kort: omhoog ? `Je hebt een plaats: ${a.naam}, ${dagTekst(a.datum)} om ${a.begin}` : `Je staat op de wachtlijst: ${a.naam}, ${dagTekst(a.datum)} om ${a.begin}`,
    geldigTot: totActiviteit(a.datum, a.begin),
    vrij: a.naam,
  };
}

/** Wie van plaats veranderde een bericht sturen. Mislukt dat, dan blijft de inschrijving staan. */
async function meldVerschuiving(ctx, a, { omhoog, omlaag }) {
  const voor = (ids, op) => ids.map((persoon_id) => ({ persoon_id, activiteit: `activiteit:${a.id}`, ...tekstPlaats(a, op) }));
  let berichten = [...voor(omhoog, true), ...voor(omlaag, false)];
  if (!berichten.length) return;
  // Schrijft iemand zich telkens uit en weer in, dan schuift de volgende telkens mee. Die krijgt dat
  // hoogstens drie keer per dag te horen (0.96.0); in de app staat altijd hoe het nu is.
  const al = (await ctx.db
    .prepare(`SELECT persoon_id FROM berichten WHERE activiteit = ? AND soort = 'activiteit' AND verzonden > datetime('now', '-1 day')
                AND persoon_id IN (SELECT value FROM json_each(?)) GROUP BY persoon_id HAVING count(*) >= 3`)
    .bind(`activiteit:${a.id}`, JSON.stringify([...omhoog, ...omlaag]))
    .all()).results ?? [];
  berichten = berichten.filter((b) => !al.some((x) => x.persoon_id === b.persoon_id));
  if (!berichten.length) return;
  await verwittigBundel(ctx, berichten, { soort: 'activiteit' }).catch((e) =>
    logSchrijf(ctx.db, { soort: 'fout', wat: 'bericht over de wachtlijst mislukt', details: String(e?.message ?? e).slice(0, 300), afgehandeld: 0 }));
}

async function lees(db, id) {
  const a = await db.prepare(`SELECT * FROM activiteiten WHERE id = ?`).bind(Number(id) || 0).first();
  if (!a) return null;
  a.ploegen = ((await db.prepare(`SELECT team_guid FROM activiteit_ploegen WHERE activiteit_id = ?`).bind(a.id).all()).results ?? []).map((r) => r.team_guid);
  return a;
}

/** Mag deze persoon hieraan werken? Voor een ploeg enkel als elke ploeg van hem is. */
const mag = (ctx, a) => (clubbreed(ctx) ? true : a.seizoen === ctx.seizoen.code && a.doelgroep === 'ploegen' && a.ploegen.length > 0 && a.ploegen.every((g) => ctx.rechten.mag(RECHT, g)));
/** Wijzigen vraagt ook een recht van nu: wie vorig seizoen coach was, mailt de ploeg niet meer. */
const vanNu = async (ctx) => clubbreed(ctx) || (await isHuidigSeizoen(ctx.db, ctx.seizoen));

/** GET /api/admin/activiteiten?team=… — van één ploeg, of zonder ploeg alles (enkel clubbreed). */
export async function activiteitenTonen(ctx) {
  const { db, seizoen, rechten } = ctx;
  const team = new URL(ctx.request.url).searchParams.get('team');
  if (team ? !magZien(ctx, team) : !clubbreed(ctx)) return fout(403, 'geen recht op deze ploeg');
  const rijen = (
    await db
      .prepare(
        `SELECT a.*, (SELECT json_group_array(ap.team_guid) FROM activiteit_ploegen ap WHERE ap.activiteit_id = a.id) AS ploegen,
                (SELECT count(*) FROM activiteit_antwoorden x JOIN personen p ON p.id = x.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE x.activiteit_id = a.id AND x.komt = 1) AS ja,
                (SELECT count(*) FROM activiteit_antwoorden x JOIN personen p ON p.id = x.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE x.activiteit_id = a.id AND x.komt = 0) AS nee
           FROM activiteiten a
          WHERE a.seizoen = ?1 AND coalesce(a.tot, a.datum) >= ?2
            AND (?3 IS NULL OR EXISTS (SELECT 1 FROM activiteit_ploegen ap WHERE ap.activiteit_id = a.id AND ap.team_guid = ?3))
          ORDER BY a.datum, a.begin`
      )
      .bind(seizoen.code, brusselDatum(), team)
      .all()
  ).results ?? [];
  const ploegen = (await db.prepare(`SELECT guid, coalesce(naam_kort, naam) AS naam FROM teams WHERE seizoen = ? AND gevolgd = 1 ORDER BY categorie, naam`).bind(seizoen.code).all()).results ?? [];
  const namen = new Map(ploegen.map((p) => [p.guid, p.naam]));
  return json({
    activiteiten: rijen.map(({ gemaakt_door, ...a }) => {
      const guids = JSON.parse(a.ploegen);
      return { ...a, ploegen: guids, ploegnamen: guids.map((g) => namen.get(g) ?? '?'), wijzigen: a.status === 'gepland' && mag(ctx, { ...a, ploegen: guids }) };
    }),
    clubbreed: clubbreed(ctx),
    maken: team ? rechten.mag(RECHT, team) : true,
    ploegen: clubbreed(ctx) ? ploegen : [],
  });
}

/** GET /api/admin/activiteiten/wie?id=… — wie komt er? */
export async function activiteitWie(ctx) {
  const a = await lees(ctx.db, new URL(ctx.request.url).searchParams.get('id'));
  if (!a) return fout(404, 'die activiteit bestaat niet');
  if (!mag(ctx, a) && !a.ploegen.some((g) => a.seizoen === ctx.seizoen.code && magZien(ctx, g))) return fout(403, 'geen recht op deze activiteit');
  const wie = await wieHoortBij(ctx.db, a.id);
  // Een coach van één van de ploegen ziet enkel wie bij zijn ploegen hoort.
  const eigen = mag(ctx, a) ? null : new Set(((await ctx.db
    .prepare(`SELECT persoon_id FROM team_spelers WHERE seizoen = ?1 AND team_guid IN (SELECT value FROM json_each(?2)) UNION SELECT persoon_id FROM rollen WHERE seizoen = ?1 AND team_guid IN (SELECT value FROM json_each(?2))`)
    .bind(a.seizoen, JSON.stringify(a.ploegen.filter((g) => magZien(ctx, g)))).all()).results ?? []).map((r) => r.persoon_id));
  const van = (lijst) => lijst.filter((p) => !eigen || eigen.has(p.id)).map(naam);
  const komt = wie.filter((p) => p.komt === 1);
  // Bij inschrijven telt de volgorde: na de laatste plaats begint de wachtlijst.
  if (metInschrijving(a)) komt.sort((x, y) => (x.tijdstip < y.tijdstip ? -1 : x.tijdstip > y.tijdstip ? 1 : x.volgorde - y.volgorde));
  const n = a.plaatsen ?? komt.length;
  return json({
    komt: van(komt.slice(0, n)), wacht: van(komt.slice(n)), inschrijven: metInschrijving(a),
    niet: van(wie.filter((p) => p.komt === 0)), open: van(wie.filter((p) => p.komt === null)),
  });
}

/**
 * POST /api/admin/activiteiten { id?, naam, datum, tot?, begin, einde?, plaats?, uitleg?, doelgroep, ploegen, antwoord, bericht?, uitvoeren? }
 * Standaard een droogloop: wie erbij hoort en hoeveel mensen bericht krijgen.
 */
export async function activiteitBewaren(ctx) {
  const { db, persoon, seizoen } = ctx;
  if (!(await vanNu(ctx))) return fout(403, 'dat kan enkel in het huidige seizoen');
  const body = (await leesJson(ctx.request)) ?? {};
  const oud = body.id ? await lees(db, body.id) : null;
  if (body.id && !oud) return fout(404, 'die activiteit bestaat niet meer');
  if (oud && (!mag(ctx, oud) || oud.status !== 'gepland')) return fout(403, 'die activiteit kan je niet wijzigen');
  const tekst = (v, max) => String(v ?? '').trim().slice(0, max) || null;
  const a = {
    seizoen: seizoen.code, naam: tekst(body.naam, 80), datum: body.datum, tot: body.tot || null, begin: body.begin, einde: body.einde || null,
    plaats: tekst(body.plaats, 200), uitleg: tekst(body.uitleg, 1500), doelgroep: body.doelgroep ?? 'ploegen', antwoord: body.antwoord === false ? 0 : 1,
    plaatsen: body.plaatsen ? Number(body.plaatsen) : null, inschrijven_tot: body.inschrijven_tot || null, prijs: tekst(body.prijs, 60),
    ploegen: [...new Set(Array.isArray(body.ploegen) ? body.ploegen.map(String) : [])],
  };
  if (!a.naam) return fout(400, 'geef de activiteit een naam');
  if (!isDatum(a.datum) || (a.tot && !isDatum(a.tot))) return fout(400, 'kies een dag');
  if (a.tot && a.tot < a.datum) return fout(400, 'de laatste dag ligt voor de eerste');
  if (a.tot === a.datum) a.tot = null;
  if (!isUur(a.begin) || (a.einde && !isUur(a.einde))) return fout(400, 'geef een begin op, zoals 19:30');
  if (a.einde && !a.tot && a.einde <= a.begin) return fout(400, 'het einde moet na het begin liggen');
  if (brusselMoment(a.datum, a.begin) <= new Date()) return fout(400, 'dat moment is al voorbij');
  if (a.plaatsen !== null && !(Number.isInteger(a.plaatsen) && a.plaatsen >= 1 && a.plaatsen <= 1000)) return fout(400, 'geef een aantal plaatsen op tussen 1 en 1000');
  if (a.inschrijven_tot) {
    if (!isDatum(a.inschrijven_tot)) return fout(400, 'kies een laatste dag om in te schrijven');
    if (a.inschrijven_tot > a.datum) return fout(400, 'inschrijven kan niet langer dan tot de dag zelf');
    if (a.inschrijven_tot < brusselDatum() && a.inschrijven_tot !== oud?.inschrijven_tot) return fout(400, 'de laatste dag om in te schrijven is al voorbij');
  }
  // Inschrijven is antwoorden: zonder antwoord zijn er geen plaatsen te verdelen.
  if (metInschrijving(a)) a.antwoord = 1;
  if (!DOELGROEPEN.includes(a.doelgroep)) return fout(400, `doelgroep moet een van ${DOELGROEPEN.join(', ')} zijn`);
  if (a.doelgroep !== 'ploegen') a.ploegen = [];
  else if (!a.ploegen.length) return fout(400, 'kies minstens een ploeg');
  if (!mag(ctx, a)) return fout(403, 'dat kan enkel voor je eigen ploeg');
  if (a.ploegen.length) {
    const n = await db.prepare(`SELECT count(*) AS n FROM teams WHERE seizoen = ? AND guid IN (SELECT value FROM json_each(?))`).bind(seizoen.code, JSON.stringify(a.ploegen)).first('n');
    if (n !== a.ploegen.length) return fout(400, 'die ploeg bestaat niet in dit seizoen');
  }

  // Dezelfde voorwaarde als straks in de agenda, maar dan op wat er nog niet staat.
  const wie = (
    await db
      .prepare(
        `WITH activiteit_ploegen AS (SELECT 0 AS activiteit_id, value AS team_guid FROM json_each(?1)), a AS (SELECT 0 AS id, ?2 AS doelgroep, ?3 AS seizoen)
         SELECT p.id FROM personen p, a WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id <> ?4 AND ${hoortBij('p.id', 'a')}`
      )
      .bind(JSON.stringify(a.ploegen), a.doelgroep, seizoen.code, persoon.id)
      .all()
  ).results ?? [];
  const andereDag = Boolean(oud) && (oud.datum !== a.datum || (oud.tot ?? null) !== a.tot);
  const vervallen = andereDag ? await db.prepare(`SELECT count(*) AS n FROM activiteit_antwoorden WHERE activiteit_id = ?`).bind(oud.id).first('n') : 0;
  const bericht = body.bericht === false ? null : tekstActiviteit(a, oud ? 'gewijzigd' : 'nieuw');
  // Meer of minder plaatsen: wie schuift op, en wie verliest zijn plaats?
  const lijst = oud && !andereDag ? await ingeschreven(db, oud.id) : [];
  const schuift = verschoven(lijst, oud?.plaatsen, lijst, a.plaatsen);
  const plan = { mensen: wie.length, bericht, vervallen, krijgenPlaats: schuift.omhoog.length, naarWachtlijst: schuift.omlaag.length };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...plan });

  const velden = [a.seizoen, a.naam, a.datum, a.tot, a.begin, a.einde, a.plaats, a.uitleg, a.doelgroep, a.antwoord, a.plaatsen, a.inschrijven_tot, a.prijs];
  const id = oud
    ? oud.id
    : await db
        .prepare(`INSERT INTO activiteiten (seizoen, naam, datum, tot, begin, einde, plaats, uitleg, doelgroep, antwoord, plaatsen, inschrijven_tot, prijs, gemaakt_door) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`)
        .bind(...velden, persoon.id)
        .first('id');
  await db.batch([
    ...(oud ? [db.prepare(`UPDATE activiteiten SET seizoen = ?, naam = ?, datum = ?, tot = ?, begin = ?, einde = ?, plaats = ?, uitleg = ?, doelgroep = ?, antwoord = ?, plaatsen = ?, inschrijven_tot = ?, prijs = ? WHERE id = ?`).bind(...velden, id)] : []),
    db.prepare(`DELETE FROM activiteit_ploegen WHERE activiteit_id = ?`).bind(id),
    db.prepare(`INSERT INTO activiteit_ploegen (activiteit_id, team_guid) SELECT ?1, value FROM json_each(?2)`).bind(id, JSON.stringify(a.ploegen)),
    // Wie zaterdag kon, zei niets over zondag. Zoals bij een training.
    ...(andereDag ? [db.prepare(`DELETE FROM activiteit_antwoorden WHERE activiteit_id = ?`).bind(id)] : []),
  ]);
  const berichten = bericht && wie.length ? await stuur(ctx, wie, bericht, id) : null;
  // Dit bericht vertrekt altijd: wie een plaats krijgt of verliest, moet dat weten.
  await meldVerschuiving(ctx, { ...a, id }, schuift);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: oud ? 'activiteit gewijzigd' : 'activiteit gemaakt', details: `${a.naam}, ${a.datum} ${a.begin} (${a.doelgroep}${a.ploegen.length ? `, ${a.ploegen.length} ploeg(en)` : ''})` });
  return json({ droogloop: false, id, ...plan, berichten });
}

const stuur = (ctx, wie, bericht, id) =>
  verwittigBundel(ctx, wie.map((p) => ({ persoon_id: p.id, activiteit: `activiteit:${id}`, ...bericht })), { soort: 'activiteit' }).catch((e) => ({ verstuurd: 0, uitgesteld: 0, niet: wie.length, reden: String(e?.message ?? e) }));

/** POST /api/admin/activiteiten/afgelasten { id, uitvoeren? } */
export async function activiteitAfgelasten(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const a = await lees(db, body.id);
  if (!a) return fout(404, 'die activiteit bestaat niet');
  if (!mag(ctx, a) || !(await vanNu(ctx))) return fout(403, 'geen recht op deze activiteit');
  if (a.status === 'afgelast') return fout(409, 'die activiteit is al afgelast');
  // Een scherm dat nog openstond: 'gaat niet door' sturen over iets van gisteren brengt enkel verwarring.
  if ((a.tot ?? a.datum) < brusselDatum()) return fout(409, 'die activiteit is al voorbij');
  const wie = (await wieHoortBij(db, a.id)).filter((p) => p.id !== persoon.id);
  const bericht = tekstActiviteit(a, 'afgelast');
  if (body.uitvoeren !== true) return json({ droogloop: true, mensen: wie.length, bericht });
  await db.prepare(`UPDATE activiteiten SET status = 'afgelast' WHERE id = ?`).bind(a.id).run();
  const berichten = wie.length ? await stuur(ctx, wie, bericht, a.id) : null;
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'activiteit afgelast', details: `${a.naam}, ${a.datum}` });
  return json({ droogloop: false, mensen: wie.length, bericht, berichten });
}

/**
 * Komt deze persoon? Via dezelfde route als een training (aanwezigheid-opgave.js), die
 * al nakeek dat het voor jezelf of je kind is. Geeft { fout, status } of niets.
 * `ookBeantwoord: false` laat een bestaand antwoord staan, zoals bij samen beantwoorden.
 * Bij inschrijven (C44) krijg je `plaats`: 'ja', of je nummer op de wachtlijst.
 */
export async function antwoordOpActiviteit(ctx, { id, voor, door, komt, ookBeantwoord = true }) {
  const { db } = ctx;
  const a = await db
    .prepare(`SELECT a.* FROM activiteiten a WHERE a.id = ?1 AND EXISTS (SELECT 1 FROM personen p WHERE p.id = ?2 AND p.actief = 1 AND ${hoortBij('p.id', 'a')})`)
    .bind(Number(id) || 0, voor)
    .first();
  if (!a) return { status: 404, fout: 'die activiteit bestaat niet' };
  if (!a.antwoord) return { status: 400, fout: 'voor deze activiteit hoef je niet te antwoorden' };
  if (a.status !== 'gepland') return { status: 403, fout: 'dit gaat niet door' };
  if (brusselMoment(a.datum, a.begin) <= new Date()) return { status: 403, fout: 'dit is al begonnen' };
  const inschrijven = metInschrijving(a);
  if (inschrijven && !ookBeantwoord) return { status: 400, fout: 'inschrijven doe je apart' };
  const voordien = inschrijven ? await ingeschreven(db, a.id) : [];
  // Uitschrijven kan altijd nog: anders blijft een plaats leeg terwijl er iemand wacht.
  if (inschrijven && komt && !voordien.includes(voor) && !inschrijvenKan(a, brusselDatum())) return { status: 403, fout: 'inschrijven kan niet meer' };
  const uit = await db
    .prepare(
      `INSERT INTO activiteit_antwoorden (activiteit_id, persoon_id, komt, door, tijdstip) VALUES (?, ?, ?, ?, strftime('%Y-%m-%d %H:%M:%f', 'now'))
       ON CONFLICT (activiteit_id, persoon_id) DO ${ookBeantwoord ? `UPDATE SET komt = excluded.komt, door = excluded.door,
         tijdstip = CASE WHEN komt = excluded.komt THEN tijdstip ELSE excluded.tijdstip END` : 'NOTHING'}`
    )
    .bind(a.id, voor, komt ? 1 : 0, door)
    .run();
  if (!uit.meta?.changes) return { status: 409, fout: 'intussen al beantwoord' };
  if (!inschrijven) return {};
  const nu = await ingeschreven(db, a.id);
  await meldVerschuiving(ctx, a, { omhoog: verschoven(voordien, a.plaatsen, nu, a.plaatsen).omhoog, omlaag: [] });
  if (!komt) return {};
  const nr = nu.indexOf(voor) + 1 - (a.plaatsen ?? nu.length);
  return { plaats: nr > 0 ? nr : 'ja' };
}
