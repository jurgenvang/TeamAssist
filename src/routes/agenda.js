// Mijn agenda (T21): alles wat iemand van het gezin te doen heeft, in één
// lijst — de trainingen en wedstrijden van zijn ploeg, de wedstrijden waarop
// hij als official aangeduid is, en de taken bij een wedstrijd.
//
// Eén route in plaats van vier oproepen vanuit de browser: het venster, de
// volgorde en vooral de botsing tussen spelen en fluiten horen op één plaats,
// waar ze apart te testen zijn. Beslist met Jurgen, 10 november 2026:
//  - een ouder ziet één lijst voor het hele gezin, met de voornaam bij elk item;
//  - fluiten: enkel wat aangeduid is; wat nog een antwoord vraagt, blijft in
//    Aanduidingen, met hier enkel een teller die ernaar verwijst;
//  - een botsing wordt getoond, nooit geweigerd: de club beslist.
//
// Daaronder, sinds T23 (Jurgen, 20 november 2026), de ploegen die iemand
// begeleidt: een aparte lijst per functie, enkel om te tonen — een coach
// geeft zijn eigen aanwezigheid niet op.
//
// Wie er in de lijst staat, komt uit het token en ouder_kind — nooit uit het
// verzoek. Er is dus geen `namens`: een ouder ziet altijd zichzelf en al zijn
// kinderen samen.

import { json } from '../lib/http.js';
import { brusselDatum, brusselMoment, brusselTijd } from '../lib/klok.js';
import { FORFAIT, GAAT_NIET_DOOR, magNogOpgeven } from '../lib/aanwezigheidregels.js';
import { rechtenVoor } from '../lib/rechten-db.js';
import { botst, opkomstUur } from '../officials/regels.js';
import { bondAanduidingen } from '../officials/bond.js';
import { OP_WEDSTRIJD } from '../officials/mentor.js';
import { aantalTeBeantwoorden, wedstrijdbladUrl } from '../officials/routes.js';
import { afspraakVan } from '../../public/js/afspraak.js';
import { ploegVolgendSeizoen } from './admin/indeling.js';
import { blijfOpOverzicht } from './blijven.js';
import { activiteitenVan, inschrijvenKan, metInschrijving } from '../lib/activiteiten.js';
import { vervoerKort, vervoerVoor } from './vervoer.js';
import { ZAAL_VAN, trainingVervoer } from '../lib/gezinsvervoer.js';
import { notasBij } from './admin/nota.js';
import { TAAKNAMEN, magTeruggeven } from './admin/wedstrijdtaken.js';


// Bij veel kinderen zou de lijst anders de honderd-parametergrens van D1
// kunnen raken; niemand heeft er veertig.
const MAX_PERSONEN = 40;

/** De eerste dag na 'deze en volgende maand', zoals grensMaand in de frontend. */
export function grensDatum(vandaag) {
  const [j, m] = vandaag.split('-').map(Number);
  return new Date(Date.UTC(j, m + 1, 1)).toISOString().slice(0, 10);
}

/**
 * Welke items botsen voor dezelfde persoon? Enkel waar er gefloten of een
 * taak gedaan wordt: twee trainingen of een training en een wedstrijd van
 * dezelfde ploeg plant de club zelf, en daar is niets te melden. Dezelfde
 * regel als bij aanduiden (regels.js): twee uur in dezelfde zaal, tweeënhalf
 * uur bij een andere.
 */
export function markeerBotsingen(items) {
  for (const it of items) it.botsingen = [];
  const perPersoon = new Map();
  for (const it of items) perPersoon.set(it.voor.id, [...(perPersoon.get(it.voor.id) ?? []), it]);
  for (const lijst of perPersoon.values()) {
    for (let i = 0; i < lijst.length; i += 1) {
      for (let k = i + 1; k < lijst.length; k += 1) {
        const a = lijst[i];
        const b = lijst[k];
        // Wat niet doorgaat, kan niet botsen.
        if (GAAT_NIET_DOOR.includes(a.status) || GAAT_NIET_DOOR.includes(b.status)) continue;
        if (a.soort !== 'fluiten' && a.soort !== 'taak' && b.soort !== 'fluiten' && b.soort !== 'taak') continue;
        // Een taak bij de wedstrijd die je zelf speelt of fluit, is dezelfde plek
        // en hetzelfde moment: dat is geen botsing.
        if (a.wedstrijd_id && a.wedstrijd_id === b.wedstrijd_id) continue;
        if (!botst({ datum: a.datum, uur: a.uur, accGuid: a.acc }, { datum: b.datum, uur: b.uur, accGuid: b.acc })) continue;
        a.botsingen.push(korteNaam(b));
        b.botsingen.push(korteNaam(a));
      }
    }
  }
  return items;
}

