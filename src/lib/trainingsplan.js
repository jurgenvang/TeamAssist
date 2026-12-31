// Trainingen plannen (S96, 0.101.0): het ontwerp, en wat eruit volgt.
//
// Voor dit seizoen bewaart het ontwerp enkel wat anders is dan nu: `weg` zijn vaste trainingen die
// stoppen, `trainingen` zijn nieuwe of verplaatste (`reeks_id`). Verandert er intussen iets bij
// Zaalbeheer of bij een ploeg, dan staat dat er dus gewoon in.
//
// Volgend seizoen bestaat nog niet in de databank. Het vertrekt van de zaaluren en de trainingen
// van nu (vraag van Jurgen), en houdt die dan zelf bij, met wat elke ploeg nodig heeft.
//
// Zuivere functies: ze krijgen de toestand mee en geven een nieuw ontwerp terug.

import { alsUur, minuten, samen, terreinstand, vrijeUren } from './zaalgebruik.js';

export const STANDAARD = { aantal: 2, minuten: 90 };
export const HOOGSTENS = 7;
/** Een korter gaatje in een blok is geen training. */
const KORTST = 30;

const UUR = /^([01]\d|2[0-3]):[0-5]\d$/;
const heel = (n, van, tot) => Number.isInteger(n) && n >= van && n <= tot;
export const isAantal = (n) => heel(n, 0, HOOGSTENS);
export const isDuur = (n) => heel(n, KORTST, 240);

/** Iets wat de planner fout doet, met wat het scherm moet zeggen. */
export class PlanFout extends Error {
  constructor(status, tekst) {
    super(tekst);
    this.status = status;
  }
}
const stop = (tekst, status = 400) => { throw new PlanFout(status, tekst); };

export const leegPlan = () => ({ trainingen: [], weg: [] });

/** Een ploeg die nog niet bij de bond bestaat, kennen we enkel bij naam. */
export const naamSleutel = (naam) => `naam:${naam.trim().toLowerCase()}`;

/** Waar volgend seizoen van vertrekt: de blokken van nu, en wie er op het einde van dit seizoen traint. */
export function beginVolgend({ blokken, reeksen }) {
  const laatste = new Map();
  for (const r of reeksen) if (!(laatste.get(r.team_guid) >= r.tot)) laatste.set(r.team_guid, r.tot);
  return {
    trainingen: reeksen.filter((r) => r.zaal_id && r.tot === laatste.get(r.team_guid))
      .map((r) => ({ id: `n${r.id}`, ploeg: r.team_guid, zaal_id: r.zaal_id, weekdag: r.weekdag, begin: r.begin, einde: r.einde })),
    weg: [],
    blokken: blokken.map(({ id, zaal_id, weekdag, begin, einde, terreinen }) => ({ id, zaal_id, weekdag, begin, einde, terreinen })),
    ploegen: {},
  };
}

const overlapt = (a, b) => a.begin < b.einde && a.einde > b.begin;
const opDezelfdePlek = (a, b) => a.zaal_id === b.zaal_id && a.weekdag === b.weekdag;
/** Lopen ze samen? Zonder datums is het een heel seizoen. */
const zelfdeTijd = (a, b) => !a.van || !b.van || (a.van <= b.tot && b.van <= a.tot);
const zelfdePlaats = (a, b) => opDezelfdePlek(a, b) && a.begin === b.begin && a.einde === b.einde;

/**
 * Alle trainingen zoals ze in het ontwerp staan. `soort` is 'vast' (zoals nu), 'verplaatst' of 'nieuw'.
 * @param toestand { reeksen, ploegen: [{ sleutel, naam }], volgend }
 */
