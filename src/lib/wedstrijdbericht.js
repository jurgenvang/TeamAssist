// Een wedstrijd is verplaatst (M13, 0.79.0): wie erbij moet zijn, hoort het.
//
// Tot 0.78.0 kreeg enkel de begeleiding bericht, en bleef wie 'aanwezig' had
// gezegd voor zaterdag dat ook voor woensdag. Beslist door Jurgen (28 december
// 2026): spelers en ouders krijgen altijd bericht, en op een andere dag
// vervallen de antwoorden. Enkel een ander uur of een andere zaal: ze blijven.
//
// Alles van één ophaling in één bericht per persoon, en in zo weinig mogelijk
// oproepen: de ophaling zelf gebruikt er al één per ploeg, en een Worker mag er
// maar vijftig doen.

import { totActiviteit } from './maildienst.js';
import { verwittigBundel } from './verwittigen.js';
import { werkAfwezighedenBij } from './afwezigheid.js';
import { appAdres } from './adres.js';
import { afspraken } from './reistijd.js';
import { afspraakTekst } from '../../public/js/afspraak.js';
import { brusselMoment, dagTekst } from './klok.js';

const ploegNaam = (w) => w.ploeg.naam_kort || w.ploeg.naam;
const wanneer = (w) => `${dagTekst(w.datum)} om ${w.begin}`;
const regel = (w) => `${wanneer(w)}${w.locatie_tekst ? `, ${w.locatie_tekst}` : ''}`;
const duel = (w) => `${ploegNaam(w)} tegen ${w.tegenstander || '?'}`;

const andereDag = (w) => w.was.datum !== w.datum;
export const moetNogKomen = (w, nu = new Date()) => brusselMoment(w.datum, w.begin) > nu;
/** Een rechtzetting van wat al gespeeld is, vraagt niemands aandacht. */
export const vraagtAandacht = (w, nu = new Date()) => moetNogKomen(w, nu) || moetNogKomen(w.was, nu);

function kop(w) {
  if (andereDag(w)) return `Wedstrijd verplaatst: ${ploegNaam(w)}, nu ${wanneer(w)}`;
  if (w.was.begin !== w.begin) return `Ander uur: ${ploegNaam(w)}, ${wanneer(w)}`;
  if ((w.was.locatie_tekst ?? '') !== (w.locatie_tekst ?? '')) return `Andere zaal: ${ploegNaam(w)}, ${wanneer(w)}`;
  return `Wedstrijd gewijzigd: ${ploegNaam(w)}, ${wanneer(w)}`;
}

/** Wat deze persoon na de wijziging nog moet doen. `als`: hoe hij erbij hoort. */
function teDoen(w, als, app) {
  const uit = [];
  if (als.has('speler') && w.antwoorden && moetNogKomen(w)) {
    uit.push(andereDag(w)
      ? `Een eerder antwoord telt niet meer. Zeg opnieuw of je komt: ${app}`
      : 'Je antwoord blijft staan. Kan je niet meer, pas het dan aan in de app.');
  }
  if (als.has('begeleiding') && w.selectie && andereDag(w)) uit.push('De selectie is niet meer gepubliceerd. Kijk ze na en publiceer ze opnieuw.');
  if (als.has('taak')) uit.push('Je hebt een taak bij deze wedstrijd. Lukt dat niet meer, meld het in de app.');
  if (als.has('official')) uit.push('Je bent aangeduid als official. Lukt dat niet meer, meld het in de app.');
  if (als.has('mentor')) uit.push('Je bent aangeduid als mentor. Lukt dat niet meer, meld het in de app.');
  return uit;
}

/** Het bericht voor één persoon, over al zijn gewijzigde wedstrijden samen. */
export function tekstWedstrijden(lijst, app) {
  const stuk = ({ w, als }) => [
    `${duel(w)}\nNieuw: ${regel(w)}\nWas: ${regel(w.was)}${(w.was.tegenstander ?? '') !== (w.tegenstander ?? '') && w.was.tegenstander ? ` tegen ${w.was.tegenstander}` : ''}`,
    // Een official en wie enkel een taak heeft, volgen hun eigen uur.
    ...((als.has('speler') || als.has('begeleiding')) && moetNogKomen(w) && w.afspraak ? [afspraakTekst(w.afspraak)] : []),
    ...teDoen(w, als, app),
  ].join('\n');
  const een = lijst.length === 1;
  const onderwerp = een ? kop(lijst[0].w) : `${lijst.length} wedstrijden gewijzigd`;
  return {
    onderwerp,
    kort: een ? `${onderwerp}${lijst[0].w.locatie_tekst ? `, ${lijst[0].w.locatie_tekst}` : ''}` : onderwerp,
    inhoud: `${een ? 'Deze wedstrijd is gewijzigd.' : 'Deze wedstrijden zijn gewijzigd.'}\n\n${lijst.map(stuk).join('\n\n')}`,
  };
}

