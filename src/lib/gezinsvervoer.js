// Hoe gaat iemand naar een training of wedstrijd, en hoe komt hij terug? (S114, 0.105.0)
//
// Enkel voor het gezin: het kind en zijn ouders. Niet voor de coach, de ploeg of een
// beheerder, en niet in een bericht of de agendalink. Gevraagd door Jurgen, 1 januari 2027.
//
// `gezinsritten` is wat voor één dag afgesproken is, `gezinsmomenten` wat bij
// de trainingen van een ploeg op één dag van de week in één zaal altijd geldt (S127, 0.111.0), en `gezinsstandaard` (S119,
// 0.106.0) wat bij elke training van een kind geldt. De dag wint van de gewoonte, en die van de standaard.
// `gezinsmomentbussen` (S120, 0.107.0) zegt welke bus wie zelf gaat neemt, per moment: zie routes/bus.js.
// 'open' bij een dag betekent: vandaag niet zoals altijd, en nog niet afgesproken hoe dan wel.
//
// Een gewoonte hangt aan de dag en de zaal en niet aan de reeks: een ander uur of een nieuwe
// planning maakt nieuwe reeksen, en dan zou een gezin zijn gewoonte stil kwijt zijn. Een
// training die naar een andere dag of een andere zaal verhuist, volgt ze vanzelf niet meer.

// Fiets, bus en te voet zijn sinds 0.106.0 één keuze: zelf (S119). De tabellen van 0.105.0 kennen dat
// woord niet, en een tabel heropbouwen is het risico niet waard: in de databank staat het als 'voet'.
// Zo kan ook de vorige versie ermee overweg. Wat er nog als fiets of bus staat, is ook zelf.
export const WIJZEN = ['zelf', 'ouder', 'ander'];
const ALS_ZELF = ['fiets', 'bus', 'voet'];
export const wijzeVan = (hoe) => (ALS_ZELF.includes(hoe) ? 'zelf' : hoe);
export const inDatabank = (hoe) => (hoe === 'zelf' ? 'voet' : hoe);
export const RICHTINGEN = ['heen', 'terug'];

const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();
export const roepnaam = (p) => p.voornaam || naam(p);

