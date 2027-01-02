// Client voor de API van Basketbal Vlaanderen.
//
// Ongedocumenteerd en zonder authenticatie. De veldnamen zijn afgeleid uit
// echte antwoorden; wat er niet in staat, wordt niet verondersteld.
//
// Belangrijk: deze code draait in de Worker en niet in de ontwikkelomgeving.
// Cloudflare kan `vblcb.wisseq.eu` gewoon bereiken, een kantoornetwerk achter
// een proxy vaak niet. Vandaar dat het uitzoeken van de velden via een
// beheerdersroute gebeurt en niet via een script op een laptop.

export const VBL_BASIS = 'https://vblcb.wisseq.eu/VBLCB_WebService/data';

/**
 * Bouwt de URL voor de ploegdetails.
 *
 * De GUID bevat twee spaties (`BVBL1125J16  2`). Die moeten als `%20%20` over
 * de lijn; een `+` wordt door deze server niet als spatie gelezen, en dat is
 * precies de reden waarom een GUID soms een lege of generieke fout opleverde.
 */
export function teamDetailUrl(guid, basis = VBL_BASIS) {
  return `${basis}/TeamDetailByGuid?teamguid=${encodeURIComponent(guid)}`;
}

export function orgDetailUrl(clubGuid, basis = VBL_BASIS) {
  return `${basis}/OrgDetailByGuid?issguid=${encodeURIComponent(clubGuid)}`;
}

/** Alle clubs van de bond, met hun gemeente. Alles staat op bladzijde 1; een volgende is leeg (nagemeten 2 januari 2027). */
export function orgLijstUrl(basis = VBL_BASIS) {
  return `${basis}/OrgList?p=1`;
}

/** Alle leden van de club, met per lid de ploegen waar het in zit. */
export function relatiesUrl(clubGuid, basis = VBL_BASIS) {
  return `${basis}/RelatiesByOrgGuid?orgguid=${encodeURIComponent(clubGuid)}`;
}

/**
 * De spelers en coaches per ploeg, uit de ledenlijst van de club (0.49.0).
 *
 * TeamDetailByGuid gaf dat per ploeg, maar antwoordt sinds 24 november 2026
 * `null` voor elke ploeg, ook van een andere club.
 *
 * De lijst bevat elk lid van de club, ook wie nergens speelt. Enkel wie in een
 * ploeg uit `guids` zit, komt hier nog uit; de rest wordt nergens bewaard.
 *
 * @returns {Map<string, {spelers: Array, staf: Array}>}
 */
export function leesLeden(data, guids) {
  const perPloeg = new Map(guids.map((g) => [g, { spelers: [], staf: [] }]));
  const leden = Array.isArray(data) ? data.filter(Boolean) : [];
  // Zonder één ploeg in de hele lijst is het antwoord veranderd of stuk. Dat
  // mag niet lezen als 'er speelt niemand meer'.
  if (!leden.some((r) => r.teams?.length)) throw new Error('de ledenlijst van de bond vermeldt geen enkele ploeg');
  for (const r of leden) {
    for (const t of r.teams ?? []) {
      const ploeg = perPloeg.get(t.teamGuid);
      const lijst = t.info === 'Speler' ? ploeg?.spelers : t.info === 'Coach' ? ploeg?.staf : null;
      if (!lijst) continue;
      const voornaam = String(r.vnaam ?? '').trim();
      const achternaam = String(r.naam ?? '').trim();
      lijst.push({ relGuid: r.relGuid, lidNr: r.lidNr, naam: `${voornaam} ${achternaam}`.trim(), voornaam, achternaam, sGebDat: r.gebdat });
    }
  }
  return perPloeg;
}

// Hoe iemand aangesloten is, uit `orgLMS`: 'BVBLSL, 01-07-2026'. Zo toont de site van de bond
// het ook (nagekeken op 28 december 2026): SL is Speler, RS R-BAB, en AL gewoon Lid. Een Speler
// kan ook coach of scheidsrechter zijn; een Lid mag nooit als speler in een ploeg staan.
const REGISTRATIE = { BVBLSL: 'speler', BVBLRS: 'r-bab', BVBLAL: 'lid' };