/** Hoe lang iets duurt als er geen einduur bekend is: een wedstrijd, met wat erbij komt. */
const DUUR = 105;
const minuten = (uur) => { const [u, m] = String(uur).split(':').map(Number); return u * 60 + m; };
const eindeVan = (it) => (it.einde && it.einde > it.uur ? minuten(it.einde) : minuten(it.uur) + DUUR);
/** Moet iemand hier zijn? Wie afwezig is, uitgesloten of niet geselecteerd, niet. */
const moetErZijn = (it) => !GAAT_NIET_DOOR.includes(it.status) && !it.forfait && !it.uitgesloten && it.geselecteerd !== false && it.opgave_status !== 'afwezig' && Boolean(it.uur);

/**
 * Twee kinderen op hetzelfde moment ergens anders (S53, 0.93.0): dan moet een ouder iets
 * regelen. Enkel tussen kinderen, en niet als het in dezelfde zaal is. Een stage van
 * enkele dagen telt niet mee: die zou bij elke training die week staan.
 */
export function markeerTegelijk(items) {
  const kinderen = items.filter((it) => !it.voor.ik && !it.tot && moetErZijn(it));
  for (const it of items) it.tegelijk = [];
  for (let i = 0; i < kinderen.length; i += 1) {
    for (let k = i + 1; k < kinderen.length; k += 1) {
      const [a, b] = [kinderen[i], kinderen[k]];
      if (a.datum !== b.datum || a.voor.id === b.voor.id) continue;
      if ((a.acc && a.acc === b.acc) || (a.locatie && a.locatie === b.locatie)) continue;
      if (minuten(a.uur) >= eindeVan(b) || minuten(b.uur) >= eindeVan(a)) continue;
      a.tegelijk.push({ wie: b.voor.kort, wat: korteNaam(b), waar: b.locatie ?? null });
      b.tegelijk.push({ wie: a.voor.kort, wat: korteNaam(a), waar: a.locatie ?? null });
    }
  }
  return items;
}

function korteNaam(it) {
  const wat = { training: 'training', wedstrijd: 'wedstrijd', fluiten: 'fluiten', activiteit: it.ploeg, taak: it.taak_naam?.toLowerCase() ?? 'taak' }[it.soort];
  return `${wat} om ${it.uur}${it.ploeg && it.soort !== 'activiteit' ? ` (${it.ploeg})` : ''}`;
}

const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();
// Bij een afgelaste of verplaatste training (0.56.0): waarom, en waar ze stond.
const wijziging = (r) => ({ opmerking: r.opmerking ?? null, oorspronkelijke_datum: r.oorspronkelijke_datum ?? null });
// Kan er nog geantwoord worden, en tot wanneer (0.58.0)? De termijn is per ploeg
// in te stellen, dus het scherm moet het zeggen in plaats van een knop te tonen
// die niet meer werkt. `antwoord_tot` is null als de ploeg niets vraagt.
const antwoord = (r) => {
  if (!gaatDoor(r)) return { antwoord_kan: false, antwoord_tot: null };
  const { mag, sluit } = magNogOpgeven({ datum: r.datum, begin: r.begin }, r);
  return { antwoord_kan: mag, antwoord_tot: sluit ? `${brusselDatum(sluit)} ${brusselTijd(sluit)}` : null };
};
const gaatDoor = (w) => !GAAT_NIET_DOOR.includes(w.status) && !w.forfait;
const heeftVervoer = (w) => w.thuis === 0 && gaatDoor(w);
const ploegNaam = (r) => r.naam_kort || r.ploeg_naam || '';

// In deze volgorde op het scherm.
export const FUNCTIES = ['COACH', 'COORD', 'PLOEGV'];

/**
 * De trainingen en wedstrijden van de ploegen die iemand begeleidt, per
 * functie (T23). Wie coach én coördinator van dezelfde ploeg is, ziet ze in
 * beide secties: elke sectie is volledig voor haar functie.
 *
 * Welke ploegen, komt uit de rechtenlaag en niet uit de tabel rollen: zo
 * klopt het ook bij *Kijken als …*, en krijgt een beheerder die geen coach is
 * niet alle ploegen van de club. De GUID's gaan als één JSON-parameter mee
 * (json_each), dus de grens van honderd parameters speelt niet, ook niet voor
 * een coördinator van de hele jeugd.
 */