export function trainingenVan(plan, { reeksen, ploegen, volgend = false, grenzen = null, vandaag = null }) {
  // Na de start van het seizoen heeft een ploeg een nummer bij de bond, en vindt ze haar plaats terug op naam.
  const opNaam = new Map(ploegen.map((p) => [naamSleutel(p.naam), p.sleutel]));
  const actief = new Map(volgend ? [] : reeksen.map((r) => [r.id, r]));
  const weg = new Set(plan.weg);
  // Een vaste training die intussen elders gestopt of verhuisd is, hoort niet meer in het ontwerp.
  const anders = plan.trainingen.filter((t) => !t.reeks_id || actief.has(t.reeks_id));
  const verplaatst = new Set(anders.map((t) => t.reeks_id).filter(Boolean));
  const vast = [...actief.values()].filter((r) => r.zaal_id && !weg.has(r.id) && !verplaatst.has(r.id))
    .map((r) => ({ id: `r${r.id}`, soort: 'vast', reeks_id: r.id, ploeg: r.team_guid, zaal_id: r.zaal_id, weekdag: r.weekdag, begin: r.begin, einde: r.einde, van: r.van, tot: r.tot }));
  const later = (a, b) => (a > b ? a : b);
  return [...vast, ...anders.map((t) => {
    const oud = actief.get(t.reeks_id);
    const datums = grenzen && { van: later(grenzen.van, vandaag), tot: oud?.tot ?? grenzen.tot };
    return { ...t, ploeg: opNaam.get(t.ploeg) ?? t.ploeg, soort: oud ? 'verplaatst' : 'nieuw', ...datums, ...(oud ? { was: { zaal_id: oud.zaal_id, weekdag: oud.weekdag, begin: oud.begin, einde: oud.einde } } : {}) };
  })].sort((a, b) => a.weekdag - b.weekdag || a.begin.localeCompare(b.begin) || a.einde.localeCompare(b.einde) || a.id.localeCompare(b.id));
}

/** In welk blok een training getoond wordt: waar ze helemaal in past, en anders waar ze het meest op valt. */
function verdeel(trainingen, blokken) {
  const per = new Map(blokken.map((b) => [b.id, []]));
  const buiten = [];
  for (const t of trainingen) {
    const kan = blokken.filter((b) => opDezelfdePlek(b, t) && overlapt(b, t));
    const deel = (b) => Math.min(minuten(b.einde), minuten(t.einde)) - Math.max(minuten(b.begin), minuten(t.begin));
    // Twee gelijke blokken zijn twee terreinen (voor 0.89.0): dan elk om de beurt.
    const best = kan.sort((a, b) => deel(b) - deel(a) || per.get(a.id).length - per.get(b.id).length || b.begin.localeCompare(a.begin))[0];
    if (best) per.get(best.id).push(t);
    else buiten.push(t);
  }
  return { per, buiten };
}

const dagblokken = (blok, blokken) => blokken.filter((b) => opDezelfdePlek(b, blok));
const erop = (blok, trainingen) => trainingen.filter((t) => opDezelfdePlek(t, blok) && overlapt(t, blok));

/** Wat er in dit blok nog vrij is, met hoeveel terreinen. */
function vrijIn(blok, blokken, trainingen) {
  const samenOpDag = dagblokken(blok, blokken);
  const bezet = trainingen.filter((t) => opDezelfdePlek(t, blok));
  return vrijeUren(samenOpDag, bezet, KORTST)
    .map((v) => ({ ...v, begin: v.begin < blok.begin ? blok.begin : v.begin, einde: v.einde > blok.einde ? blok.einde : v.einde }))
    .filter((v) => v.begin < v.einde && minuten(v.einde) - minuten(v.begin) >= KORTST);
}

/** De blokken met wie erop staat, wat er nog vrij is, en of er te veel ploegen samen staan. */
export function blokkenVan(blokken, trainingen) {
  const { per, buiten } = verdeel(trainingen, blokken);
  return {
    blokken: blokken.map((b) => {
      const alle = erop(b, trainingen);
      const stand = terreinstand(b, dagblokken(b, blokken), alle);
      return { id: b.id, zaal_id: b.zaal_id, weekdag: b.weekdag, begin: b.begin, einde: b.einde, terreinen: stand.terreinen, eigen_terreinen: b.terreinen, te_vol: teVol(b, blokken, alle), vrij: vrijIn(b, blokken, trainingen), trainingen: per.get(b.id).map((t) => t.id) };
    }),
    buiten: buiten.map((t) => t.id),
  };
}

/** Staat er ergens in dit blok meer dan er terreinen zijn? */
function teVol(blok, blokken, alle) {
  const knippen = [...new Set([blok.begin, blok.einde, ...alle.flatMap((t) => [t.begin, t.einde])])].filter((u) => u >= blok.begin && u <= blok.einde).sort();
  return knippen.slice(0, -1).some((begin, i) => {
    const s = terreinstand({ begin, einde: knippen[i + 1] }, dagblokken(blok, blokken), alle);
    return s.piek > s.terreinen;
  });
}