export function leesRegistratie(orgLMS) {
  const m = String(orgLMS ?? '').match(/^(\w{6})[^,;]*[,;]\s*(\d{2})-(\d{2})-(\d{4})/);
  return { soort: REGISTRATIE[m?.[1]] ?? null, sinds: m ? `${m[4]}-${m[3]}-${m[2]}` : null };
}

/**
 * Elk lid van de club, met zijn categorie en de ploegen waar het bij de bond in speelt
 * (S40, 0.90.0). Voor een ploeg zonder spelerslijst; wie niet gekozen wordt, bewaart de app niet.
 */
export function leesAlleLeden(data) {
  const leden = Array.isArray(data) ? data.filter((r) => r?.relGuid) : [];
  if (!leden.length) throw new Error('de ledenlijst van de bond is leeg');
  return leden.map((r) => {
    const voornaam = String(r.vnaam ?? '').trim();
    const achternaam = String(r.naam ?? '').trim();
    return {
      relGuid: r.relGuid, lidNr: r.lidNr, naam: `${voornaam} ${achternaam}`.trim(), voornaam, achternaam, sGebDat: r.gebdat,
      registratie: leesRegistratie(r.orgLMS), cat: String(r.cat ?? '').trim(), ploegen: (r.teams ?? []).filter((t) => t.info === 'Speler').map((t) => t.teamGuid),
    };
  });
}

/**
 * De wedstrijden van één ploeg, thuis én uit — anders dan YOAssist, dat enkel
 * thuiswedstrijden nodig heeft.
 */
export function teamMatchesUrl(guid, basis = VBL_BASIS) {
  return `${basis}/TeamMatchesByGuid?teamguid=${encodeURIComponent(guid)}`;
}

export async function haalVbl(url, fetcher = fetch) {
  const antwoord = await fetcher(url, { headers: { accept: 'application/json' } });
  if (!antwoord.ok) throw new Error(`VBL gaf status ${antwoord.status}`);
  const tekst = await antwoord.text();
  if (!tekst.trim()) throw new Error('VBL gaf een leeg antwoord');
  let data;
  try {
    data = JSON.parse(tekst);
  } catch {
    // Wisseq antwoordt bij een ongeldige GUID met een WCF-foutpagina in XML.
    // Dat is bijna altijd een verkeerde of verouderde GUID, geen storing.
    throw new Error(`VBL gaf geen JSON terug (${tekst.slice(0, 120)})`);
  }
  // Een afgesloten of onbekende opvraging geeft status 200 met `null`.
  if (data === null) throw new Error('VBL gaf geen gegevens terug (null)');
  return data;
}

/**
 * Zoekt ploeg-GUID's in een antwoord zonder op een vaste structuur te rekenen.
 *
 * De veldnamen van OrgDetailByGuid staan nergens beschreven, dus wordt er
 * gezocht op de vorm van de waarde: de club-GUID gevolgd door een categoriecode.
 * Zo blijft dit werken als de bond de structuur ooit wijzigt.
 */
export function zoekPloegGuids(data, clubGuid) {
  const gevonden = new Set();
  const loop = (knoop) => {
    if (Array.isArray(knoop)) return knoop.forEach(loop);
    if (knoop && typeof knoop === 'object') {
      for (const [sleutel, waarde] of Object.entries(knoop)) {
        if (
          sleutel.toLowerCase().endsWith('guid') &&
          typeof waarde === 'string' &&
          waarde.startsWith(clubGuid) &&
          waarde.length > clubGuid.length
        ) {
          gevonden.add(waarde);
        }
        loop(waarde);
      }
    }
  };
  loop(data);
  return [...gevonden].sort();
}

/**
 * Haalt de ploegen uit een clubantwoord: GUID, naam en categorie.
 *
 * Zoekt op de vorm van de GUID en niet op een vast pad, om dezelfde reden als
 * zoekPloegGuids: de structuur van OrgDetailByGuid staat nergens beschreven.
 * De naam wordt meegenomen als hij naast de GUID staat, maar is bijzaak — de
 * categorie komt uit de GUID zelf, want die is stabiel en de naam niet.
 */
