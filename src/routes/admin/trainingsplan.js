// Trainingen plannen (S96, 0.101.0): welke ploeg traint wanneer op welk zaalblok.
//
// Het ontwerp staat in de databank, zodat verschillende beheerders eraan werken. Elke wijziging
// is één kleine opdracht op het nieuwste ontwerp: twee mensen die tegelijk schuiven, wissen
// elkaars werk dus niet. Toepassen gebeurt in één keer, na een overzicht van wat er verandert.
//
// Er vertrekt geen bericht: dit is de planning, zoals bij reekstoekennen.js.

import { json, fout, leesJson } from '../../lib/http.js';
import { werkAfwezighedenBij } from '../../lib/afwezigheid.js';
import { brusselDatum, dagTekst, isDatum, plusDagen } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { verhuis, watVervalt } from '../../lib/reekswissel.js';
import { volgendSeizoen, startbaarVanaf } from '../../lib/seizoensgrens.js';
import { genereerTrainingen } from '../../lib/trainingsgenerator.js';
import {
  PlanFout, STANDAARD, aantalWijzigingen, beginVolgend, blokkenVan, geplaatst, isAantal, isDuur, leegPlan, naamSleutel, trainingenVan, wijzig,
} from '../../lib/trainingsplan.js';
import { grenzenVanSeizoen } from './trainingsreeksen.js';
import { DAG } from './zalen.js';

const alle = async (db, sql, ...w) => (await db.prepare(sql).bind(...w).all()).results ?? [];
const later = (a, b) => (a > b ? a : b);
/** U8 voor U10. */
const opNaam = (a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true });

/** Het bewaarde ontwerp van een seizoen, of null. */
export async function planVan(db, code) {
  const rij = await db.prepare(`SELECT inhoud, versie, gewijzigd FROM trainingsplannen WHERE seizoen = ?`).bind(code).first();
  return rij ? { plan: JSON.parse(rij.inhoud), versie: rij.versie, gewijzigd: rij.gewijzigd } : null;
}

/**
 * Alles wat de planner nodig heeft. `welk` is 'nu' of 'volgend'. Van volgend seizoen kent de databank
 * enkel de ploegindeling (C45): staat die er, dan zijn dat de ploegen. Anders die van nu.
 */
async function leesToestand(ctx, welk) {
  const { db, seizoen: huidig } = ctx;
  const volgend = welk === 'volgend';
  const seizoen = volgend ? volgendSeizoen(huidig.code) : huidig;
  if (!seizoen) return { fout: fout(409, 'van dit seizoen is het volgende niet af te leiden') };
  if (volgend && (await db.prepare(`SELECT 1 AS ja FROM seizoenen WHERE code = ?`).bind(seizoen.code).first())) {
    return { fout: fout(409, `seizoen ${seizoen.naam} is al gestart. Zet het aan bij Volgend seizoen, en plan daar verder`) };
  }
  const vandaag = brusselDatum();
  const [zalen, blokken, reeksen, teams, indeling, bewaard] = await Promise.all([
    alle(db, `SELECT id, naam, terreinen, open_op_feestdagen FROM zalen WHERE actief = 1 ORDER BY naam`),
    alle(db, `SELECT id, zaal_id, weekdag, begin, einde, terreinen FROM zaal_blokken WHERE seizoen = ? ORDER BY weekdag, begin, id`, huidig.code),
    alle(db, `SELECT id, team_guid, weekdag, begin, einde, zaal_id, van, tot, vakantie_doorlopen FROM trainingsreeksen WHERE seizoen = ?1 AND actief = 1 AND tot >= ?2 ORDER BY id`,
      huidig.code, vandaag > grenzenVanSeizoen(huidig.code).tot ? '' : vandaag),
    alle(db, `SELECT guid, coalesce(naam_kort, naam) AS naam, trainingen_vanaf, trainingen_per_week, training_minuten, onderwijsgroep FROM teams WHERE seizoen = ? AND gevolgd = 1 ORDER BY naam_kort, naam`, huidig.code),
    volgend ? alle(db, `SELECT naam FROM indeling_ploegen WHERE seizoen = ? ORDER BY naam`, seizoen.code) : [],
    planVan(db, seizoen.code),
  ]);
  const inGebruik = new Set(zalen.map((z) => z.id));
  const plan = bewaard?.plan ?? (volgend ? beginVolgend({ blokken: blokken.filter((b) => inGebruik.has(b.zaal_id)), reeksen }) : leegPlan());

  let ploegen = teams.map((t) => ({ sleutel: t.guid, naam: t.naam, aantal: t.trainingen_per_week, minuten: t.training_minuten, vanaf: t.trainingen_vanaf, onderwijsgroep: t.onderwijsgroep }));
  if (volgend) {
    const nu = new Map(ploegen.map((p) => [naamSleutel(p.naam), p]));
    if (indeling.length) ploegen = indeling.map(({ naam }) => nu.get(naamSleutel(naam)) ?? { sleutel: naamSleutel(naam), naam, ...STANDAARD });
    ploegen = ploegen.map((p) => ({ ...p, vanaf: null, ...plan.ploegen[p.sleutel] }));
  }
  return {
    seizoen, volgend, zalen, vandaag, reeksen, ploegen, plan,
    // Een ploeg die er niet bij staat, heeft in een ontwerp nog altijd een naam.
    namen: new Map([...teams.map((t) => [t.guid, t.naam])]),
    blokken: (volgend ? plan.blokken : blokken).filter((b) => inGebruik.has(b.zaal_id)).map((b) => ({ ...b, zaal_terreinen: zalen.find((z) => z.id === b.zaal_id).terreinen })),
    grenzen: grenzenVanSeizoen(seizoen.code),
    versie: bewaard?.versie ?? 0,
    gewijzigd: bewaard?.gewijzigd ?? null,
  };
}