/**
 * Wat er mee verandert als een wedstrijd naar een andere dag gaat. Een
 * gepubliceerde selectie wordt weer een klad: wie er niet op stond, kan nu
 * misschien wel, en omgekeerd.
 */
export function bijAndereDag(db, w) {
  if (!andereDag(w) || !moetNogKomen(w)) return [];
  return [
    db
      .prepare(
        `UPDATE aanwezigheden SET opgave_status = NULL, opgave_reden = NULL, opgave_toelichting = NULL,
                opgave_door = NULL, opgave_tijdstip = NULL, afwezigheid_id = NULL
          WHERE soort = 'wedstrijd' AND activiteit_id = ?`
      )
      .bind(w.id),
    db.prepare(`UPDATE wedstrijden SET selectie_gepubliceerd = 0 WHERE id = ?`).bind(w.id),
    // Wie zaterdag kon rijden, kan dat zondag misschien niet (0.88.0). De plaatsen gaan mee weg.
    db.prepare(`DELETE FROM vervoer_autos WHERE wedstrijd_id = ?`).bind(w.id),
    db.prepare(`DELETE FROM gezinsritten WHERE soort = 'wedstrijd' AND activiteit_id = ?`).bind(w.id),
  ];
}

/** Wie bij deze wedstrijden hoort, en als wat: Map van id naar Map van persoon naar Set. */
async function betrokkenen(db, ids, { officials, taken }) {
  const rijen = (
    await db
      .prepare(
        `WITH l AS (SELECT id, team_guid, seizoen FROM wedstrijden WHERE id IN (SELECT value FROM json_each(?1))),
              b AS (SELECT l.id AS wedstrijd, s.persoon_id, 'speler' AS als FROM l JOIN team_spelers s ON s.team_guid = l.team_guid AND s.seizoen = l.seizoen
                    UNION ALL
                    SELECT l.id, r.persoon_id, 'begeleiding' FROM l JOIN rollen r ON r.team_guid = l.team_guid AND r.seizoen = l.seizoen AND r.rol IN ('COACH', 'COORD', 'PLOEGV')
                    UNION ALL
                    SELECT l.id, t.persoon_id, 'taak' FROM l JOIN wedstrijdtaken t ON t.wedstrijd_id = l.id AND ?3 = 1
                    UNION ALL
                    SELECT l.id, a.persoon_id, 'official' FROM l JOIN officials_aanduidingen a ON a.wedstrijd_id = l.id AND a.status = 'toegewezen' AND ?2 = 1
                    UNION ALL
                    SELECT l.id, m.persoon_id, 'mentor' FROM l JOIN officials_mentors m ON m.wedstrijd_id = l.id AND ?2 = 1)
         SELECT b.wedstrijd, b.persoon_id, b.als FROM b JOIN personen p ON p.id = b.persoon_id
          WHERE p.actief = 1 AND p.is_testpersoon = 0`
      )
      .bind(JSON.stringify(ids), officials ? 1 : 0, taken ? 1 : 0)
      .all()
  ).results ?? [];
  const uit = new Map(ids.map((id) => [id, new Map()]));
  for (const r of rijen) {
    const wie = uit.get(r.wedstrijd);
    if (!wie.has(r.persoon_id)) wie.set(r.persoon_id, new Set());
    wie.get(r.persoon_id).add(r.als);
  }
  return uit;
}

const forfaitVan = (w) => (w.wie === 'beide' ? 'beide ploegen' : (w.wie === 'thuis') === Boolean(w.thuis) ? ploegNaam(w) : w.tegenstander || 'de tegenstander');
/** Voluit per geval: de vertaling herkent hele zinnen. */
function kopToestand(w, moment = wanneer(w)) {
  if (w.wat === 'forfait') return `Gaat niet door (forfait): ${duel(w)}, ${moment}`;
  if (w.wat === 'uitgesteld') return `Uitgesteld: ${duel(w)}, ${moment}`;
  return w.wat ? `Gaat niet door: ${duel(w)}, ${moment}` : `Gaat toch door: ${duel(w)}, ${moment}`;
}

