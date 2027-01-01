// Wie zit er wanneer in welke zaal? (0.88.0)
//
// Eén bron voor zes dingen: hoeveel terreinen er nog vrij zijn (S38), welke uren een coach
// nog kan kiezen (C60), wat er per maand gehuurd en gebruikt werd (C59), het
// weekoverzicht van alle zalen (S9), de waarschuwing bij een thuiswedstrijd die botst met een training (S10), en het bericht bij een
// zaalsluiting (S27).

import { FORFAIT } from './aanwezigheidregels.js';
import { brusselDatum, brusselMoment, dagTekst, plusDagen } from './klok.js';
import { isoWeekdag } from './trainingsgenerator.js';
import { verwittigBundel } from './verwittigen.js';
import { meldZaalbeheer, zaalbeheerders } from './zaalbeheer.js';
import { ploegOntvangers } from './ploegontvangers.js';
import { totActiviteit } from './maildienst.js';

/** Van een wedstrijd kennen we enkel het beginuur. Twee uur, zoals overal. */
export const WEDSTRIJD_DUUR = 120;
/** Zo ver vooruit wordt een botsing gemeld: ver genoeg om te verplaatsen, en niet het hele seizoen ineens. */
export const BOTSING_DAGEN = 21;

const UREN = ['zaaluren', 'gehuurd', 'gebruikt', 'leeg', 'buiten'];
export const minuten = (uur) => Number(uur.slice(0, 2)) * 60 + Number(uur.slice(3, 5));
export const alsUur = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const eindeWedstrijd = (begin) => alsUur(Math.min(minuten(begin) + WEDSTRIJD_DUUR, 23 * 60 + 59));

/** Hoeveel van deze reeksen samen lopen: een van september en een van januari delen een terrein. */
export function samen(lijst) {
  if (!lijst.some((x) => x.van && x.tot)) return lijst.length;
  return Math.max(0, ...lijst.map((i) => lijst.filter((j) => j.van <= i.van && j.tot >= i.van).length));
}

/** Bij elk blok het aantal van zijn zaal, voor stukken(). */
export const ZAAL_TERREINEN = `(SELECT z.terreinen FROM zalen z WHERE z.id = zaal_blokken.zaal_id) AS zaal_terreinen`;

/** Van begin tot einde in stukken waarin niets verandert, met het aantal terreinen en hoeveel er in gebruik zijn. */
function stukken(begin, einde, blokken, bezet) {
  const van = minuten(begin);
  const tot = minuten(einde);
  const knippen = [...new Set([van, ...[...blokken, ...bezet].flatMap((x) => [minuten(x.begin), minuten(x.einde)]), tot])]
    .filter((m) => m >= van && m <= tot).sort((x, y) => x - y);
  return knippen.slice(0, -1).map((m, i) => {
    const opDit = (x) => minuten(x.begin) <= m && minuten(x.einde) > m;
    // Twee blokken op hetzelfde uur zijn twee terreinen: zo gaf een club het in voor 0.89.0.
    // Maar nooit meer dan de zaal er heeft (S89): blokken die elkaar deels overlappen, zijn dezelfde terreinen.
    const nu = blokken.filter(opDit);
    const som = nu.reduce((n, b) => n + (b.terreinen ?? 1), 0);
    const grens = nu[0]?.zaal_terreinen;
    const terreinen = grens ? Math.min(som, Math.max(grens, ...nu.map((b) => b.terreinen ?? 1))) : som;
    const erop = bezet.filter(opDit);
    // Een wedstrijd neemt de hele zaal in (S38).
    const gebruikt = erop.some((x) => x.soort === 'wedstrijd') ? Math.max(terreinen, samen(erop)) : samen(erop);
    return { van: m, tot: knippen[i + 1], terreinen, gebruikt };
  });
}

/** Hoeveel terreinen er in dat uur zijn, hoeveel ploegen er hoogstens samen staan, en hoeveel er het hele uur vrij blijven. */
export function terreinstand({ begin, einde }, blokken, bezet) {
  const delen = stukken(begin, einde, blokken, bezet);
  return {
    terreinen: Math.min(...delen.map((d) => d.terreinen)),
    piek: Math.max(...delen.map((d) => d.gebruikt)),
    vrij: Math.max(0, Math.min(...delen.map((d) => d.terreinen - d.gebruikt))),
  };
}