const opties = (t) => ({ ...t, grenzen: t.volgend ? null : t.grenzen });

/** Wat het scherm toont. */
function beeld(t, huidig) {
  const trainingen = trainingenVan(t.plan, opties(t));
  const elders = t.volgend ? [] : t.reeksen.filter((r) => !r.zaal_id);
  const zaal = new Set(t.zalen.map((z) => z.id));
  const bekend = new Map(t.ploegen.map((p) => [p.sleutel, p.naam]));
  const volgend = volgendSeizoen(huidig.code);
  const { blokken, buiten } = blokkenVan(t.blokken, trainingen);
  return {
    seizoen: { code: t.seizoen.code, naam: t.seizoen.naam }, welk: t.volgend ? 'volgend' : 'nu',
    seizoenen: [{ welk: 'nu', naam: huidig.naam }, ...(volgend ? [{ welk: 'volgend', naam: volgend.naam }] : [])],
    startbaar_vanaf: startbaarVanaf(huidig.code), grenzen: t.grenzen, vandaag: t.vandaag,
    versie: t.versie, wijzigingen: t.volgend ? 0 : aantalWijzigingen(t.plan), bewaard: t.versie > 0,
    zalen: t.zalen.map(({ id, naam, terreinen }) => ({ id, naam, terreinen })),
    blokken, buiten: buiten.filter((id) => zaal.has(trainingen.find((x) => x.id === id).zaal_id)),
    trainingen: trainingen.map((x) => ({
      id: x.id, soort: x.soort, ploeg: x.ploeg, naam: bekend.get(x.ploeg) ?? t.namen.get(x.ploeg) ?? x.ploeg.replace(/^naam:/, ''), onbekend: !bekend.has(x.ploeg) || !zaal.has(x.zaal_id),
      zaal_id: x.zaal_id, weekdag: x.weekdag, begin: x.begin, einde: x.einde, was: x.was ?? null,
      van: x.soort === 'vast' && x.van > t.vandaag && x.van > t.grenzen.van ? x.van : null, tot: x.soort !== 'nieuw' && x.tot && x.tot < t.grenzen.tot ? x.tot : null,
    })),
    ploegen: [...t.ploegen].sort(opNaam).map((p) => ({
      sleutel: p.sleutel, naam: p.naam, aantal: p.aantal, minuten: p.minuten,
      geplaatst: geplaatst(p.sleutel, trainingen, elders), elders: elders.filter((r) => r.team_guid === p.sleutel).length,
    })),
  };
}

const welkSeizoen = (waarde) => (waarde === 'volgend' ? 'volgend' : 'nu');

/** GET /api/admin/trainingsplan?welk=nu|volgend. Niet `seizoen`: dat leest src/index.js overal als een seizoenscode (0.101.1). */
export async function planTonen(ctx) {
  const t = await leesToestand(ctx, welkSeizoen(new URL(ctx.request.url).searchParams.get('welk')));
  return t.fout ?? json(beeld(t, ctx.seizoen));
}

