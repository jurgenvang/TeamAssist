// Hoe gaat iemand naar een training of wedstrijd, en hoe komt hij terug? (S114, 0.105.0)
//
// Enkel voor het gezin: het kind en zijn ouders. Niet voor de coach, de ploeg of een
// beheerder, en niet in een bericht of de agendalink. Gevraagd door Jurgen, 1 januari 2027.
//
// Twee tabellen. `gezinsritten` is wat voor één dag afgesproken is, `gezinsgewoonten` wat bij
// de trainingen van een ploeg op één dag van de week altijd geldt. De dag wint van de gewoonte.
// 'open' bij een dag betekent: vandaag niet zoals altijd, en nog niet afgesproken hoe dan wel.
//
// Een gewoonte hangt aan de dag van de week en niet aan de reeks: een andere zaal of een nieuwe
// planning maakt nieuwe reeksen, en dan zou een gezin zijn gewoonte stil kwijt zijn. Een
// training die naar een andere dag verhuist, volgt ze vanzelf niet meer.

export const WIJZEN = ['fiets', 'bus', 'voet', 'ouder', 'ander'];
export const RICHTINGEN = ['heen', 'terug'];

const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();
export const roepnaam = (p) => p.voornaam || naam(p);

/** 1 = maandag … 7 = zondag, zoals in trainingsreeksen. */
export const weekdagVan = (iso) => ((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/**
 * Brengt een ouder, dan enkel zolang hij nog een ouder is en nog in de app zit. Op één plek:
 * een losgekoppelde ouder mag nergens blijven staan. `g` is de rit of de gewoonte.
 */
const OUDER = `LEFT JOIN personen o ON o.id = g.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
    AND EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = g.ouder_id AND ok.kind_id = g.kind_id)`;
const GELDT = `(g.hoe <> 'ouder' OR o.id IS NOT NULL)`;

/** Wie van deze wedstrijd in het gezin al vervoer heen heeft. Enkel de id's: hoe, weet de ploeg niet. */
export async function geregeldInGezin(db, wedstrijdId) {
  const r = await db
    .prepare(`SELECT g.kind_id FROM gezinsritten g ${OUDER} WHERE g.soort = 'wedstrijd' AND g.activiteit_id = ? AND g.richting = 'heen' AND ${GELDT}`)
    .bind(wedstrijdId)
    .all();
  return (r.results ?? []).map((x) => x.kind_id);
}

/**
 * Wat er geldt, per activiteit en kind: `uit.van(activiteit, kind)` geeft { heen, terug, gewoonte }.
 * `heen` en `terug` zijn { hoe, ouder_id, ouder } of null. `gewoonte` is er enkel bij een training
 * en heeft dezelfde vorm, of is null.
 *
 * @param {'training'|'wedstrijd'} soort
 * @param {Array<{id, team_guid, seizoen, datum}>} activiteiten
 */
export async function rittenVan(db, soort, activiteiten, kinderen) {
  const leeg = { van: () => ({ heen: null, terug: null, gewoonte: null }) };
  if (!activiteiten.length || !kinderen.length) return leeg;
  const wie = JSON.stringify(kinderen);
  const velden = `g.kind_id, g.richting, g.hoe, g.ouder_id, o.voornaam, o.achternaam`;
  const [ritten, gewoonten] = await Promise.all([
    db.prepare(`SELECT g.activiteit_id, ${velden} FROM gezinsritten g ${OUDER}
                 WHERE g.soort = ?1 AND g.activiteit_id IN (SELECT value FROM json_each(?2)) AND g.kind_id IN (SELECT value FROM json_each(?3)) AND ${GELDT}`)
      .bind(soort, JSON.stringify(activiteiten.map((a) => a.id)), wie).all(),
    soort !== 'training' ? { results: [] } : db.prepare(`SELECT g.team_guid, g.seizoen, g.weekdag, ${velden} FROM gezinsgewoonten g ${OUDER}
                 WHERE g.kind_id IN (SELECT value FROM json_each(?1)) AND ${GELDT}`)
      .bind(wie).all(),
  ]);
  const rit = (r) => ({ hoe: r.hoe, ouder_id: r.ouder_id, ouder: r.ouder_id ? { id: r.ouder_id, voornaam: r.voornaam, achternaam: r.achternaam } : null });
  const perDag = new Map((ritten.results ?? []).map((r) => [`${r.activiteit_id}|${r.kind_id}|${r.richting}`, rit(r)]));
  const altijd = new Map((gewoonten.results ?? []).map((r) => [`${r.team_guid}|${r.seizoen}|${r.weekdag}|${r.kind_id}|${r.richting}`, rit(r)]));
  return {
    van(a, kind) {
      const gewoon = (richting) => (soort !== 'training' ? null : altijd.get(`${a.team_guid}|${a.seizoen}|${weekdagVan(a.datum)}|${kind}|${richting}`) ?? null);
      const geldt = (richting) => {
        const r = perDag.get(`${a.id}|${kind}|${richting}`) ?? gewoon(richting);
        return r?.hoe === 'open' ? null : r;
      };
      const gewoonte = { heen: gewoon('heen'), terug: gewoon('terug') };
      return { heen: geldt('heen'), terug: geldt('terug'), gewoonte: gewoonte.heen || gewoonte.terug ? gewoonte : null };
    },
  };
}

/** Is het twee keer hetzelfde? */
export const zelfde = (a, b) => (a?.hoe ?? null) === (b?.hoe ?? null) && (a?.ouder_id ?? null) === (b?.ouder_id ?? null);

/** Voor het scherm: hoe, en van een ouder de roepnaam. */
export const ritTekst = (r, kijker) => (r ? { hoe: r.hoe, wie: r.ouder ? roepnaam(r.ouder) : null, ik: r.ouder_id === kijker && Boolean(r.ouder_id) } : null);

/** Van deze mensen: wie heeft een ouder in de app, en welke? Zonder ouder valt er niets af te spreken. */
export async function metOuders(db, personen) {
  if (!personen.length) return [];
  const r = await db
    .prepare(`SELECT k.id, k.voornaam, k.achternaam, o.id AS ouder FROM ouder_kind ok JOIN personen k ON k.id = ok.kind_id
                JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0 WHERE ok.kind_id IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(personen))
    .all();
  return r.results ?? [];
}

/** Kort voor op de kaart: wie, hoe heen en hoe terug. */
export const gezinKort = (kind, ritten, kijker) => ({ kind: kind.id === kijker ? null : roepnaam(kind), heen: ritTekst(ritten.heen, kijker), terug: ritTekst(ritten.terug, kijker) });

/**
 * De kaarten van trainingen in Mijn agenda: `uit(training, speler)` geeft { thuis: true, gezin } of
 * null. Dezelfde vorm als bij een thuiswedstrijd: er is geen vervoer van de ploeg.
 */
export async function trainingVervoer(db, trainingen, personen, kijker) {
  const mensen = await metOuders(db, personen);
  const ritten = await rittenVan(db, 'training', trainingen, [...new Set(mensen.map((m) => m.id))]);
  return (training, speler, komt) => {
    const kind = komt ? mensen.find((m) => m.id === speler) : null;
    return kind ? { thuis: true, gezin: [gezinKort(kind, ritten.van(training, speler), kijker)] } : null;
  };
}