async function begeleidingVan(db, persoon_id, rechten, seizoen, vandaag) {
  const functies = FUNCTIES.map((functie) => ({ functie, ploegen: rechten.ploegenAls(functie) })).filter((f) => f.ploegen.length);
  if (!functies.length) return [];
  const guids = JSON.stringify([...new Set(functies.flatMap((f) => f.ploegen))]);

  const metPloeg = rechten.heeftModule('ploegwerking');
  const trainingen = (
    !metPloeg ? { results: [] } : await db
      .prepare(
        `SELECT t.id, t.team_guid, t.datum, t.begin, t.einde, t.status, t.opmerking, t.oorspronkelijke_datum, t.locatie_tekst, t.zaal_id, z.naam AS zaal,
                tm.naam AS ploeg_naam, tm.naam_kort
           FROM trainingen t
           JOIN teams tm ON tm.guid = t.team_guid AND tm.seizoen = t.seizoen
           LEFT JOIN zalen z ON z.id = t.zaal_id
          WHERE t.team_guid IN (SELECT value FROM json_each(?)) AND t.seizoen = ? AND t.datum >= ?`
      )
      .bind(guids, seizoen, vandaag)
      .all()
  ).results ?? [];
  const wedstrijden = (
    await db
      .prepare(
        `SELECT w.id, w.wedstrijd_guid, w.team_guid, w.datum, w.begin, w.status, w.thuis, w.tegenstander,
                w.locatie_tekst, w.uitslag, ${FORFAIT} AS forfait, tm.naam AS ploeg_naam, tm.naam_kort, tm.afspraak_minuten, rt.minuten AS reistijd
           FROM wedstrijden w
           JOIN teams tm ON tm.guid = w.team_guid AND tm.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
           LEFT JOIN reistijden rt ON rt.acc_guid = w.vbl_acc_guid
          WHERE w.team_guid IN (SELECT value FROM json_each(?)) AND w.seizoen = ? AND w.datum >= ? AND w.bij_bond = 1`
      )
      .bind(guids, seizoen, vandaag)
      .all()
  ).results ?? [];

  const vervoer = !metPloeg ? new Map() : await vervoerKort(db, wedstrijden.filter(heeftVervoer).map((w) => w.id), []);

  // Een training afgelasten of verplaatsen vanuit de agenda (S103, 0.103.0). Gemak voor het
  // scherm: de route kijkt het recht en het uur zelf na.
  const nu = new Date();
  const wijzigen = (r) => rechten.mag('team.trainingen.wijzigen', r.team_guid) && brusselMoment(r.datum, r.begin) > nu;

  const items = [
    ...trainingen.map((r) => ({
      soort: 'training', id: r.id, team: r.team_guid, datum: r.datum, uur: r.begin, einde: r.einde, ploeg: ploegNaam(r),
      locatie: r.zaal ?? r.locatie_tekst ?? null, status: r.status, ...wijziging(r),
      ...(wijzigen(r) ? { wijzigen: true, zaal_id: r.zaal_id ?? null, locatie_tekst: r.locatie_tekst ?? null } : {}),
    })),
    ...wedstrijden.map((r) => ({
      soort: 'wedstrijd', id: r.id, team: r.team_guid, datum: r.datum, uur: r.begin, ploeg: ploegNaam(r),
      tegenstander: r.tegenstander, thuis: r.thuis === 1, locatie: r.locatie_tekst, status: r.status,
      uitslag: r.uitslag ?? null, forfait: r.forfait ?? null, wedstrijdblad: wedstrijdbladUrl(r.wedstrijd_guid), afspraak: metPloeg ? afspraakVan(r) : null,
      vervoer: vervoerVoor(vervoer.get(r.id), persoon_id),
    })),
  ].sort((a, b) => `${a.datum} ${a.uur}`.localeCompare(`${b.datum} ${b.uur}`) || a.ploeg.localeCompare(b.ploeg));

  return functies.map(({ functie, ploegen }) => ({ functie, agenda: items.filter((it) => ploegen.includes(it.team)) }));
}

/**
 * De andere activiteiten (S4, 0.88.0), in de vorm van de agenda. `komt` heet hier
 * opgave_status, zodat antwoorden, samen antwoorden en de kleuren werken zoals bij een training.
 */
