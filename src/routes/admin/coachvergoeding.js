// De vergoeding van de coaches (S34, 0.88.0): instellen, per maand nakijken, afsluiten
// en versturen. Betalen doet de app niet.
//
// Een afgesloten maand ligt vast in coach_vergoeding_regels, met de naam erin. Anders dan
// bij de officials zijn er geen correcties: er is geen wedstrijd om op terug te komen.
// Stond er een fout in, dan heropent men de maand en sluit ze opnieuw af.

import { json, fout, leesJson } from '../../lib/http.js';
import { brusselDatum } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { alsTijd } from '../../lib/maildienst.js';
import { seizoenVanMaand } from '../../lib/seizoensgrens.js';
import { verwittigBundel, verwittigExtern } from '../../lib/verwittigen.js';
import { alsBedrag, maandBereik, magAfsluiten } from '../../officials/vergoeding.js';
import { berekenCoaches, DIPLOMAS, FUNCTIES, regelTekst } from '../../lib/coachvergoeding.js';
import { instellingLezen } from './instellingen.js';

const ONTVANGERS = 'coachvergoeding_ontvangers';
const HOOGSTE_CENT = 1000000;
const isMaand = (m) => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m) && maandBereik(m) !== null;
const isCent = (n) => Number.isInteger(n) && n >= 0 && n <= HOOGSTE_CENT;
const dezeMaand = () => brusselDatum().slice(0, 7);
const alle = async (vraag) => (await vraag.all()).results ?? [];

/** Schuift een maand op: ('2027-01', -1) → '2026-12'. */
export function schuifMaand(maand, n) {
  const [j, m] = maand.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1 + n, 1)).toISOString().slice(0, 7);
}

async function bereken(db, maand, persoonId = null) {
  const seizoen = seizoenVanMaand(maand);
  const [rollen, tarieven, vast] = await Promise.all([
    alle(db.prepare(
      `SELECT r.persoon_id, trim(coalesce(p.voornaam, '') || ' ' || coalesce(p.achternaam, '')) AS naam, p.diploma,
              r.team_guid, r.functie, coalesce(t.naam_kort, t.naam) AS ploeg
         FROM rollen r JOIN personen p ON p.id = r.persoon_id
         JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen
        WHERE r.rol = 'COACH' AND r.seizoen = ?1 AND p.actief = 1 AND p.is_testpersoon = 0 AND (?2 IS NULL OR p.id = ?2)
        ORDER BY ploeg`
    ).bind(seizoen, persoonId)),
    alle(db.prepare(`SELECT functie, diploma, vanaf, bedrag_cent FROM coach_tarieven`)),
    alle(db.prepare(`SELECT persoon_id, vanaf, bedrag_cent FROM coach_vast WHERE ?1 IS NULL OR persoon_id = ?1`).bind(persoonId)),
  ]);
  return { seizoen, tarieven, ...berekenCoaches(maand, { rollen, tarieven, vast }) };
}

const metTekst = (c) => ({ ...c, totaal: alsBedrag(c.totaal_cent), regels: c.regels.map((r) => ({ ...r, tekst: regelTekst(r), bedrag: alsBedrag(r.cent) })) });

/** De bewaarde regels van een afgesloten maand (of van één coach), per persoon. */
async function bewaard(db, { maand = null, persoonId = null }) {
  const rijen = await alle(db.prepare(
    `SELECT maand, persoon_id, naam, soort, ploeg, functie, diploma, bedrag_cent AS cent FROM coach_vergoeding_regels
      WHERE (?1 IS NULL OR maand = ?1) AND (?2 IS NULL OR persoon_id = ?2) ORDER BY maand DESC, naam, id`
  ).bind(maand, persoonId));
  const per = new Map();
  for (const { maand: m, persoon_id, naam, ...r } of rijen) {
    const c = per.get(`${m}|${persoon_id}`) ?? { maand: m, persoon_id, naam, regels: [], totaal_cent: 0 };
    c.regels.push(r);
    c.totaal_cent += r.cent;
    per.set(`${m}|${persoon_id}`, c);
  }
  return [...per.values()].map(metTekst);
}