/** 1 = maandag … 7 = zondag, zoals in trainingsreeksen. */
export const weekdagVan = (iso) => ((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Waar een training doorgaat, als sleutel van het moment: de zaal, of de tekst van een losse plaats. `t` is een training of een reeks. */
export const ZAAL_VAN = (t) => `coalesce(${t}.zaal_id, ${t}.locatie_tekst, '')`;

/**
 * Brengt een ouder, dan enkel zolang hij nog een ouder is en nog in de app zit. Op één plek:
 * een losgekoppelde ouder mag nergens blijven staan. `g` is de rit of de gewoonte.
 */
const OUDER = `LEFT JOIN personen o ON o.id = g.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
    AND EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = g.ouder_id AND ok.kind_id = g.kind_id)`;
const GELDT = `(g.hoe <> 'ouder' OR o.id IS NOT NULL)`;

const VELDEN = `g.kind_id, g.richting, g.hoe, g.ouder_id, o.voornaam, o.achternaam`;
const rit = (r) => ({ hoe: wijzeVan(r.hoe), ouder_id: r.ouder_id, ouder: r.ouder_id ? { id: r.ouder_id, voornaam: r.voornaam, achternaam: r.achternaam } : null });

/** Wat bij elke training geldt: per kind { heen, terug }. Wie niets koos, staat er niet in. */
export async function standaardVan(db, kinderen) {
  const r = await db
    .prepare(`SELECT ${VELDEN} FROM gezinsstandaard g ${OUDER} WHERE g.kind_id IN (SELECT value FROM json_each(?1)) AND ${GELDT}`)
    .bind(JSON.stringify(kinderen))
    .all();
  const uit = new Map();
  for (const x of r.results ?? []) uit.set(x.kind_id, { heen: null, terug: null, ...uit.get(x.kind_id), [x.richting]: rit(x) });
  return uit;
}

/**
 * De vaste trainingsmomenten van deze kinderen, met wat er elke week op die dag geldt (S126, 0.110.0): per
 * kind een lijst van { team_guid, ploeg, weekdag, zaal, plaats, uren, vanaf, heen, terug, bus }. Ploeg, weekdag en
 * zaal samen zijn één moment (S127). `uren` zijn de uren van nu; loopt er nog niets, dan die van de eerste
 * reeks die komt, en `vanaf` is haar begin. Een gewoonte zonder reeks staat er ook zolang er nog een
 * training komt, zonder uur: anders geldt er iets wat niemand ziet.
 */
export async function momentenVan(db, kinderen, seizoen, vandaag) {
  if (!kinderen.length) return new Map();
  const wie = JSON.stringify(kinderen);
  const [reeksen, gewoonten, bussen] = await Promise.all([
    db.prepare(`SELECT ts.persoon_id AS kind_id, ts.team_guid, coalesce(tm.naam_kort, tm.naam) AS ploeg, r.weekdag, r.begin, r.van, ${ZAAL_VAN('r')} AS zaal, coalesce(z.naam, r.locatie_tekst) AS plaats
                  FROM team_spelers ts JOIN teams tm ON tm.guid = ts.team_guid AND tm.seizoen = ts.seizoen
                  LEFT JOIN trainingsreeksen r ON r.team_guid = ts.team_guid AND r.seizoen = ts.seizoen AND r.actief = 1 AND r.tot >= ?3 LEFT JOIN zalen z ON z.id = r.zaal_id
                 WHERE ts.seizoen = ?2 AND ts.persoon_id IN (SELECT value FROM json_each(?1)) ORDER BY r.van, r.begin`).bind(wie, seizoen, vandaag).all(),
    db.prepare(`SELECT g.team_guid, g.weekdag, g.zaal, coalesce(z.naam, g.zaal) AS plaats, ${VELDEN},
                       EXISTS (SELECT 1 FROM trainingen t WHERE t.team_guid = g.team_guid AND t.seizoen = g.seizoen AND t.datum >= ?3
                                  AND (strftime('%w', t.datum) + 6) % 7 + 1 = g.weekdag AND ${ZAAL_VAN('t')} = g.zaal) AS komt
                  FROM gezinsmomenten g LEFT JOIN zalen z ON z.id = g.zaal ${OUDER}
                 WHERE g.seizoen = ?2 AND g.kind_id IN (SELECT value FROM json_each(?1)) AND ${GELDT}`).bind(wie, seizoen, vandaag).all(),
    db.prepare(`SELECT * FROM gezinsmomentbussen WHERE seizoen = ?2 AND kind_id IN (SELECT value FROM json_each(?1))`).bind(wie, seizoen).all(),
  ]);
  const uit = new Map(kinderen.map((k) => [k, []]));
  const ploegen = new Map();
  const zoek = (r) => uit.get(r.kind_id).find((m) => m.team_guid === r.team_guid && m.weekdag === r.weekdag && m.zaal === r.zaal);
  const moment = (r) => {
    const er = zoek(r);
    if (er) return er;
    const nieuw = { team_guid: r.team_guid, ploeg: ploegen.get(`${r.kind_id}|${r.team_guid}`), weekdag: r.weekdag, zaal: r.zaal, plaats: r.plaats, reeksen: [], heen: null, terug: null, bus: {} };
    uit.get(r.kind_id).push(nieuw);
    return nieuw;
  };
  for (const r of reeksen.results ?? []) {
    ploegen.set(`${r.kind_id}|${r.team_guid}`, r.ploeg);
    if (r.weekdag) moment(r).reeksen.push(r);
  }
  // Enkel van een ploeg waar het kind nog in speelt.
  for (const g of gewoonten.results ?? []) if (ploegen.has(`${g.kind_id}|${g.team_guid}`) && (g.komt || zoek(g))) moment(g)[g.richting] = rit(g);
  for (const b of bussen.results ?? []) {
    const m = zoek(b);
    if (m) m.bus[b.richting] = b;
  }
  for (const lijst of uit.values()) {
    for (const m of lijst) {
      const nu = m.reeksen.filter((r) => r.van <= vandaag);
      m.uren = [...new Set((nu.length ? nu : m.reeksen.filter((r) => r.van === m.reeksen[0].van)).map((r) => r.begin))].sort();
      m.vanaf = nu.length ? null : m.reeksen[0]?.van ?? null;
      delete m.reeksen;
    }
    lijst.sort((a, b) => a.weekdag - b.weekdag || (a.vanaf ?? '').localeCompare(b.vanaf ?? '') || (a.uren[0] ?? '').localeCompare(b.uren[0] ?? '') || a.ploeg.localeCompare(b.ploeg));
  }
  return uit;
}

/** Wie van deze wedstrijd in het gezin al vervoer heen heeft. Enkel de id's: hoe, weet de ploeg niet. */
export async function geregeldInGezin(db, wedstrijdId) {
  const r = await db
    .prepare(`SELECT g.kind_id FROM gezinsritten g ${OUDER} WHERE g.soort = 'wedstrijd' AND g.activiteit_id = ? AND g.richting = 'heen' AND ${GELDT}`)
    .bind(wedstrijdId)
    .all();
  return (r.results ?? []).map((x) => x.kind_id);
}

/**
 * Wat er geldt, per activiteit en kind: `uit.van(activiteit, kind)` geeft { heen, terug, gewoonte, standaard }.
 * `heen` en `terug` zijn { hoe, ouder_id, ouder, bus? } of null; `bus` enkel bij een training, en enkel wie zelf gaat. `gewoonte` (elke week op deze dag) en
 * `standaard` (elke training) zijn er enkel bij een training en hebben dezelfde vorm, of zijn null.
 *
 * @param {'training'|'wedstrijd'} soort
 * @param {Array<{id, team_guid, seizoen, datum, zaalsleutel}>} activiteiten   `zaalsleutel` enkel bij een training, uit ZAAL_VAN
 */
export async function rittenVan(db, soort, activiteiten, kinderen) {
  const leeg = { van: () => ({ heen: null, terug: null, gewoonte: null, standaard: null }) };
  if (!activiteiten.length || !kinderen.length) return leeg;
  const wie = JSON.stringify(kinderen);
  const [ritten, gewoonten, standaard, bussen] = await Promise.all([
    db.prepare(`SELECT g.activiteit_id, ${VELDEN} FROM gezinsritten g ${OUDER}
                 WHERE g.soort = ?1 AND g.activiteit_id IN (SELECT value FROM json_each(?2)) AND g.kind_id IN (SELECT value FROM json_each(?3)) AND ${GELDT}`)
      .bind(soort, JSON.stringify(activiteiten.map((a) => a.id)), wie).all(),
    soort !== 'training' ? { results: [] } : db.prepare(`SELECT g.team_guid, g.seizoen, g.weekdag, g.zaal, ${VELDEN} FROM gezinsmomenten g ${OUDER}
                 WHERE g.kind_id IN (SELECT value FROM json_each(?1)) AND ${GELDT}`)
      .bind(wie).all(),
    soort !== 'training' ? null : standaardVan(db, kinderen),
    soort !== 'training' ? { results: [] } : db.prepare(`SELECT * FROM gezinsmomentbussen WHERE kind_id IN (SELECT value FROM json_each(?1))`).bind(wie).all(),
  ]);
  const perDag = new Map((ritten.results ?? []).map((r) => [`${r.activiteit_id}|${r.kind_id}|${r.richting}`, rit(r)]));
  const sleutel = (r) => `${r.team_guid}|${r.seizoen}|${r.weekdag}|${r.kind_id}|${r.richting}|${r.zaal}`;
  const altijd = new Map((gewoonten.results ?? []).map((r) => [sleutel(r), rit(r)]));
  const bus = new Map((bussen.results ?? []).map((b) => [sleutel(b), b]));
  return {
    van(a, kind) {
      const hier = (richting) => sleutel({ ...a, zaal: a.zaalsleutel, weekdag: weekdagVan(a.datum), kind_id: kind, richting });
      const perWeek = (richting) => (soort !== 'training' ? null : altijd.get(hier(richting)) ?? null);
      const gewoonte = { heen: perWeek('heen'), terug: perWeek('terug') };
      const vast = standaard?.get(kind) ?? null;
      const geldt = (richting) => {
        const r = perDag.get(`${a.id}|${kind}|${richting}`) ?? gewoonte[richting] ?? vast?.[richting] ?? null;
        if (r?.hoe !== 'zelf') return r?.hoe === 'open' ? null : r;
        const met = bus.get(hier(richting));
        return met ? { ...r, bus: { ...met, sleutel: `${a.id}|${kind}|${richting}` } } : r;
      };
      return { heen: geldt('heen'), terug: geldt('terug'), gewoonte: gewoonte.heen || gewoonte.terug ? gewoonte : null, standaard: vast };
    },
  };
}

/** Is het twee keer hetzelfde? */
export const zelfde = (a, b) => (a?.hoe ?? null) === (b?.hoe ?? null) && (a?.ouder_id ?? null) === (b?.ouder_id ?? null);

/** `sleutel` is waaraan de kaart de live stand herkent. */
export const busTekst = (b) => ({ sleutel: b.sleutel, lijn: b.lijn_publiek, uur: b.uur, halte: b.halte_naam, bestemming: b.bestemming });

/** Voor het scherm: hoe, en van een ouder de roepnaam. */
export const ritTekst = (r, kijker) => (r ? { hoe: r.hoe, wie: r.ouder ? roepnaam(r.ouder) : null, ik: r.ouder_id === kijker && Boolean(r.ouder_id), ...(r.bus ? { bus: busTekst(r.bus) } : {}) } : null);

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