/**
 * Wat er van de zaaluren overblijft. Een gaatje van minder dan een halfuur is niets
 * waard. Zijn er meer terreinen, dan staat erbij hoeveel er nog vrij zijn.
 */
export function vrijeUren(blokken, bezet, minstens = 30) {
  if (!blokken.length) return [];
  const grens = new Set(blokken.flatMap((b) => [b.begin, b.einde]));
  const uit = [];
  for (const d of stukken(blokken.map((b) => b.begin).sort()[0], blokken.map((b) => b.einde).sort().pop(), blokken, bezet)) {
    const vrij = d.terreinen - d.gebruikt;
    if (vrij <= 0) continue;
    const vorig = uit.at(-1);
    // Een nieuw blok blijft een apart stuk, ook als het aansluit.
    if (vorig && vorig.tot === d.van && vorig.vrij === vrij && vorig.terreinen === d.terreinen && !grens.has(alsUur(d.van))) vorig.tot = d.tot;
    else uit.push({ van: d.van, tot: d.tot, vrij, terreinen: d.terreinen });
  }
  return uit.filter((d) => d.tot - d.van >= minstens)
    .map((d) => ({ begin: alsUur(d.van), einde: alsUur(d.tot), ...(d.terreinen > 1 ? { vrij: d.vrij, terreinen: d.terreinen } : {}) }));
}

const PLOEG = `coalesce(t.naam_kort, t.naam, '?')`;
// Een wedstrijd die niet doorgaat, neemt geen zaal in.
const GAAT_DOOR = `w.bij_bond = 1 AND w.status <> 'afgelast' AND ${FORFAIT} IS NULL`;

/** De thuiswedstrijden van een periode, elke wedstrijd één keer (twee eigen ploegen: twee rijen). */
async function thuiswedstrijden(db, van, tot) {
  return (
    await db
      .prepare(
        `SELECT w.wedstrijd_guid AS guid, w.datum, w.begin, w.vbl_acc_guid, w.locatie_tekst, w.tegenstander, ${PLOEG} AS ploeg, min(w.id) AS id
           FROM wedstrijden w
           LEFT JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
          WHERE w.thuis = 1 AND w.datum BETWEEN ? AND ? AND ${GAAT_DOOR}
          GROUP BY w.wedstrijd_guid ORDER BY w.datum, w.begin`
      )
      .bind(van, tot)
      .all()
  ).results ?? [];
}

/**
 * Wat er in alle zalen staat, dag per dag vanaf `van`: { zalen, dagen, wedstrijden }. Per zaal en dag
 * de blokken, wat erop staat, en waarom ze dicht is. `behalve`: een training die niet meetelt.
 */
async function dagenVan(db, van, aantal, seizoen, { behalve = 0 } = {}) {
  const tot = plusDagen(van, aantal - 1);
  const vraag = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results ?? [];
  const [zalen, blokken, sluitingen, trainingen, wedstrijden, feestdagen] = await Promise.all([
    vraag(`SELECT id, naam, vbl_acc_guid, open_op_feestdagen FROM zalen WHERE actief = ? ORDER BY naam`, 1),
    vraag(`SELECT zaal_id, weekdag, begin, einde, terreinen, ${ZAAL_TERREINEN} FROM zaal_blokken WHERE seizoen = ?`, seizoen),
    vraag(`SELECT zaal_id, van, tot, reden FROM zaal_sluitingen WHERE van <= ? AND tot >= ?`, tot, van),
    vraag(
      `SELECT tr.zaal_id, tr.datum, tr.begin, tr.einde, tr.status, ${PLOEG} AS ploeg FROM trainingen tr
         LEFT JOIN teams t ON t.guid = tr.team_guid AND t.seizoen = tr.seizoen
        WHERE tr.zaal_id IS NOT NULL AND tr.datum BETWEEN ? AND ? AND tr.status IN ('gepland', 'verplaatst') AND tr.id <> ? ORDER BY tr.begin`, van, tot, behalve),
    thuiswedstrijden(db, van, tot),
    vraag(`SELECT naam, van, tot FROM periodes WHERE soort = 'feestdag' AND doelgroep = 'iedereen' AND van <= ? AND tot >= ?`, tot, van),
  ]);
  const inPeriode = (dag, p) => p.van <= dag && p.tot >= dag;
  const dagen = [...Array(aantal)].map((_, i) => {
    const datum = plusDagen(van, i);
    const feest = feestdagen.find((f) => inPeriode(datum, f));
    return {
      datum,
      feestdag: feest?.naam ?? null,
      zalen: zalen.map((z) => {
        const bezet = [
          ...trainingen.filter((t) => t.zaal_id === z.id && t.datum === datum).map((t) => ({ soort: 'training', begin: t.begin, einde: t.einde, wie: t.ploeg })),
          ...wedstrijden.filter((w) => z.vbl_acc_guid && w.vbl_acc_guid === z.vbl_acc_guid && w.datum === datum)
            .map((w) => ({ soort: 'wedstrijd', begin: w.begin, einde: eindeWedstrijd(w.begin), wie: `${w.ploeg} – ${w.tegenstander ?? '?'}` })),
        ];
        const dicht = sluitingen.find((s) => s.zaal_id === z.id && inPeriode(datum, s));
        const gesloten = dicht ? dicht.reden || 'gesloten' : feest && !z.open_op_feestdagen ? feest.naam : null;
        return { zaal: z, gesloten, bezet, blokken: blokken.filter((b) => b.zaal_id === z.id && b.weekdag === isoWeekdag(datum)) };
      }),
    };
  });
  return { tot, zalen, dagen, wedstrijden, ingevuld: blokken.length > 0 };
}