/** GET /api/admin/coachvergoeding: hoe het nu staat, de tarieven en de maanden. */
export async function coachOverzicht({ db }) {
  const nu = dezeMaand();
  const b = await bereken(db, nu);
  const dicht = await alle(db.prepare(`SELECT maand, afgesloten_op, totaal_cent, verstuurd_naar FROM coach_maanden ORDER BY maand DESC`));
  const klaar = new Set(dicht.map((m) => m.maand));
  // Het hele lopende seizoen, en de twee maanden ervoor: juni sluit men vaak pas in juli af.
  // Maar niet van voor de club ermee begon (S75, 0.97.0): die maanden sluit niemand ooit af.
  const eerste = [
    ...b.tarieven.map((t) => t.vanaf), ...dicht.map((m) => m.maand),
    await db.prepare(`SELECT min(vanaf) AS v FROM coach_vast`).first('v'),
  ].filter(Boolean).sort()[0] ?? nu;
  const seizoensbegin = schuifMaand(`${seizoenVanMaand(nu).slice(0, 4)}-07`, -2);
  const begin = eerste > seizoensbegin ? eerste : seizoensbegin;
  const open = [];
  for (let m = nu; m >= begin; m = schuifMaand(m, -1)) if (!klaar.has(m)) open.push({ maand: m, mag: magAfsluiten(m, brusselDatum()).mag });
  return json({
    maand: nu,
    diplomas: DIPLOMAS, functies: FUNCTIES,
    coaches: b.coaches.map(metTekst), totaal: alsBedrag(b.totaalCent),
    tarieven: b.tarieven.sort((x, y) => x.vanaf.localeCompare(y.vanaf)),
    open, afgesloten: dicht.map((m) => ({ ...m, totaal: alsBedrag(m.totaal_cent) })),
    ontvangers: await instellingLezen(db, ONTVANGERS, ''),
  });
}

/** GET /api/admin/coachvergoeding/maand?maand=: het voorbeeld, of wat er vastligt. */
export async function coachMaand({ db, request }) {
  const maand = new URL(request.url).searchParams.get('maand');
  if (!isMaand(maand)) return fout(400, 'die maand klopt niet');
  const kop = await db.prepare(`SELECT afgesloten_op, totaal_cent, verstuurd_naar FROM coach_maanden WHERE maand = ?`).bind(maand).first();
  if (kop) return json({ maand, afgesloten: true, ...kop, totaal: alsBedrag(kop.totaal_cent), coaches: await bewaard(db, { maand }) });
  const b = await bereken(db, maand);
  return json({
    maand, afgesloten: false, totaal: alsBedrag(b.totaalCent), coaches: b.coaches.map(metTekst), onvolledig: b.onvolledig,
    kan_afsluiten: b.onvolledig === 0 && b.totaalCent > 0 && magAfsluiten(maand, brusselDatum()).mag,
  });
}