function activiteitItem(r, voor, nu = new Date()) {
  const begonnen = brusselMoment(r.datum, r.begin) <= nu;
  return {
    soort: 'activiteit', sleutel: `activiteit-${r.id}-${r.persoon_id}`, id: r.id, voor, datum: r.datum, tot: r.tot ?? null, uur: r.begin, einde: r.einde ?? null,
    ploeg: r.naam, locatie: r.plaats ?? null, acc: null, status: r.status, opmerking: null, uitleg: r.uitleg ?? null,
    opgave_status: r.komt === null ? null : r.komt === 1 ? 'aanwezig' : 'afwezig', uitgesloten: false,
    antwoord_kan: r.antwoord === 1 && r.status === 'gepland' && !begonnen, antwoord_tot: null,
    // Inschrijven (C44): hoeveel plaatsen er zijn en of deze persoon er een heeft.
    inschrijving: metInschrijving(r)
      ? {
          plaatsen: r.plaatsen, vrij: r.plaatsen == null ? null : Math.max(0, r.plaatsen - r.ingeschreven), tot: r.inschrijven_tot, open: inschrijvenKan(r, brusselDatum(nu)),
          wacht: r.komt === 1 && r.plaatsen != null && r.voor_mij >= r.plaatsen ? r.voor_mij - r.plaatsen + 1 : null,
        }
      : null,
    prijs: r.prijs ?? null,
  };
}

/** GET /api/mij/agenda */
export async function agenda(ctx) {
  // De weergave (S21) hoort bij de persoon en niet bij het toestel.
  const uit = await agendaVan(ctx);
  // De ploeg van volgend seizoen (C45), zodra ze bekendgemaakt is. Niet in de agendalink.
  const mensen = [{ id: ctx.persoon.id, ik: true }, ...uit.kinderen];
  const [volgend, blijf] = ctx.rechten.heeftModule('ploegwerking')
    ? await Promise.all([ploegVolgendSeizoen(ctx.db, mensen.map((p) => p.id), ctx.seizoen.code), blijfOpOverzicht(ctx, mensen)]) : [null, null];
  const wie = (id) => mensen.find((p) => p.id === id);
  return json({
    ...uit,
    volgend_seizoen: volgend && { seizoen: volgend.seizoen, wie: volgend.wie.map((r) => ({ ik: wie(r.persoon_id).ik, naam: wie(r.persoon_id).naam ?? null, ploeg: r.ploeg })) },
    blijf,
    weergave: ctx.persoon.agenda_weergave ?? 'lijst',
  });
}

/**
 * Alles van Mijn agenda, voor het scherm en voor de agendalink (agendalink.js):
 * één bron, zodat beide altijd hetzelfde tonen.
 *
 * @param {boolean} [o.bondVoorAgenda]  aanduidingen van de bond enkel voor wie ze in zijn agendalink wil
 */