function uitlegToestand(w) {
  if (w.wat === 'forfait') return `Er is forfait gegeven door ${forfaitVan(w)}. De wedstrijd gaat niet door.`;
  if (w.wat === 'uitgesteld') return 'Ze gaat niet door op dit moment. Een nieuwe datum is er nog niet: je krijgt bericht zodra Basketbal Vlaanderen er een doorgeeft.';
  if (w.wat === 'weg') {
    const weg = 'Basketbal Vlaanderen haalde deze wedstrijd van de kalender.';
    return w.vervangen ? `${weg}\nEr staat wel een andere op tegen dezelfde ploeg: ${regel(w.vervangen)}.` : weg;
  }
  return 'Eerder kreeg je bericht dat ze niet doorging. Ze staat nu toch weer op de kalender.';
}

function teDoenToestand(w, als, app) {
  const uit = [];
  if (!w.wat) {
    if (als.has('speler') && w.antwoorden) uit.push(`Kijk na of je antwoord nog klopt: ${app}`);
    if (als.has('taak')) uit.push('Je taak bij deze wedstrijd telt dus opnieuw. Lukt dat niet, meld het in de app.');
    if (als.has('official')) uit.push('Je aanduiding als official telt dus opnieuw. Lukt dat niet, meld het in de app.');
    if (als.has('mentor')) uit.push('Je aanduiding als mentor telt dus opnieuw. Lukt dat niet, meld het in de app.');
  } else {
    if (als.has('taak')) uit.push('Je taak bij deze wedstrijd vervalt.');
    if (als.has('official')) uit.push('Je hoeft niet te komen als official.');
    if (als.has('mentor')) uit.push('Je hoeft niet te komen als mentor.');
  }
  return uit;
}

/** Het bericht voor één persoon over wat niet doorgaat, of toch weer wel (S101, 0.103.0). */
export function tekstToestanden(lijst, app) {
  const een = lijst.length === 1;
  const onderwerp = een ? kopToestand(lijst[0].w) : `${lijst.length} wedstrijden: gaan niet door of zijn uitgesteld`;
  const stuk = ({ w, als }) => [kopToestand(w, regel(w)), uitlegToestand(w), ...teDoenToestand(w, als, app)].join('\n');
  return { onderwerp, kort: onderwerp, inhoud: lijst.map(stuk).join('\n\n') };
}

/** Een wedstrijd die al niet doorging, hoeft dat om een andere reden niet nog eens te laten weten. */
export const toestandIsNieuws = (w) => (w.wat ? !(w.was_gemeld && w.was !== 'uitgesteld' && w.wat !== 'uitgesteld') : w.was_gemeld);

/** Alles wat in de databank verandert als een wedstrijd niet doorgaat, of weer wel. */
export function bewaarToestand(db, { id, wat, wie = null, gemeld }) {
  return [
    db.prepare(`UPDATE wedstrijden SET bij_bond = ?, status = ? WHERE id = ? AND bron = 'vbl'`).bind(wat === 'weg' ? 0 : 1, wat === 'uitgesteld' ? 'afgelast' : 'gepland', id),
    wat
      ? db.prepare(`INSERT OR REPLACE INTO wedstrijd_toestand (wedstrijd_id, wat, forfait_van, gemeld) VALUES (?, ?, ?, ?)`).bind(id, wat, wie, gemeld ? 1 : 0)
      : db.prepare(`DELETE FROM wedstrijd_toestand WHERE wedstrijd_id = ?`).bind(id),
  ];
}

/**
 * De berichten als wedstrijden niet doorgaan: van de kalender gehaald,
 * uitgesteld of forfait, en ook als ze toch weer doorgaan. Tot 0.102.0 hoorde
 * enkel een aangeduide official het bij een forfait, en niemand de rest.
 *
 * @param {Array} lijst  `id`, `wat` (null: gaat toch door), `wie`, het gekende moment, `thuis`, `tegenstander`, `ploeg`, `vervangen`, `antwoorden`
 * @param {{officials?: boolean, ploegwerking?: boolean}} opties  zoals bij meldWedstrijden. Bij een forfait krijgt
 *   een official zijn bericht altijd van officials/forfait.js, dat ook zijn aanduiding vrijgeeft.
 */