/** POST /api/admin/coachvergoeding/afsluiten  { maand } */
export async function coachAfsluiten(ctx) {
  const { db, persoon } = ctx;
  const { maand } = (await leesJson(ctx.request)) ?? {};
  if (!isMaand(maand)) return fout(400, 'die maand klopt niet');
  const mag = magAfsluiten(maand, brusselDatum());
  if (!mag.mag) return fout(409, mag.reden);
  if (await db.prepare(`SELECT 1 FROM coach_maanden WHERE maand = ?`).bind(maand).first()) return fout(409, 'die maand is al afgesloten');
  const b = await bereken(db, maand);
  if (b.onvolledig) return fout(409, `bij ${b.onvolledig} ${b.onvolledig === 1 ? 'coach' : 'coaches'} ontbreekt nog iets`);
  if (!b.totaalCent) return fout(409, 'er valt die maand niets te betalen');

  const betaald = b.coaches.filter((c) => c.regels.length).map(metTekst);
  const naar = String(await instellingLezen(db, ONTVANGERS, '')).split(',').map((s) => s.trim()).filter(Boolean);
  await db.batch([
    db.prepare(`INSERT INTO coach_maanden (maand, seizoen, afgesloten_door, totaal_cent, verstuurd_naar) VALUES (?, ?, ?, ?, ?)`)
      .bind(maand, b.seizoen, persoon.id, b.totaalCent, naar.join(', ') || null),
    ...betaald.flatMap((c) => c.regels.map((r) => db
      .prepare(`INSERT INTO coach_vergoeding_regels (maand, persoon_id, naam, soort, ploeg, functie, diploma, bedrag_cent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(maand, c.persoon_id, c.naam, r.soort, r.ploeg, r.functie, r.diploma, r.cent))),
  ]);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `vergoeding coaches ${maand} afgesloten`, details: `${betaald.length} coaches, ${alsBedrag(b.totaalCent)}` });

  // De maand ligt vast: een storing bij het versturen mag dat niet als een fout tonen.
  await verwittigBundel(ctx, betaald.map((c) => ({
    persoon_id: c.persoon_id,
    geldigTot: alsTijd(new Date(Date.now() + 14 * 86400000)),
    onderwerp: `Je vergoeding als coach voor ${maand}`,
    kort: `${maand}: ${c.totaal}`,
    inhoud: `Hallo ${c.naam.split(' ')[0]},\n\nJe vergoeding als coach voor ${maand}:\n\n${c.regels.map((r) => `  ${r.tekst}: ${r.bedrag}`).join('\n')}\n\n` +
      `Totaal: ${c.totaal}\n\nJe vindt dit ook terug in de app bij Mijn vergoeding.`,
  })), { soort: 'vergoeding', ookVertrokken: true }).catch(() => null);
  if (naar.length) {
    await verwittigExtern(ctx, naar, {
      onderwerp: `Vergoeding coaches ${maand}`,
      inhoud: `Vergoeding van ${betaald.length} coaches voor ${maand}:\n\n${betaald.map((c) => `${c.naam}: ${c.totaal}`).join('\n')}\n\nTotaal: ${alsBedrag(b.totaalCent)}`,
    }).catch(() => null);
  }
  return json({ maand, coaches: betaald.length, totaal: alsBedrag(b.totaalCent), ontvangers: naar.length });
}

/** POST /api/admin/coachvergoeding/heropenen  { maand } */
export async function coachHeropenen({ db, persoon, request }) {
  const { maand } = (await leesJson(request)) ?? {};
  const kop = await db.prepare(`SELECT totaal_cent FROM coach_maanden WHERE maand = ?`).bind(maand ?? '').first();
  if (!kop) return fout(404, 'die maand is niet afgesloten');
  // De regels verdwijnen mee (ON DELETE CASCADE).
  await db.prepare(`DELETE FROM coach_maanden WHERE maand = ?`).bind(maand).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `vergoeding coaches ${maand} heropend`, details: `was ${alsBedrag(kop.totaal_cent)}` });
  return json({ ok: true });
}

/**
 * POST /api/admin/coachvergoeding/coach
 *   { persoon_id, diploma, vast_cent: getal of null, vanaf, functies: [{ team_guid, functie }] }
 */
export async function coachBewaren({ db, persoon, request, seizoen }) {
  const body = (await leesJson(request)) ?? {};
  const { persoon_id, diploma = null, vast_cent = null, vanaf } = body;
  const functies = Array.isArray(body.functies) ? body.functies : [];
  if (diploma !== null && !Object.hasOwn(DIPLOMAS, diploma)) return fout(400, 'dat diploma bestaat niet');
  if (vast_cent !== null && !isCent(vast_cent)) return fout(400, 'dat bedrag klopt niet');
  if (!isMaand(vanaf)) return fout(400, 'kies vanaf welke maand het bedrag geldt');
  if (functies.some((f) => f?.functie !== null && f?.functie !== 'geen' && !Object.hasOwn(FUNCTIES, f?.functie))) return fout(400, 'die functie bestaat niet');
  const ploegen = new Set((await alle(db.prepare(`SELECT team_guid FROM rollen WHERE persoon_id = ? AND rol = 'COACH' AND seizoen = ?`).bind(persoon_id ?? '', seizoen.code))).map((r) => r.team_guid));
  if (!ploegen.size) return fout(404, 'die persoon is dit seizoen geen coach');
  if (functies.some((f) => !ploegen.has(f.team_guid))) return fout(400, 'die persoon is geen coach van die ploeg');

  const vast = await alle(db.prepare(`SELECT vanaf, bedrag_cent FROM coach_vast WHERE persoon_id = ? AND vanaf <= ? ORDER BY vanaf DESC LIMIT 1`).bind(persoon_id, vanaf));
  const opdrachten = [
    db.prepare(`UPDATE personen SET diploma = ? WHERE id = ?`).bind(diploma, persoon_id),
    ...functies.map((f) => db.prepare(`UPDATE rollen SET functie = ? WHERE persoon_id = ? AND rol = 'COACH' AND seizoen = ? AND team_guid = ?`).bind(f.functie, persoon_id, seizoen.code, f.team_guid)),
  ];
  // Enkel een regel als er iets verandert: anders krijgt elke coach een lege geschiedenis.
  if ((vast[0]?.bedrag_cent ?? null) !== vast_cent) {
    opdrachten.push(db.prepare(`INSERT INTO coach_vast (persoon_id, vanaf, bedrag_cent) VALUES (?, ?, ?) ON CONFLICT (persoon_id, vanaf) DO UPDATE SET bedrag_cent = excluded.bedrag_cent`)
      .bind(persoon_id, vanaf, vast_cent));
  }
  await db.batch(opdrachten);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'vergoeding van een coach ingesteld', details: persoon_id });
  return json({ ok: true });
}

/** POST /api/admin/coachvergoeding/tarieven  { vanaf, tarieven: [{ functie, diploma, cent }] }: enkel wat wijzigt. */
export async function coachTarieven({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const rijen = Array.isArray(body.tarieven) ? body.tarieven : [];
  if (!isMaand(body.vanaf)) return fout(400, 'kies vanaf welke maand de tarieven gelden');
  if (!rijen.length) return fout(400, 'er valt niets te wijzigen');
  if (rijen.some((r) => !Object.hasOwn(FUNCTIES, r?.functie) || !Object.hasOwn(DIPLOMAS, r?.diploma) || !isCent(r?.cent))) return fout(400, 'een van de bedragen klopt niet');
  await db.batch(rijen.map((r) => db
    .prepare(`INSERT INTO coach_tarieven (functie, diploma, vanaf, bedrag_cent) VALUES (?, ?, ?, ?) ON CONFLICT (functie, diploma, vanaf) DO UPDATE SET bedrag_cent = excluded.bedrag_cent`)
    .bind(r.functie, r.diploma, body.vanaf, r.cent)));
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: `tarieven van coaches gewijzigd vanaf ${body.vanaf}`,
    details: rijen.map((r) => `${FUNCTIES[r.functie]}, ${DIPLOMAS[r.diploma]}: ${alsBedrag(r.cent)}`).join('; '),
  });
  return json({ ok: true });
}

/** POST /api/admin/coachvergoeding/ontvangers  { ontvangers } */
export async function coachOntvangers({ db, persoon, request }) {
  const adressen = String((await leesJson(request))?.ontvangers ?? '').split(/[,\n;]/).map((s) => s.trim()).filter(Boolean);
  const mis = adressen.filter((a) => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a));
  if (mis.length) return fout(400, `controleer: ${mis.join(', ')}`);
  await db.prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde`).bind(ONTVANGERS, adressen.join(', ')).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'ontvangers vergoeding coaches', details: adressen.join(', ') || '(geen)' });
  return json({ ontvangers: adressen });
}

/** GET /api/coachvergoeding: enkel van jezelf. */
export async function mijnCoachvergoeding({ db, persoon }) {
  const nu = dezeMaand();
  const b = await bereken(db, nu, persoon.id);
  return json({ maand: nu, nu: b.coaches[0] ? metTekst(b.coaches[0]) : null, maanden: await bewaard(db, { persoonId: persoon.id }) });
}