/** Bewaart enkel als niemand intussen iets wijzigde. */
async function bewaar(db, code, plan, versie) {
  const inhoud = JSON.stringify(plan);
  const uit = versie
    ? await db.prepare(`UPDATE trainingsplannen SET inhoud = ?, versie = versie + 1, gewijzigd = datetime('now') WHERE seizoen = ? AND versie = ?`).bind(inhoud, code, versie).run()
    : await db.prepare(`INSERT INTO trainingsplannen (seizoen, inhoud) VALUES (?, ?) ON CONFLICT DO NOTHING`).bind(code, inhoud).run();
  return uit.meta.changes > 0;
}

/** Hoeveel keer en hoelang: van dit seizoen bij de ploeg zelf, van volgend seizoen in het ontwerp. */
async function zetNodig(db, t, body) {
  const nodig = {};
  if (body.aantal !== undefined) nodig.aantal = body.aantal;
  if (body.minuten !== undefined) nodig.minuten = body.minuten;
  if (!Object.keys(nodig).length || (nodig.aantal !== undefined && !isAantal(nodig.aantal))) return fout(400, 'het aantal trainingen moet 0 tot 7 zijn');
  if (nodig.minuten !== undefined && !isDuur(nodig.minuten)) return fout(400, 'een training duurt 30 tot 240 minuten');
  const wie = body.ploeg === '*' ? t.ploegen : t.ploegen.filter((p) => p.sleutel === body.ploeg);
  if (!wie.length) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  if (t.volgend) return { ...t.plan, ploegen: { ...t.plan.ploegen, ...Object.fromEntries(wie.map((p) => [p.sleutel, { ...t.plan.ploegen[p.sleutel], ...nodig }])) } };
  await db
    .prepare(`UPDATE teams SET trainingen_per_week = coalesce(?1, trainingen_per_week), training_minuten = coalesce(?2, training_minuten) WHERE seizoen = ?3 AND guid IN (SELECT value FROM json_each(?4))`)
    .bind(nodig.aantal ?? null, nodig.minuten ?? null, t.seizoen.code, JSON.stringify(wie.map((p) => p.sleutel)))
    .run();
  return null;
}

/**
 * POST /api/admin/trainingsplan { seizoen, doe, ... }
 *   zet { training | ploeg, blok_id, begin?, einde? } · weg { training } · leeg · herbegin
 *   nodig { ploeg | '*', aantal?, minuten? } · blok { blok: { id?, zaal_id, weekdag, begin, einde, terreinen?, weg? } }
 */
export async function planWijzigen(ctx) {
  const { db } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const welk = welkSeizoen(body.seizoen);
  // Schuift iemand anders op hetzelfde moment, dan opnieuw op het nieuwste ontwerp.
  for (let poging = 0; poging < 4; poging += 1) {
    const t = await leesToestand(ctx, welk);
    if (t.fout) return t.fout;
    let nieuw;
    if (body.doe === 'herbegin') {
      await db.prepare(`DELETE FROM trainingsplannen WHERE seizoen = ?`).bind(t.seizoen.code).run();
    } else if (body.doe === 'nodig') {
      nieuw = await zetNodig(db, t, body);
      if (nieuw instanceof Response) return nieuw;
    } else {
      try {
        nieuw = wijzig(t.plan, opties(t), body);
      } catch (e) {
        if (e instanceof PlanFout) return fout(e.status, e.message);
        throw e;
      }
    }
    if (nieuw && JSON.stringify(nieuw) !== JSON.stringify(t.plan) && !(await bewaar(db, t.seizoen.code, nieuw, t.versie))) continue;
    return json(beeld(await leesToestand(ctx, welk), ctx.seizoen));
  }
  return fout(409, 'iemand anders wijzigt de planning op dit moment; probeer opnieuw');
}