export async function meldToestanden(ctx, lijst, { officials = true, ploegwerking = true } = {}) {
  const { db } = ctx;
  const wie = await betrokkenen(db, lijst.map((w) => w.id), { officials, taken: ploegwerking });
  const per = new Map();
  const vanPersoon = new Map();
  for (const ruw of lijst) {
    const w = ploegwerking ? ruw : { ...ruw, antwoorden: false };
    const mensen = wie.get(w.id);
    for (const [persoon, als] of mensen) {
      if (w.wat === 'forfait') for (const x of ['official', 'mentor']) als.delete(x);
      if (!als.size) mensen.delete(persoon);
      else vanPersoon.set(persoon, [...(vanPersoon.get(persoon) ?? []), { w, als }]);
    }
    per.set(w.id, mensen.size);
  }
  if (!vanPersoon.size) return { per, verstuurd: 0 };
  const app = await appAdres(db);
  const berichten = [...vanPersoon].map(([persoon_id, van]) => {
    // Wat van de kalender is, staat ook niet meer in de agenda: geen knop ernaartoe.
    const opKalender = van.find(({ w }) => w.wat !== 'weg');
    return {
      persoon_id,
      ...tekstToestanden(van, app),
      ...(opKalender ? { activiteit: `wedstrijd:${opKalender.w.id}` } : {}),
      geldigTot: van.map(({ w }) => totActiviteit(w.datum, w.begin)).sort()[0],
    };
  });
  const uit = await verwittigBundel(ctx, berichten, { soort: 'wedstrijd' });
  return { per, verstuurd: uit.verstuurd + (uit.omgeleid ?? 0) };
}

/**
 * De berichten na een wijziging. Pas oproepen als alles bewaard is.
 *
 * @param {Array} lijst  per wedstrijd het nieuwe moment, met `id`, `was`, `ploeg` ({guid, naam, naam_kort}),
 *   `antwoorden` (mogen spelers opgeven?) en `selectie` (was ze gepubliceerd?)
 * @param {{officials?: boolean, ploegwerking?: boolean}} opties  ook wie aangeduid is; staat de module Ploegwerking aan
 * @returns {{per: Map<number, number>, verstuurd: number}}  per wedstrijd hoeveel mensen erbij horen
 */
export async function meldWedstrijden(ctx, lijst, { officials = true, ploegwerking = true } = {}) {
  const { db } = ctx;
  // Zonder de module Ploegwerking vraagt de app geen antwoorden, en is er geen selectie, taak of afspraak.
  if (!ploegwerking) lijst = lijst.map((w) => ({ ...w, antwoorden: false, selectie: false }));
  if (ploegwerking && lijst.some((w) => andereDag(w))) await werkAfwezighedenBij(db);
  const wie = await betrokkenen(db, lijst.map((w) => w.id), { officials, taken: ploegwerking });
  const per = new Map(lijst.map((w) => [w.id, wie.get(w.id).size]));
  const vanPersoon = new Map();
  for (const w of lijst) {
    if (!vraagtAandacht(w)) continue;
    for (const [persoon, als] of wie.get(w.id)) {
      if (!vanPersoon.has(persoon)) vanPersoon.set(persoon, []);
      vanPersoon.get(persoon).push({ w, als });
    }
  }
  if (!vanPersoon.size) return { per, verstuurd: 0 };
  const app = await appAdres(db);
  // Met het nieuwe uur en de nieuwe zaal: alles is al bewaard.
  const uur = ploegwerking ? await afspraken(db, lijst.map((w) => w.id)) : new Map();
  for (const w of lijst) w.afspraak = uur.get(w.id) ?? null;
  const berichten = [...vanPersoon].map(([persoon_id, van]) => ({
    persoon_id,
    ...tekstWedstrijden(van, app),
    activiteit: `wedstrijd:${van[0].w.id}`,
    // Moet de mail wachten, dan heeft hij enkel zin tot het eerste moment dat telt.
    geldigTot: van.flatMap(({ w }) => [w, w.was]).filter((m) => moetNogKomen(m)).map((m) => totActiviteit(m.datum, m.begin)).sort()[0],
  }));
  const uit = await verwittigBundel(ctx, berichten, { soort: 'wedstrijd' });
  return { per, verstuurd: uit.verstuurd + (uit.omgeleid ?? 0) };
}