/** Hoeveel trainingen per week een ploeg heeft. Een van september en een van januari zijn er samen één. */
export function geplaatst(sleutel, trainingen, elders = []) {
  return samen([...trainingen.filter((t) => t.ploeg === sleutel), ...elders.filter((r) => r.team_guid === sleutel)]);
}

/**
 * Waar een ploeg terechtkomt in een blok: het eerste uur waarop ze even lang kan trainen als ze wil.
 * Is er enkel een kleiner gat, dan dat. Is alles bezet, dan het begin van het blok: twee ploegen
 * kunnen een terrein delen, en het scherm toont dat het te vol staat.
 */
export function eersteUur(blok, blokken, anderen, duur, ploeg) {
  const lang = minuten(blok.einde) - minuten(blok.begin);
  const nodig = Math.min(duur, lang);
  const bezet = anderen.filter((t) => opDezelfdePlek(t, blok));
  const eigen = anderen.filter((t) => t.ploeg === ploeg && t.weekdag === blok.weekdag);
  const past = (u) => u.einde <= blok.einde && !eigen.some((t) => overlapt(t, u));
  const uur = (begin, m = nodig) => ({ begin, einde: alsUur(minuten(begin) + m) });
  const starts = [...new Set([blok.begin, ...bezet.map((t) => t.einde), ...eigen.map((t) => t.einde)])].filter((u) => u >= blok.begin && u < blok.einde).sort();
  for (const u of starts.map((b) => uur(b))) {
    if (past(u) && terreinstand(u, dagblokken(blok, blokken), bezet).vrij > 0) return u;
  }
  const gat = vrijIn(blok, blokken, anderen).filter(past).sort((a, b) => (minuten(b.einde) - minuten(b.begin)) - (minuten(a.einde) - minuten(a.begin)))[0];
  if (gat) return { begin: gat.begin, einde: gat.einde };
  return starts.map((b) => uur(b)).find(past) ?? null;
}

const nieuwNummer = (plan) => `n${Math.max(0, ...plan.trainingen.map((t) => Number(String(t.id).slice(1)) || 0)) + 1}`;

/** Haalt weg wat niets verandert: een vaste training die weer op haar oude plaats staat. */
function opgeruimd(plan, reeksen) {
  const van = new Map(reeksen.map((r) => [r.id, r]));
  return { ...plan, trainingen: plan.trainingen.filter((t) => !t.reeks_id || (van.has(t.reeks_id) && !zelfdePlaats(t, van.get(t.reeks_id)))), weg: plan.weg.filter((id) => van.has(id)) };
}

/** Eén training op een blok zetten, of verplaatsen. */
function zet(plan, toestand, { training, ploeg, blok_id: blokId, begin, einde }) {
  const blok = toestand.blokken.find((b) => b.id === blokId);
  if (!blok) stop('dat blok bestaat niet meer', 404);
  const alle = trainingenVan(plan, toestand);
  const oud = training ? alle.find((t) => t.id === training) : null;
  if (training && !oud) stop('die training staat niet meer in de planning', 404);
  const sleutel = oud?.ploeg ?? ploeg;
  const wie = toestand.ploegen.find((p) => p.sleutel === sleutel);
  if (!wie) stop('die ploeg bestaat niet in dit seizoen', 404);
  const anderen = alle.filter((t) => t !== oud);

  let uur;
  if (begin || einde) {
    uur = { begin, einde };
    if (!UUR.test(begin ?? '') || !UUR.test(einde ?? '') || einde <= begin) stop('het einde moet na het begin liggen');
    if (begin < blok.begin || einde > blok.einde) stop(`kies een uur binnen het blok (${blok.begin} tot ${blok.einde})`);
  } else {
    // Op haar eigen blok losgelaten: er verandert niets.
    if (oud && opDezelfdePlek(oud, blok) && oud.begin >= blok.begin && oud.einde <= blok.einde) return plan;
    // Een vaste training blijft even lang, en ook een uur dat iemand zelf koos. Anders telt wat de ploeg nodig heeft.
    const duur = oud && (oud.reeks_id || oud.eigen_uur) ? minuten(oud.einde) - minuten(oud.begin) : wie.minuten;
    uur = eersteUur(blok, toestand.blokken, anderen, duur, sleutel);
  }
  const dubbel = uur ? anderen.find((t) => t.ploeg === sleutel && t.weekdag === blok.weekdag && overlapt(t, uur) && zelfdeTijd(t, { ...uur, van: oud?.van, tot: oud?.tot })) : anderen.find((t) => t.ploeg === sleutel && t.weekdag === blok.weekdag);
  if (dubbel || !uur) stop(`${wie.naam} traint dan al, van ${dubbel?.begin} tot ${dubbel?.einde}`, 409);

  // Een ploeg waarvan een vaste training vrijkwam, krijgt die terug op de nieuwe plaats: zo verhuizen de antwoorden mee.
  const gestopt = oud || toestand.volgend ? [] : toestand.reeksen.filter((r) => plan.weg.includes(r.id) && r.team_guid === sleutel);
  const vrij = (gestopt.find((r) => r.weekdag === blok.weekdag) ?? gestopt[0])?.id;
  const reeksId = oud?.reeks_id ?? vrij ?? null;
  const rij = { id: oud && oud.soort !== 'vast' ? oud.id : nieuwNummer(plan), ploeg: sleutel, zaal_id: blok.zaal_id, weekdag: blok.weekdag, ...uur, ...(reeksId ? { reeks_id: reeksId } : {}), ...(begin || oud?.eigen_uur ? { eigen_uur: true } : {}) };
  return { ...plan, trainingen: [...plan.trainingen.filter((t) => t.id !== oud?.id), rij], weg: plan.weg.filter((id) => id !== reeksId) };
}