/** Wat er bij het toepassen gebeurt, per ploeg. */
async function berekenWissel(db, t, van) {
  const trainingen = trainingenVan(t.plan, opties(t));
  const wie = new Map(t.ploegen.map((p) => [p.sleutel, p]));
  const zalen = new Map(t.zalen.map((z) => [z.id, z]));
  const kan = (x) => wie.has(x.ploeg) && zalen.has(x.zaal_id);
  const anders = trainingen.filter((x) => x.soort !== 'vast');
  const oudeReeksen = new Map(t.reeksen.map((r) => [r.id, r]));
  const stoppen = t.plan.weg.map((id) => oudeReeksen.get(id)).filter(Boolean);
  const geraakt = JSON.stringify([...anders.filter(kan).map((x) => x.reeks_id).filter(Boolean), ...stoppen.map((r) => r.id)]);
  const code = t.seizoen.code;
  const [periodes, sluitingen, bestaand] = await Promise.all([
    alle(db, `SELECT * FROM periodes WHERE seizoen = ?`, code),
    alle(db, `SELECT * FROM zaal_sluitingen WHERE tot >= ?`, van),
    alle(db,
      `SELECT tr.id, tr.reeks_id, tr.datum, tr.status, tr.handmatig_gewijzigd,
              (SELECT count(*) FROM aanwezigheden a WHERE a.soort = 'training' AND a.activiteit_id = tr.id AND a.persoon_id IS NOT NULL
                  AND ((a.opgave_status IS NOT NULL AND a.afwezigheid_id IS NULL) OR a.uitgesloten = 1)) AS antwoorden
         FROM trainingen tr WHERE tr.reeks_id IN (SELECT value FROM json_each(?)) AND tr.datum >= ? ORDER BY tr.datum`, geraakt, van),
  ]);
  const eersteDag = (p) => [van, p.vanaf ?? '', t.grenzen.van].sort().pop();
  const uit = { nieuw: [], stopt: [], over: anders.filter((x) => !kan(x)) };
  for (const x of anders.filter(kan)) {
    const p = wie.get(x.ploeg);
    const oud = oudeReeksen.get(x.reeks_id);
    const reeks = { team_guid: x.ploeg, seizoen: code, weekdag: x.weekdag, begin: x.begin, einde: x.einde, zaal_id: x.zaal_id, van: later(eersteDag(p), oud?.van ?? ''), tot: oud?.tot ?? t.grenzen.tot, vakantie_doorlopen: oud?.vakantie_doorlopen ?? 0 };
    if (reeks.tot < reeks.van) { uit.over.push(x); continue; }
    const plan = genereerTrainingen({
      reeks, onderwijsgroep: p.onderwijsgroep ?? 'geen', periodes, sluitingen: sluitingen.filter((s) => s.zaal_id === x.zaal_id), zaalOpenOpFeestdagen: Boolean(zalen.get(x.zaal_id).open_op_feestdagen),
    });
    const wissel = verhuis(plan.nieuw, oud ? bestaand.filter((b) => b.reeks_id === oud.id && b.datum >= reeks.van) : []);
    uit.nieuw.push({ x, p, reeks, ...wissel, trainingen: plan.nieuw.filter((d) => d.status === 'gepland').length - wissel.verzet.length, gesloten: plan.overgeslagen_sluiting.length });
    if (oud) uit.stopt.push({ reeks: oud, p, vanaf: reeks.van, ...watVervalt(wissel.over), verhuist: true });
  }
  for (const r of stoppen) uit.stopt.push({ reeks: r, p: wie.get(r.team_guid) ?? { naam: t.namen.get(r.team_guid) ?? r.team_guid }, vanaf: van, ...watVervalt(bestaand.filter((b) => b.reeks_id === r.id)), verhuist: false });
  return uit;
}

/**
 * POST /api/admin/trainingsplan/toepassen { van?, versie, uitvoeren? } — enkel voor het seizoen van nu.
 * `versie` is het ontwerp dat iemand op zijn scherm heeft: wijzigde een ander het intussen, dan eerst opnieuw kijken.
 */