const vrijIn = (z) => (z.gesloten ? [] : vrijeUren(z.blokken, z.bezet));

/** Zeven dagen, alle zalen: trainingen, thuiswedstrijden, vrije uren en sluitingen. */
export async function weekVan(db, van, seizoen) {
  const { tot, zalen, dagen, wedstrijden } = await dagenVan(db, van, 7, seizoen);
  const bekend = new Set(zalen.map((z) => z.vbl_acc_guid).filter(Boolean));
  return {
    van, tot,
    dagen: dagen.map((d) => ({
      datum: d.datum,
      feestdag: d.feestdag,
      zalen: d.zalen.map((z) => {
        const items = [...z.bezet, ...vrijIn(z).map((v) => ({ soort: 'vrij', ...v }))].sort((a, b) => (a.begin < b.begin ? -1 : a.begin > b.begin ? 1 : 0));
        for (const w of items) if (w.soort === 'wedstrijd') w.botst = items.some((t) => t.soort === 'training' && t.begin < w.einde && t.einde > w.begin);
        return { id: z.zaal.id, gesloten: z.gesloten, items };
      }),
    })),
    zalen: zalen.map((z) => ({ id: z.id, naam: z.naam })),
    // Anders denkt wie kijkt dat de zaal vrij is, terwijl er gespeeld wordt.
    elders: wedstrijden.filter((w) => !bekend.has(w.vbl_acc_guid)).map((w) => ({ datum: w.datum, begin: w.begin, wie: `${w.ploeg} – ${w.tegenstander ?? '?'}`, plaats: w.locatie_tekst })),
  };
}

/**
 * Welke uren kan een coach nog kiezen (C60, 0.98.0)? Een week vanaf `van`, zonder wat al voorbij is.
 * Wie de andere uren heeft, staat er niet bij. Bij verplaatsen telt de training zelf niet mee.
 * `ingevuld`: heeft de club zaaluren in de app? Zo niet, dan weet ze niets, en zegt ze niets.
 */
export async function vrijVoorPloeg(db, van, seizoen, { behalve = 0, nu = new Date() } = {}) {
  const { dagen, ingevuld } = await dagenVan(db, van, 7, seizoen, { behalve });
  return {
    ingevuld,
    dagen: dagen.map((d) => ({
      datum: d.datum,
      vrij: d.zalen.flatMap((z) => vrijIn(z).map((v) => ({ zaal_id: z.zaal.id, zaal: z.zaal.naam, ...v })))
        .filter((v) => brusselMoment(d.datum, v.begin) > nu)
        .sort((a, b) => a.begin.localeCompare(b.begin) || a.zaal.localeCompare(b.zaal)),
    })),
  };
}

// Tellen in minuten, en pas op het einde afronden: drie keer twintig minuten is een uur.
const inUren = (rij) => ({ ...rij, ...Object.fromEntries(UREN.map((k) => [k, Math.round(rij[k] / 0.6) / 100])) });