export function leesPloegen(data, clubGuid) {
  const perGuid = new Map();

  const loop = (knoop) => {
    if (Array.isArray(knoop)) return knoop.forEach(loop);
    if (!knoop || typeof knoop !== 'object') return;

    for (const [sleutel, waarde] of Object.entries(knoop)) {
      if (
        sleutel.toLowerCase().endsWith('guid') &&
        typeof waarde === 'string' &&
        waarde.startsWith(clubGuid) &&
        waarde.length > clubGuid.length
      ) {
        const naam = typeof knoop.naam === 'string' ? knoop.naam.trim() : null;
        // Een latere vondst met een naam wint van een eerdere zonder: dezelfde
        // GUID komt in het antwoord soms twee keer voor, één keer kaal.
        const bestaand = perGuid.get(waarde);
        if (!bestaand || (!bestaand.naam && naam)) {
          perGuid.set(waarde, { guid: waarde, naam });
        }
      }
      loop(waarde);
    }
  };

  loop(data);
  return [...perGuid.values()].sort((a, b) => a.guid.localeCompare(b.guid));
}

/**
 * Leest wedstrijden uit een TeamMatchesByGuid-antwoord.
 *
 * De veldnamen zijn afgeleid uit YOAssist, dat dezelfde API al gebruikt voor
 * thuiswedstrijden: `guid`, `tTGUID` (thuisploeg), `datumString` (dd-mm-jjjj),
 * `beginTijd` (uu.mm — met een punt, niet een dubbele punt), `accGUID` en
 * `accNaam` (locatie), `wedOff` (aangeduide scheidsrechters). Dat is nooit
 * bevestigd tegen een écht TeamMatchesByGuid-antwoord voor TeamAssist zelf —
 * enkel tegen YOAssist se documentatie. Zie backlog.
 *
 * `guid` van de ploeg zelf bepaalt thuis of uit: staat de ploeg-GUID in
 * `tTGUID`, dan is het een thuiswedstrijd.
 *
 * De uitploeg heet `tUGUID`/`tUNaam` — zo leest YOAssist ze al jaren uit echte
 * antwoorden. Tot 0.30.1 stond hier `uTNaam`, een veld dat niet bestaat: bij
 * elke thuiswedstrijd bleef de tegenstander leeg.
 *
 * Een wedstrijd waarin de ploeg thuis noch uit speelt, valt eruit:
 * TeamMatchesByGuid mengt competities, en zo'n rij zou anders als
 * uitwedstrijd tegen de thuisploeg verschijnen. Ontbreekt `tUGUID`, dan
 * blijft de oude aanname gelden (niet thuis = uit) — liever een wedstrijd te
 * veel dan een echte uitwedstrijd die stil verdwijnt.
 */
export function leesWedstrijden(data, ploegGuid) {
  const records = Array.isArray(data) ? data : [data];
  const zelf = String(ploegGuid ?? '').trim();
  return records
    .filter((w) => w && w.guid)
    .filter((w) => {
      const uit = String(w.tUGUID ?? '').trim();
      return String(w.tTGUID ?? '').trim() === zelf || !uit || uit === zelf;
    })
    .map((w) => ({
      wedstrijd_guid: w.guid,
      thuis: String(w.tTGUID ?? '').trim() === zelf,
      tegenstander:
        String(w.tTGUID ?? '').trim() === zelf ? w.tUNaam?.trim() || null : w.tTNaam?.trim() || null,
      datum_ruw: w.datumString ?? null,
      begin_ruw: w.beginTijd ?? null,
      locatie_tekst: w.accNaam ?? null,
      vbl_acc_guid: w.accGUID ?? null,
      // De club van de thuisploeg: daar staat het adres van de zaal (0.82.0).
      thuisclub: /^BVBL\d{4}/.exec(String(w.tTGUID ?? ''))?.[0] ?? null,
      uitslag: w.uitslag ? String(w.uitslag).trim() : null,
      gespeeld: w.gespeeld === 'G',
      scheidsrechters: Array.isArray(w.wedOff) ? w.wedOff : [],
    }));
}