export async function planToepassen(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const t = await leesToestand(ctx, 'nu');
  if (t.fout) return t.fout;
  if (body.versie !== t.versie) return fout(409, 'iemand anders wijzigde de planning; kijk ze eerst opnieuw na');
  if (!aantalWijzigingen(t.plan)) return fout(400, 'er is niets gewijzigd');
  const vroegst = later(t.grenzen.van, t.vandaag);
  const van = body.van || vroegst;
  if (!isDatum(van) || van < vroegst || van > t.grenzen.tot) return fout(400, `kies een dag tussen ${dagTekst(vroegst)} en ${dagTekst(t.grenzen.tot)}`);

  const w = await berekenWissel(db, t, van);
  const zaalnaam = (id) => t.zalen.find((z) => z.id === id)?.naam ?? '?';
  const plaats = (r) => `${DAG[r.weekdag]} ${r.begin}-${r.einde}, ${zaalnaam(r.zaal_id)}`;
  const som = (lijst, f) => lijst.reduce((n, x) => n + f(x), 0);
  const { blokken } = blokkenVan(t.blokken, trainingenVan(t.plan, opties(t)));
  const antwoord = {
    seizoen: t.seizoen.naam, van,
    regels: [
      ...w.nieuw.map((n) => ({ ploeg: n.p.naam, wat: n.x.reeks_id ? 'verplaatst' : 'nieuw', naar: plaats(n.reeks), was: n.x.was ? plaats(n.x.was) : null, van: n.reeks.van, trainingen: n.trainingen })),
      ...w.stopt.filter((s) => !s.verhuist).map((s) => ({ ploeg: s.p.naam, wat: 'stopt', naar: null, was: plaats(s.reeks), van, trainingen: 0 })),
    ].sort((a, b) => a.ploeg.localeCompare(b.ploeg, 'nl', { numeric: true })),
    trainingen: som(w.nieuw, (n) => n.trainingen), gesloten: som(w.nieuw, (n) => n.gesloten),
    vervallen: som(w.stopt, (s) => s.wissen.length), afgelast: som(w.stopt, (s) => s.afgelasten.length), behouden: som(w.stopt, (s) => s.behouden),
    te_vol: blokken.filter((b) => b.te_vol).map(plaats),
    over: w.over.map((x) => ({ ploeg: x.ploeg.replace(/^naam:/, ''), naar: plaats(x) })),
    te_weinig: beeld(t, ctx.seizoen).ploegen.filter((p) => p.geplaatst < p.aantal).map((p) => ({ ploeg: p.naam, nog: p.aantal - p.geplaatst })),
  };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...antwoord });
  if (!antwoord.regels.length) return fout(400, 'er is niets om toe te passen');

  // Twee beheerders die tegelijk toepassen, of iemand die net nog sleepte: enkel wie eerst is.
  const eerst = await db.prepare(`UPDATE trainingsplannen SET versie = versie + 1 WHERE seizoen = ? AND versie = ?`).bind(t.seizoen.code, t.versie).run();
  if (!eerst.meta.changes) return fout(409, 'iemand anders wijzigde de planning; kijk ze eerst opnieuw na');
  await db.batch(opdrachten(db, t, w));
  await werkAfwezighedenBij(db);
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: `planning van de trainingen toegepast (${t.seizoen.naam})`,
    details: antwoord.regels.map((r) => `${r.ploeg}: ${r.was ? `${r.was} → ` : ''}${r.naar ?? 'stopt'}`).join(' | ').slice(0, 1500),
  });
  return json({ droogloop: false, ...antwoord });
}