/**
 * Wat er in een maand gehuurd en gebruikt werd, per zaal en per dag (C59, 0.98.0), om de factuur
 * na te kijken. In uren per terrein: twee ploegen samen in een zaal met twee terreinen, is dubbel.
 * `zaaluren` is hoelang de zaal open was, voor wie per zaal betaalt en niet per terrein.
 */
export async function maandVan(db, maand, seizoen, grenzen) {
  const eerste = `${maand}-01`;
  const aantal = new Date(Date.UTC(Number(maand.slice(0, 4)), Number(maand.slice(5, 7)), 0)).getUTCDate();
  const { zalen, dagen } = await dagenVan(db, eerste, aantal, seizoen);
  const rijen = dagen.filter((d) => d.datum >= grenzen.van && d.datum <= grenzen.tot).flatMap((d) => d.zalen.map((z) => {
    const uit = { zaal_id: z.zaal.id, zaal: z.zaal.naam, datum: d.datum, zaaluren: 0, gehuurd: 0, gebruikt: 0, leeg: 0, buiten: 0, gesloten: z.gesloten };
    const blokken = z.gesloten ? [] : z.blokken;
    const alles = [...blokken, ...z.bezet];
    if (alles.length) {
      for (const s of stukken(alles.map((x) => x.begin).sort()[0], alles.map((x) => x.einde).sort().pop(), blokken, z.bezet)) {
        const duur = s.tot - s.van;
        if (s.terreinen) uit.zaaluren += duur;
        uit.gehuurd += s.terreinen * duur;
        uit.gebruikt += Math.min(s.gebruikt, s.terreinen) * duur;
        uit.buiten += Math.max(0, s.gebruikt - s.terreinen) * duur;
      }
    }
    uit.leeg = uit.gehuurd - uit.gebruikt;
    return uit;
  }));
  const perZaal = zalen.map((z) => {
    const van = rijen.filter((x) => x.zaal_id === z.id);
    return { id: z.id, naam: z.naam, ...Object.fromEntries(UREN.map((k) => [k, van.reduce((som, x) => som + x[k], 0)])) };
  }).filter((z) => z.gehuurd || z.buiten);
  // Een dag zonder zaaluren en zonder training zegt niets, tenzij de zaal toen dicht was.
  return { maand, zalen: perZaal.map(inUren), rijen: rijen.filter((x) => x.gehuurd || x.buiten || (x.gesloten && perZaal.some((z) => z.id === x.zaal_id))).map(inUren) };
}

/** Elke thuiswedstrijd die in dezelfde zaal op hetzelfde uur staat als een training. */
export async function botsingen(db, van, tot) {
  const wedstrijden = await thuiswedstrijden(db, van, tot);
  if (!wedstrijden.length) return [];
  const trainingen = (
    await db
      .prepare(
        `SELECT tr.id, tr.team_guid, tr.seizoen, tr.datum, tr.begin, tr.einde, z.id AS zaal_id, z.naam AS zaal, z.vbl_acc_guid, ${PLOEG} AS ploeg
           FROM trainingen tr JOIN zalen z ON z.id = tr.zaal_id
           LEFT JOIN teams t ON t.guid = tr.team_guid AND t.seizoen = tr.seizoen
          WHERE tr.datum BETWEEN ? AND ? AND tr.status IN ('gepland', 'verplaatst') AND z.vbl_acc_guid <> ''
          ORDER BY tr.datum, tr.begin`
      )
      .bind(van, tot)
      .all()
  ).results ?? [];
  return trainingen.flatMap((t) =>
    wedstrijden
      .filter((w) => w.datum === t.datum && w.vbl_acc_guid === t.vbl_acc_guid && w.begin < t.einde && eindeWedstrijd(w.begin) > t.begin)
      .map((w) => ({ training: t, wedstrijd: w })));
}

const botsRegel = ({ training: t, wedstrijd: w }) =>
  `${dagTekst(t.datum)}, ${t.zaal}: ${t.ploeg} traint van ${t.begin} tot ${t.einde}, en ${w.ploeg} speelt er om ${w.begin} tegen ${w.tegenstander ?? '?'}.`;