export async function agendaVan({ db, persoon, rechten, seizoen, als = null }, { bondVoorAgenda = false } = {}) {
  const vandaag = brusselDatum();
  // Wat bij een module hoort die uit staat, komt niet in de lijst (0.84.0). De
  // wedstrijden zelf wel, maar zonder vraag of je komt.
  const metPloeg = rechten.heeftModule('ploegwerking');
  const metOfficials = rechten.heeftModule('officials');
  const geen = { results: [] };

  const kinderen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam FROM ouder_kind ok JOIN personen p ON p.id = ok.kind_id
          WHERE ok.ouder_id = ? AND p.actief = 1 ORDER BY p.voornaam`
      )
      .bind(persoon.id)
      .all()
  ).results ?? [];
  const personen = [{ id: persoon.id, naam: naam(persoon), ik: true }, ...kinderen.map((k) => ({ id: k.id, naam: naam(k), ik: false }))].slice(0, MAX_PERSONEN);
  // De naam op de kaart (0.59.0): de voornaam, tenzij twee van het gezin dezelfde hebben.
  const voornamen = new Map([[persoon.id, persoon.voornaam], ...kinderen.map((k) => [k.id, k.voornaam])]);
  for (const p of personen) {
    const eigen = voornamen.get(p.id);
    p.kort = eigen && [...voornamen.values()].filter((v) => v === eigen).length === 1 ? eigen : p.naam;
  }
  const wie = new Map(personen.map((p) => [p.id, p]));
  const ids = personen.map((p) => p.id);
  const plek = ids.map(() => '?').join(',');

  // Trainingen en wedstrijden van de ploegen waarin iemand van het gezin speelt.
  // Eén rij per activiteit én persoon: twee kinderen in dezelfde ploeg hebben
  // elk hun eigen opgave.
  const trainingen = (
    !metPloeg ? geen : await db
      .prepare(
        `SELECT t.id, t.team_guid, t.seizoen, t.datum, t.begin, t.einde, t.status, t.opmerking, t.oorspronkelijke_datum, t.locatie_tekst, ${ZAAL_VAN('t')} AS zaalsleutel, z.naam AS zaal, z.vbl_acc_guid AS acc,
                tm.naam AS ploeg_naam, tm.naam_kort, ts.persoon_id,
                a.opgave_status, a.opgave_reden, a.uitgesloten, a.uitgesloten_reden,
                tm.opgave_toegelaten_training AS opgave_toegelaten, tm.opgave_termijn_training_uren AS opgave_termijn_uren
           FROM trainingen t
           JOIN team_spelers ts ON ts.team_guid = t.team_guid AND ts.seizoen = t.seizoen AND ts.persoon_id IN (${plek})
           JOIN teams tm ON tm.guid = t.team_guid AND tm.seizoen = t.seizoen
           LEFT JOIN zalen z ON z.id = t.zaal_id
           LEFT JOIN aanwezigheden a ON a.soort = 'training' AND a.activiteit_id = t.id AND a.persoon_id = ts.persoon_id
          WHERE t.seizoen = ? AND t.datum >= ?`
      )
      .bind(...ids, seizoen.code, vandaag)
      .all()
  ).results ?? [];

  const wedstrijden = (
    await db
      .prepare(
        `SELECT w.id, w.wedstrijd_guid, w.team_guid, w.datum, w.begin, w.status, w.thuis, w.tegenstander, w.locatie_tekst,
                w.vbl_acc_guid AS acc, w.uitslag, ${FORFAIT} AS forfait, tm.naam AS ploeg_naam, tm.naam_kort, tm.afspraak_minuten, rt.minuten AS reistijd, ts.persoon_id,
                a.opgave_status, a.opgave_reden, a.uitgesloten, a.uitgesloten_reden,
                tm.opgave_toegelaten_wedstrijd AS opgave_toegelaten, tm.opgave_termijn_wedstrijd_uren AS opgave_termijn_uren,
                CASE WHEN tm.selectie_aan = 1 AND w.selectie_gepubliceerd = 1
                     THEN EXISTS (SELECT 1 FROM wedstrijdselecties s WHERE s.wedstrijd_id = w.id AND s.persoon_id = ts.persoon_id) END AS geselecteerd
           FROM wedstrijden w
           JOIN team_spelers ts ON ts.team_guid = w.team_guid AND ts.seizoen = w.seizoen AND ts.persoon_id IN (${plek})
           JOIN teams tm ON tm.guid = w.team_guid AND tm.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
           LEFT JOIN reistijden rt ON rt.acc_guid = w.vbl_acc_guid
           LEFT JOIN aanwezigheden a ON a.soort = 'wedstrijd' AND a.activiteit_id = w.id AND a.persoon_id = ts.persoon_id
          WHERE w.seizoen = ? AND w.datum >= ? AND w.bij_bond = 1`
      )
      .bind(...ids, seizoen.code, vandaag)
      .all()
  ).results ?? [];

  // Fluiten: enkel wat aangeduid is, ook als mentor (S128).
  const fluiten = (
    !metOfficials ? geen : await db
      .prepare(
        `SELECT w.id, w.wedstrijd_guid, w.datum, w.begin, w.tegenstander, w.locatie_tekst, w.vbl_acc_guid AS acc, w.status,
                w.uitslag, o.forfait, c.label AS cat_label, tm.naam AS ploeg_naam, tm.naam_kort, a.persoon_id, a.mentor
           FROM ${OP_WEDSTRIJD} a
           JOIN wedstrijden w ON w.id = a.wedstrijd_id
           JOIN teams tm ON tm.guid = w.team_guid AND tm.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
           LEFT JOIN officials_categorieen c ON c.code = o.cat_code
          WHERE a.status = 'toegewezen' AND a.persoon_id IN (${plek}) AND w.seizoen = ? AND w.datum >= ? AND w.bij_bond = 1`
      )
      .bind(...ids, seizoen.code, vandaag)
      .all()
  ).results ?? [];

  const taken = (
    !metPloeg ? geen : await db
      .prepare(
        `SELECT k.id AS taak_id, k.taak, k.probleem_gemeld, k.toegewezen_door, w.id, w.wedstrijd_guid, w.datum, w.begin, w.thuis,
                w.tegenstander, w.locatie_tekst, w.vbl_acc_guid AS acc, tm.naam AS ploeg_naam, tm.naam_kort, k.persoon_id, w.status, ${FORFAIT} AS forfait
           FROM wedstrijdtaken k
           JOIN wedstrijden w ON w.id = k.wedstrijd_id
           JOIN teams tm ON tm.guid = w.team_guid AND tm.seizoen = w.seizoen
           LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
          WHERE k.persoon_id IN (${plek}) AND w.seizoen = ? AND w.datum >= ? AND w.bij_bond = 1`
      )
      .bind(...ids, seizoen.code, vandaag)
      .all()
  ).results ?? [];

  // Wat bij een wedstrijd van een kind nog niemand doet (S7, 0.81.0). Enkel voor
  // een ouder, en niet als hij daar al een taak heeft.
  const eigenTaak = new Set(taken.filter((t) => t.persoon_id === persoon.id).map((t) => t.id));
  const gaanDoor = new Map(wedstrijden.filter(gaatDoor).map((w) => [w.id, w]));
  // Wie iets doet bij de wedstrijd van zijn eigen ploeg, is er: geen vraag meer (0.98.6).
  const doet = new Set(taken.filter((t) => !t.probleem_gemeld).map((t) => `${t.id}-${t.persoon_id}`));
  const vrijeTaken = new Map();
  // Wie een taak al deed, ziet heel de ploeg, zoals bij vervoer (vraag van Jurgen, 0.98.5). Enkel de
  // naam. Meldde hij een probleem, dan is de taak niet geregeld en staat ze er niet bij.
  const geregeld = new Map();
  if (metPloeg && gaanDoor.size) {
    const rijen = (
      await db
        .prepare(
          `SELECT k.id, k.wedstrijd_id, k.taak, k.persoon_id, k.probleem_gemeld, p.voornaam, p.achternaam FROM wedstrijdtaken k
             LEFT JOIN personen p ON p.id = k.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
            WHERE k.wedstrijd_id IN (SELECT value FROM json_each(?)) ORDER BY k.id`
        )
        .bind(JSON.stringify([...gaanDoor.keys()]))
        .all()
    ).results ?? [];
    const bij = (map, r, iets) => map.set(r.wedstrijd_id, [...(map.get(r.wedstrijd_id) ?? []), { ...iets, naam: TAAKNAMEN[r.taak] ?? r.taak }]);
    for (const r of rijen) {
      if (!r.persoon_id) {
        if (!rechten.mag('team.taak.opnemen', gaanDoor.get(r.wedstrijd_id).team_guid)) continue;
        // Eén taak per persoon: wie er al een heeft, ziet wat nog vrij is, zonder knop.
        if (eigenTaak.has(r.wedstrijd_id)) bij(geregeld, r, { vrij: true });
        else bij(vrijeTaken, r, { id: r.id });
      } else if (r.persoon_id === persoon.id) bij(geregeld, r, { ik: true });
      else if (!r.probleem_gemeld && naam(r)) bij(geregeld, r, { wie: naam(r) });
    }
  }

  const activiteiten = !metPloeg ? [] : await activiteitenVan(db, ids, seizoen.code, vandaag);
  // Vervoer (S3): enkel waar het nog om iets gaat. Thuis enkel binnen het gezin (S100).
  const vervoer = !metPloeg ? new Map() : await vervoerKort(db, [...new Set(wedstrijden.filter(gaatDoor).map((w) => w.id))], ids, { metGezin: !als });

  // Hoe iemand naar de training gaat en terugkomt (S114): enkel voor het gezin zelf, dus niet voor wie
  // aangemeld is als een ander of meekijkt (`als`). En enkel voor wie het aanzette in Mijn voorkeuren (S122).
  const naarTraining = !metPloeg || als || persoon.vervoer_training !== 1 ? () => null : await trainingVervoer(db, trainingen.filter(gaatDoor), ids, persoon.id);

  const bond = !metOfficials ? [] : await bondAanduidingen(db, ids, { van: vandaag, voorAgenda: bondVoorAgenda });

  const voor = (id) => wie.get(id);
  const items = [
    ...trainingen.map((r) => ({
      soort: 'training', sleutel: `training-${r.id}-${r.persoon_id}`, id: r.id, voor: voor(r.persoon_id),
      datum: r.datum, uur: r.begin, einde: r.einde, ploeg: ploegNaam(r), locatie: r.zaal ?? r.locatie_tekst ?? null,
      acc: r.acc ?? null, status: r.status, ...wijziging(r), opgave_status: r.opgave_status ?? null, opgave_reden: r.opgave_reden ?? null,
      uitgesloten: r.uitgesloten === 1, uitgesloten_reden: r.uitgesloten_reden ?? null, ...antwoord(r),
      vervoer: naarTraining(r, r.persoon_id, gaatDoor(r) && r.uitgesloten !== 1 && r.opgave_status !== 'afwezig'),
    })),
    ...wedstrijden.map((r) => ({
      soort: 'wedstrijd', sleutel: `wedstrijd-${r.id}-${r.persoon_id}`, id: r.id, wedstrijd_id: r.id, voor: voor(r.persoon_id),
      datum: r.datum, uur: r.begin, ploeg: ploegNaam(r), tegenstander: r.tegenstander, thuis: r.thuis === 1,
      locatie: r.locatie_tekst, acc: r.acc ?? null, status: r.status, uitslag: r.uitslag ?? null, forfait: r.forfait ?? null,
      wedstrijdblad: wedstrijdbladUrl(r.wedstrijd_guid),
      ...(metPloeg ? {
        ...(doet.has(`${r.id}-${r.persoon_id}`) ? { opgave_status: 'aanwezig', opgave_reden: null, doet_taak: true } : { opgave_status: r.opgave_status ?? null, opgave_reden: r.opgave_reden ?? null }),
        uitgesloten: r.uitgesloten === 1, uitgesloten_reden: r.uitgesloten_reden ?? null, ...antwoord(r),
        // null: er is (nog) geen selectie bekend (0.58.0).
        geselecteerd: r.geselecteerd === null ? null : r.geselecteerd === 1,
        afspraak: afspraakVan(r),
        vervoer: vervoerVoor(vervoer.get(r.id), persoon.id, r.persoon_id, {
          thuis: r.thuis === 1,
          komt: r.uitgesloten !== 1 && r.geselecteerd !== 0 && r.opgave_status !== 'afwezig',
        }),
      } : { opgave_status: null, uitgesloten: false, antwoord_kan: false, antwoord_tot: null, geselecteerd: null, afspraak: null }),
      vrije_taken: vrijeTaken.get(r.id) ?? [],
      geregelde_taken: geregeld.get(r.id) ?? [],
    })),
    ...fluiten.map((r) => ({
      soort: 'fluiten', ...(r.mentor ? { mentor: true } : {}), sleutel: `${r.mentor ? 'mentor' : 'fluiten'}-${r.id}-${r.persoon_id}`, id: r.id, wedstrijd_id: r.id, voor: voor(r.persoon_id),
      datum: r.datum, uur: r.begin, ploeg: ploegNaam(r), tegenstander: r.tegenstander, thuis: true, status: r.status,
      locatie: r.locatie_tekst, acc: r.acc ?? null, uitslag: r.uitslag ?? null, forfait: r.forfait ?? null,
      cat_label: r.cat_label ?? null, opkomst: opkomstUur(r.begin), wedstrijdblad: wedstrijdbladUrl(r.wedstrijd_guid),
    })),
    // Door de bond aangeduid (V43): ook fluiten, maar niets om hier te melden.
    ...bond.map((b) => ({
      soort: 'fluiten', bond: true, sleutel: `bond-${b.guid}-${b.persoon_id}`, id: b.guid, voor: voor(b.persoon_id),
      datum: b.datum, uur: b.uur, ploeg: b.thuis_naam, tegenstander: b.uit_naam, thuis: null,
      locatie: b.acc_naam, acc: b.acc_guid ?? null, cat_label: b.cat_label ?? b.cat_code, wedstrijdblad: wedstrijdbladUrl(b.guid),
    })),
    ...activiteiten.map((r) => activiteitItem(r, voor(r.persoon_id))),
    ...taken.map((r) => ({
      soort: 'taak', sleutel: `taak-${r.taak_id}`, id: r.taak_id, wedstrijd_id: r.id, voor: voor(r.persoon_id),
      datum: r.datum, uur: r.begin, ploeg: ploegNaam(r), tegenstander: r.tegenstander, thuis: r.thuis === 1,
      locatie: r.locatie_tekst, acc: r.acc ?? null, status: r.status, forfait: r.forfait ?? null, taak: r.taak, taak_naam: TAAKNAMEN[r.taak] ?? r.taak,
      probleem_gemeld: r.probleem_gemeld === 1, teruggeven: magTeruggeven(r, persoon.id, vandaag), wedstrijdblad: wedstrijdbladUrl(r.wedstrijd_guid),
    })),
  ].sort((a, b) => `${a.datum} ${a.uur}`.localeCompare(`${b.datum} ${b.uur}`) || a.voor.naam.localeCompare(b.voor.naam));

  markeerBotsingen(items);
  markeerTegelijk(items);
  const begeleiding = await begeleidingVan(db, persoon.id, rechten, seizoen.code, vandaag);
  // Wat de begeleiding erbij schreef (S52, 0.93.0).
  if (metPloeg) {
    const alle = [...items.filter((it) => it.opgave_status !== undefined), ...begeleiding.flatMap((b) => b.agenda)];
    const notas = await notasBij(db, alle);
    for (const it of alle) it.nota = notas.get(`${it.soort}-${it.id}`) ?? null;
  }

  // Wat er in Aanduidingen nog op een antwoord wacht, per official van het
  // gezin. Met de rechten van die persoon zelf: een kind dat YO is, ziet
  // enkel U10/U12.
  const grens = grensDatum(vandaag);
  const teBeantwoorden = [];
  let isOfficial = false;
  for (const p of personen) {
    const r = p.ik ? rechten : await rechtenVoor(db, p.id, seizoen.code);
    if (!r.mag('officials.opgeven')) {
      // Een mentor krijgt geen teller: hij vult in waar hij kan, niemand wacht op een nee.
      if (r.mag('officials.begeleiden')) isOfficial = true;
      continue;
    }
    isOfficial = true;
    const aantal = await aantalTeBeantwoorden(db, seizoen.code, p.id, r.mag('officials.vanaf_u14'), grens);
    // Ook bij nul: anders weet een official niet waar hij moet zijn (Jurgen, 1 januari 2027, S107).
    teBeantwoorden.push({ ...p, aantal });
  }

  // Wie speelt noch fluit noch een taak heeft (bv. enkel ADMIN), krijgt geen
  // lege agenda te zien.
  const spelers = (
    await db
      .prepare(`SELECT DISTINCT persoon_id FROM team_spelers WHERE seizoen = ? AND persoon_id IN (${plek})`)
      .bind(seizoen.code, ...ids)
      .all()
  ).results ?? [];
  // Langere afwezigheden (0.72.0): wat nog loopt of moet komen.
  const afwezigheden = (
    !metPloeg ? geen : await db
      .prepare(`SELECT id, persoon_id, van, tot, reden, toelichting FROM afwezigheden WHERE persoon_id IN (${plek}) AND tot >= ? ORDER BY van, id`)
      .bind(...ids, vandaag)
      .all()
  ).results ?? [];

  // De zalen waar een training naartoe kan, enkel voor wie er een mag verplaatsen: id en naam.
  const zalen = !begeleiding.some((b) => b.agenda.some((it) => it.wijzigen)) ? []
    : (await db.prepare(`SELECT id, naam FROM zalen WHERE actief = 1 ORDER BY naam`).all()).results ?? [];

  // `eigen`: is er iets van het gezin zelf? Wie enkel begeleidt, krijgt geen
  // lege eigen lijst boven zijn ploegen.
  const eigen = spelers.length > 0 || isOfficial || fluiten.length > 0 || bond.length > 0 || taken.length > 0 || activiteiten.length > 0;

  return {
    tonen: eigen || begeleiding.length > 0,
    eigen,
    gezin: personen.length > 1,
    grens,
    agenda: items,
    te_beantwoorden: teBeantwoorden,
    // Wie een langere afwezigheid kan opgeven: niemand als de ploeg niets vraagt.
    spelers: !metPloeg ? [] : personen.filter((p) => spelers.some((s) => s.persoon_id === p.id)),
    // Een kind in geen enkele ploeg viel stil weg, en dan lijkt de koppeling stuk (0.76.2).
    zonder_ploeg: personen.filter((p) => !p.ik && !spelers.some((s) => s.persoon_id === p.id)),
    kinderen: personen.filter((p) => !p.ik),
    ploegwerking: metPloeg,
    afwezigheden: afwezigheden.map(({ persoon_id, ...a }) => ({ ...a, voor: voor(persoon_id) })),
    begeleiding,
    zalen,
  };
}