/** Alles in één bundel, samen of niets. Lange lijsten gaan als één tekst mee, want een club heeft er snel duizenden. */
function opdrachten(db, t, w) {
  const code = t.seizoen.code;
  const uit = [];
  const doe = (sql, ...waarden) => uit.push(db.prepare(sql).bind(...waarden));
  const V = (veld) => `json_extract(value, '$.${veld}')`;
  // De nieuwe reeksen eerst. Hun nummer is pas daarna gekend: de laatste van die ploeg op die plaats.
  const REEKS = (bron) => `(SELECT max(r.id) FROM trainingsreeksen r WHERE r.team_guid = json_extract(${bron}, '$.team_guid') AND r.seizoen = ?1 AND r.weekdag = json_extract(${bron}, '$.weekdag')
      AND r.begin = json_extract(${bron}, '$.begin') AND r.zaal_id = json_extract(${bron}, '$.zaal_id'))`;
  if (w.nieuw.length) {
    doe(
      `INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot, vakantie_doorlopen)
       SELECT ${V('team_guid')}, ?1, ${V('weekdag')}, ${V('begin')}, ${V('einde')}, ${V('zaal_id')}, ${V('van')}, ${V('tot')}, ${V('vakantie_doorlopen')} FROM json_each(?2)`,
      code, JSON.stringify(w.nieuw.map((n) => n.reeks))
    );
    const perReeks = (soort) => JSON.stringify(w.nieuw.filter((n) => n[soort].length).map((n) => ({ ...n.reeks, dagen: n[soort].map((d) => ({ id: d.id, datum: d.datum, status: d.status })) })));
    doe(
      `INSERT INTO trainingen (team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id, status, bron)
       SELECT json_extract(x.reeks, '$.team_guid'), ?1, x.id, json_extract(d.value, '$.datum'), json_extract(x.reeks, '$.begin'), json_extract(x.reeks, '$.einde'), json_extract(x.reeks, '$.zaal_id'), json_extract(d.value, '$.status'), 'reeks'
         FROM (SELECT j.value AS reeks, ${REEKS('j.value')} AS id FROM json_each(?2) j) x, json_each(x.reeks, '$.dagen') d`,
      code, perReeks('erbij')
    );
    if (w.nieuw.some((n) => n.verhuist.length)) {
      doe(
        `UPDATE trainingen SET reeks_id = n.reeks_id, begin = n.begin, einde = n.einde, zaal_id = n.zaal_id, status = n.status, locatie_tekst = NULL, opmerking = NULL
           FROM (SELECT x.id AS reeks_id, json_extract(x.reeks, '$.begin') AS begin, json_extract(x.reeks, '$.einde') AS einde, json_extract(x.reeks, '$.zaal_id') AS zaal_id, json_extract(d.value, '$.id') AS id, json_extract(d.value, '$.status') AS status
                   FROM (SELECT j.value AS reeks, ${REEKS('j.value')} AS id FROM json_each(?2) j) x, json_each(x.reeks, '$.dagen') d) n
          WHERE trainingen.id = n.id`,
        code, perReeks('verhuist')
      );
    }
  }
  const ids = (lijst) => JSON.stringify(lijst);
  if (w.stopt.length) {
    // De oude reeks stopt de dag voor de nieuwe begint; begon ze nog niet, dan is ze er gewoon niet meer.
    doe(
      `UPDATE trainingsreeksen SET actief = CASE WHEN n.vanaf <= van THEN 0 ELSE actief END, tot = CASE WHEN n.vanaf <= van THEN tot ELSE min(tot, n.dag_ervoor) END
         FROM (SELECT ${V('id')} AS id, ${V('vanaf')} AS vanaf, ${V('dag_ervoor')} AS dag_ervoor FROM json_each(?)) n WHERE trainingsreeksen.id = n.id`,
      ids(w.stopt.map((s) => ({ id: s.reeks.id, vanaf: s.vanaf, dag_ervoor: plusDagen(s.vanaf, -1) })))
    );
  }
  const wissen = w.stopt.flatMap((s) => s.wissen.map((x) => x.id));
  if (wissen.length) {
    doe(`DELETE FROM aanwezigheden WHERE soort = 'training' AND activiteit_id IN (SELECT value FROM json_each(?))`, ids(wissen));
    doe(`DELETE FROM activiteit_notas WHERE soort = 'training' AND activiteit_id IN (SELECT value FROM json_each(?))`, ids(wissen));
    doe(`DELETE FROM trainingen WHERE id IN (SELECT value FROM json_each(?))`, ids(wissen));
  }
  const afgelast = w.stopt.flatMap((s) => s.afgelasten.map((x) => ({ id: x.id, reden: s.verhuist ? `${s.p.naam} traint vanaf ${dagTekst(s.vanaf)} op een ander uur.` : `${s.p.naam} traint niet meer op ${DAG[s.reeks.weekdag]} in deze zaal.` })));
  if (afgelast.length) {
    doe(`UPDATE trainingen SET status = 'afgelast', opmerking = n.reden FROM (SELECT ${V('id')} AS id, ${V('reden')} AS reden FROM json_each(?)) n WHERE trainingen.id = n.id`, ids(afgelast));
  }
  // Wat niet kon (een ploeg die nog niet bestaat), blijft in het ontwerp.
  if (w.over.length) doe(`UPDATE trainingsplannen SET inhoud = ?, versie = versie + 1, gewijzigd = datetime('now') WHERE seizoen = ?`, JSON.stringify({ ...t.plan, weg: [], trainingen: t.plan.trainingen.filter((x) => w.over.some((o) => o.id === x.id)) }), code);
  else doe(`DELETE FROM trainingsplannen WHERE seizoen = ?`, code);
  return uit;
}