/**
 * Elke dag: de nieuwe botsingen van de komende weken naar de begeleiding van de ploeg
 * die traint en naar wie de zalen beheert. Elke botsing één keer. Is ze opgelost, dan
 * vergeten we ze: komt ze terug, dan is ze weer nieuws.
 */
export async function meldBotsingen(ctx) {
  const { db } = ctx;
  const vandaag = brusselDatum();
  const alle = await botsingen(db, vandaag, plusDagen(vandaag, BOTSING_DAGEN));
  const sleutel = (x) => `${x.training.id} ${x.wedstrijd.guid}`;
  const nu = new Set(alle.map(sleutel));
  const gekend = (await db.prepare(`SELECT training_id, wedstrijd_guid FROM zaal_botsingen`).all()).results ?? [];
  const weg = gekend.filter((g) => !nu.has(`${g.training_id} ${g.wedstrijd_guid}`));
  if (weg.length) {
    await db
      .prepare(`DELETE FROM zaal_botsingen WHERE EXISTS (SELECT 1 FROM json_each(?) j WHERE json_extract(j.value, '$.t') = training_id AND json_extract(j.value, '$.w') = wedstrijd_guid)`)
      .bind(JSON.stringify(weg.map((g) => ({ t: g.training_id, w: g.wedstrijd_guid }))))
      .run();
  }
  const oud = new Set(gekend.map((g) => `${g.training_id} ${g.wedstrijd_guid}`));
  const nieuw = alle.filter((x) => !oud.has(sleutel(x)));
  if (!nieuw.length) return { botsingen: alle.length, nieuw: 0, verwittigd: 0 };

  const coaches = (
    await db
      .prepare(
        `SELECT DISTINCT r.persoon_id AS id, r.team_guid, r.seizoen FROM rollen r JOIN personen p ON p.id = r.persoon_id
          WHERE r.rol IN ('COACH', 'COORD') AND p.actief = 1 AND p.is_testpersoon = 0
            AND r.team_guid IN (SELECT value FROM json_each(?))`
      )
      .bind(JSON.stringify([...new Set(nieuw.map((x) => x.training.team_guid))]))
      .all()
  ).results ?? [];
  const perPersoon = new Map();
  for (const x of nieuw) {
    for (const c of coaches) {
      if (c.team_guid !== x.training.team_guid || c.seizoen !== x.training.seizoen) continue;
      if (!perPersoon.has(c.id)) perPersoon.set(c.id, []);
      perPersoon.get(c.id).push(x);
    }
  }
  const tekst = (lijst, wat) => ({
    onderwerp: lijst.length === 1 ? `Training en wedstrijd op hetzelfde uur: ${dagTekst(lijst[0].training.datum)}` : `${lijst.length} trainingen botsen met een thuiswedstrijd`,
    inhoud: `${lijst.map(botsRegel).join('\n\n')}\n\n${wat} Is er plaats voor allebei, dan hoef je niets te doen.`,
    kort: lijst.length === 1 ? botsRegel(lijst[0]) : `${lijst.length} trainingen botsen met een thuiswedstrijd`,
    geldigTot: lijst.map((x) => totActiviteit(x.training.datum, x.training.begin)).sort()[0],
  });
  // Eerst onthouden, dan versturen: liever één gemist bericht dan elke dag hetzelfde.
  await db
    .prepare(`INSERT INTO zaal_botsingen (training_id, wedstrijd_guid) SELECT json_extract(value, '$.t'), json_extract(value, '$.w') FROM json_each(?) WHERE true ON CONFLICT DO NOTHING`)
    .bind(JSON.stringify(nieuw.map((x) => ({ t: x.training.id, w: x.wedstrijd.guid }))))
    .run();
  const uit = perPersoon.size
    ? await verwittigBundel(ctx, [...perPersoon].map(([persoon_id, lijst]) => ({ persoon_id, ...tekst(lijst, 'Verplaats of schrap de training bij je ploeg.') })), { soort: 'zaal' })
    : { verstuurd: 0 };
  const zaal = await meldZaalbeheer(ctx, await zaalbeheerders(db, new Set(perPersoon.keys())), tekst(nieuw, 'De begeleiding van de ploeg kreeg hetzelfde bericht.'));
  return { botsingen: alle.length, nieuw: nieuw.length, verwittigd: (uit.verstuurd ?? 0) + zaal };
}