/** Een training terug naar de ploegen die nog moeten. */
function haalWeg(plan, toestand, { training }) {
  const t = trainingenVan(plan, toestand).find((x) => x.id === training);
  if (!t) stop('die training staat niet meer in de planning', 404);
  return { ...plan, trainingen: plan.trainingen.filter((x) => x.id !== t.id && (!t.reeks_id || x.reeks_id !== t.reeks_id)), weg: t.reeks_id ? [...plan.weg, t.reeks_id] : plan.weg };
}

/** De zaaluren van volgend seizoen: enkel in het ontwerp, want dat seizoen bestaat nog niet. */
function zetBlok(plan, toestand, { blok = {} }) {
  if (!toestand.volgend) stop('de zaaluren van dit seizoen wijzig je bij Zaalbeheer');
  const { id = null, zaal_id: zaal, weekdag, begin, einde, weg = false } = blok;
  const oud = id === null ? null : plan.blokken.find((b) => b.id === id);
  if (id !== null && !oud) stop('dat blok bestaat niet meer', 404);
  if (weg) return { ...plan, blokken: plan.blokken.filter((b) => b.id !== id) };
  const waar = toestand.zalen.find((z) => z.id === (oud?.zaal_id ?? zaal));
  if (!waar) stop('die zaal bestaat niet', 404);
  if (!heel(weekdag, 1, 7) || !UUR.test(begin ?? '') || !UUR.test(einde ?? '')) stop('kies een dag, en van wanneer tot wanneer');
  if (einde <= begin) stop('het einde moet na het begin liggen');
  const terreinen = blok.terreinen ?? waar.terreinen ?? 1;
  if (!heel(terreinen, 1, 6)) stop('het aantal terreinen moet 1 tot 6 zijn');
  const rij = { id: oud?.id ?? Math.max(0, ...plan.blokken.map((b) => b.id)) + 1, zaal_id: waar.id, weekdag, begin, einde, terreinen };
  return { ...plan, blokken: [...plan.blokken.filter((b) => b.id !== rij.id), rij] };
}

/** Eén wijziging aan het ontwerp. Gooit een PlanFout als het niet kan. */
export function wijzig(plan, toestand, opdracht) {
  const uit = { zet, weg: haalWeg, blok: zetBlok }[opdracht.doe]?.(plan, toestand, opdracht)
    ?? (opdracht.doe === 'leeg' ? { ...plan, trainingen: [], weg: toestand.volgend ? [] : toestand.reeksen.filter((r) => r.zaal_id).map((r) => r.id) } : null)
    ?? stop('die wijziging bestaat niet');
  return toestand.volgend ? uit : opgeruimd(uit, toestand.reeksen);
}

/** Zijn er wijzigingen die nog niet toegepast zijn? */
export const aantalWijzigingen = (plan) => plan.trainingen.length + plan.weg.length;