/**
 * Logo-URL van een club, afgeleid uit het club-GUID.
 *
 * Dit patroon staat niet in de officiële API-documentatie — het is enkel
 * waargenomen op de huidige website van Basketbal Vlaanderen, niet bevestigd
 * als stabiel. Vandaar dat de club deze waarde altijd kan overschrijven; ze
 * wordt nooit dwingend opgelegd.
 */
export function clubLogoUrl(clubGuid, klein = true) {
  const suffix = klein ? '_small' : '';
  return `https://vblapi1.wisseq.eu/vbldataOrgLogo/${clubGuid}${suffix}.jpg`;
}

/**
 * Zoekt shirtkleuren in een OrgDetailByGuid-antwoord.
 *
 * Bevestigd bestaan in een echt antwoord (via /api/admin/vbl-diagnose): de
 * velden `shirtKleur` en `shirtReserve` kwamen voor in TeamDetailByGuid. Niet
 * bevestigd: of ze in OrgDetailByGuid ook op clubniveau voorkomen, en of de
 * waarde een hexkleur is — de bond garandeert dat niet. Vandaar dat dit enkel
 * een *voorstel* oplevert: de aanroeper beslist of de waarde bruikbaar is.
 */
export function zoekShirtkleur(data) {
  const record = Array.isArray(data) ? data[0] : data;
  return {
    shirt_kleur: record?.shirtKleur ?? null,
    shirt_reserve: record?.shirtReserve ?? null,
  };
}

/** Alle sleutelpaden in een antwoord, zodat onbekende velden zichtbaar worden. */
export function sleutelpaden(data, prefix = '', uit = new Set()) {
  if (Array.isArray(data)) {
    for (const item of data) sleutelpaden(item, prefix, uit);
    return [...uit].sort();
  }
  if (data && typeof data === 'object') {
    for (const [sleutel, waarde] of Object.entries(data)) {
      const pad = prefix ? `${prefix}.${sleutel}` : sleutel;
      uit.add(pad);
      sleutelpaden(waarde, pad, uit);
    }
  }
  return [...uit].sort();
}

function tel(waarden) {
  const uit = {};
  for (const w of waarden) {
    const sleutel = w === null || w === undefined ? '(leeg)' : String(w);
    uit[sleutel] = (uit[sleutel] ?? 0) + 1;
  }
  return uit;
}

/**
 * Vat een ploegantwoord samen zonder namen.
 *
 * Bedoeld om de openstaande vragen te beantwoorden — het formaat van sGebDat,
 * de waarden van ma, de codes in tvCaC — zonder daarvoor een ledenlijst van
 * minderjarigen door een scherm te halen.
 */
export function vatPloegSamen(data) {
  const records = Array.isArray(data) ? data : [data];
  const spelers = [];
  const staf = [];
  for (const record of records) {
    if (Array.isArray(record?.spelers)) spelers.push(...record.spelers);
    if (Array.isArray(record?.tvlijst)) staf.push(...record.tvlijst);
  }

  return {
    sleutelpaden: sleutelpaden(data),
    spelers: {
      aantal: spelers.length,
      ma: tel(spelers.map((s) => s.ma)),
      gebdat_voorbeelden: spelers.map((s) => s.sGebDat).filter(Boolean).slice(0, 5),
      aansldat_voorbeelden: spelers.map((s) => s.sAanslDat).filter(Boolean).slice(0, 3),
      met_relguid: spelers.filter((s) => s.relGuid).length,
      met_lidnr: spelers.filter((s) => s.lidNr).length,
    },
    staf: {
      aantal: staf.length,
      tvCaC: tel(staf.map((s) => s.tvCaC)),
      // tvNr is geen volgnummer maar een samengestelde sleutel die het
      // lidnummer bevat (90000J162_900005). Tellen levert dus enkel eenlingen
      // op; een paar voorbeelden zeggen meer.
      tvNr_voorbeelden: staf.map((s) => s.tvNr).filter(Boolean).slice(0, 3),
    },
  };
}