/**
 * Wat een sluiting (of het intrekken ervan) verandert, en wie het hoort (S27).
 * `actie`: 'sluiten' of 'openen'. Enkel wat nog moet komen.
 */
export async function gevolgenSluiting(db, { zaal, van, tot, actie, behalve = null, sluitingId = 0 }) {
  const vandaag = brusselDatum();
  const vanaf = van > vandaag ? van : vandaag;
  const trainingen = (
    await db
      .prepare(
        `SELECT tr.id, tr.team_guid, tr.seizoen, tr.datum, tr.begin, tr.einde, tr.oorspronkelijke_datum, ${PLOEG} AS ploeg
           FROM trainingen tr LEFT JOIN teams t ON t.guid = tr.team_guid AND t.seizoen = tr.seizoen
          WHERE tr.zaal_id = ?1 AND tr.datum BETWEEN ?2 AND ?3
            AND ${actie === 'sluiten' ? `tr.status IN ('gepland', 'verplaatst')`
              : `tr.status = 'zaal_niet_beschikbaar' AND NOT EXISTS (SELECT 1 FROM zaal_sluitingen s WHERE s.zaal_id = ?1 AND s.id <> ${Number(sluitingId) || 0} AND s.van <= tr.datum AND s.tot >= tr.datum)`}
          ORDER BY tr.datum, tr.begin`
      )
      .bind(zaal.id, vanaf, tot)
      .all()
  ).results ?? [];
  const wedstrijden = zaal.vbl_acc_guid ? (await thuiswedstrijden(db, vanaf, tot)).filter((w) => w.vbl_acc_guid === zaal.vbl_acc_guid) : [];
  const perPersoon = new Map();
  for (const sleutel of new Set(trainingen.map((t) => `${t.team_guid}\n${t.seizoen}`))) {
    const [team_guid, seizoen] = sleutel.split('\n');
    const van = trainingen.filter((t) => t.team_guid === team_guid && t.seizoen === seizoen);
    for (const p of (await ploegOntvangers(db, { team_guid, seizoen }, behalve ?? '')).rijen) {
      perPersoon.set(p.id, [...(perPersoon.get(p.id) ?? []), ...van]);
    }
  }
  return { trainingen, wedstrijden, perPersoon };
}

/** Het bericht voor één persoon, over al zijn trainingen samen. */
export function tekstSluiting({ zaal, van, tot, reden, actie }, trainingen) {
  const dicht = actie === 'sluiten';
  const lijst = trainingen.map((t) => `${dagTekst(t.datum)} van ${t.begin} tot ${t.einde}: ${t.ploeg}`).join('\n');
  const wanneer = van === tot ? `op ${dagTekst(van)}` : `van ${dagTekst(van)} tot en met ${dagTekst(tot)}`;
  const een = trainingen.length === 1;
  const kop = een ? `${trainingen[0].ploeg}, ${dagTekst(trainingen[0].datum)}` : `${trainingen.length} trainingen in ${zaal.naam}`;
  return {
    onderwerp: dicht ? `Training gaat niet door: ${kop}` : `Training gaat toch door: ${kop}`,
    inhoud: dicht
      ? `${zaal.naam} is gesloten ${wanneer}${reden ? ` (${reden})` : ''}. ${een ? 'Deze training gaat' : 'Deze trainingen gaan'} daardoor niet door:\n\n${lijst}\n\nKomt er een andere zaal of een ander uur, dan hoor je dat.`
      : `${zaal.naam} is toch open ${wanneer}. ${een ? 'Deze training gaat' : 'Deze trainingen gaan'} gewoon door:\n\n${lijst}`,
    kort: `${zaal.naam} is ${dicht ? 'gesloten' : 'toch open'}: ${kop} gaat ${dicht ? 'niet' : 'toch'} door`,
    geldigTot: trainingen.map((t) => totActiviteit(t.datum, t.begin)).sort()[0],
  };
}

export const stuurSluiting = (ctx, plan, wat) =>
  verwittigBundel(ctx, [...plan.perPersoon].map(([persoon_id, trainingen]) => ({ persoon_id, ...tekstSluiting(wat, trainingen), activiteit: `training:${trainingen[0].id}` })), { soort: 'training', dringend: true })
    .catch(() => ({ verstuurd: 0, uitgesteld: 0, niet: plan.perPersoon.size }));
