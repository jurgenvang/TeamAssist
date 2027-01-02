// Elke dag nakijken of de bond nog antwoordt zoals de app het verwacht (0.73.0).
//
// Niets van de bond is gedocumenteerd, en wijzigingen worden niet aangekondigd:
// op 24 november 2026 gaf TeamDetailByGuid plots `null`, en dat bleek pas weken
// later. Eén keer per dag wordt daarom elke oproep één keer gedaan. Drie dingen
// kunnen mis zijn:
//   stuk          een veld dat de app leest is weg of onleesbaar, of er komt
//                 `null`. Meteen een bericht;
//   onbereikbaar  geen antwoord. Pas op de tweede dag een bericht: een storing
//                 van een uur is geen nieuws;
//   gewijzigd     er kwam een veld bij, of er verdween een dat de app niet leest.
//                 Eén bericht, daarna is dat de nieuwe vorm.
// Loopt het weer goed, dan volgt ook daarvan een bericht.
//
// Bewaard worden enkel de namen van velden, nooit wat erin staat: de ledenlijst
// gaat over kinderen.

import { pouleUrl } from './standen.js';
import { clubGuid } from './club.js';
import { bondPagina } from './bondlogin.js';
import { isOpenbaar, sitePagina, verslagVoorControle } from './bondverloop.js';
import { vblDatumNaarIso, vblTijdNaarUur } from './datum.js';
import { logSchrijf } from './logboek.js';
import { techniekbeheerders } from './techniek.js';
import { haalVbl, orgDetailUrl, orgLijstUrl, relatiesUrl, sleutelpaden, teamDetailUrl, teamMatchesUrl } from './vbl.js';
import { verwittig } from './verwittigen.js';
import { orgMatchesUrl } from '../officials/sync.js';

const schoon = (s) => String(s ?? '').trim();
const WEDSTRIJD = ['guid', 'tTGUID', 'tTNaam', 'tUGUID', 'tUNaam', 'datumString', 'beginTijd', 'accNaam', 'accGUID', 'gespeeld', 'uitslag', 'wedOff'];
const WEDSTRIJDWAARDEN = {
  datumString: (v) => vblDatumNaarIso(v) !== null,
  beginTijd: (v) => vblTijdNaarUur(v) !== null,
  gespeeld: (v) => v === 'G' || v === 'N',
};

/**
 * Elke oproep die de app doet. `velden`: wat de app leest. `waarden`: hoe zo'n
 * veld eruit moet zien, op het hoogste niveau. `stil`: niet melden als het stuk is.
 */
export const OPROEPEN = [
  { naam: 'OrgDetailByGuid', waarvoor: 'ploegen ophalen', url: ({ club }) => orgDetailUrl(club), velden: ['naam', 'teams', 'teams.guid', 'teams.naam', 'accomms.guid', 'accomms.adres.straat', 'accomms.adres.huisNr', 'accomms.adres.postcode', 'accomms.adres.plaats'] },
  {
    naam: 'RelatiesByOrgGuid', waarvoor: 'spelers en staf ophalen', url: ({ club }) => relatiesUrl(club),
    velden: ['relGuid', 'lidNr', 'naam', 'vnaam', 'gebdat', 'cat', 'orgLMS', 'teams', 'teams.teamGuid', 'teams.info'],
    waarden: { gebdat: (v) => vblDatumNaarIso(v) !== null },
  },
  { naam: 'OrgList', waarvoor: 'de clubs tonen bij Lid bij een andere club', url: () => orgLijstUrl(), velden: ['guid', 'naam', 'plaats'], waarden: { guid: (v) => /^BVBL\d{4}$/.test(v) } },
  { naam: 'TeamMatchesByGuid', waarvoor: 'wedstrijden ophalen', url: ({ ploeg }) => ploeg && teamMatchesUrl(ploeg), velden: WEDSTRIJD, waarden: WEDSTRIJDWAARDEN },
  { naam: 'OrgMatchesByGuid', waarvoor: 'wedstrijden voor de officials ophalen', url: ({ club }) => orgMatchesUrl(club), velden: [...WEDSTRIJD, 'pouleNaam'], waarden: WEDSTRIJDWAARDEN },
  {
    naam: 'PouleByGuid', waarvoor: 'de rangschikking ophalen', url: ({ poule }) => poule && pouleUrl(poule),
    velden: ['naam', 'teams', 'teams.guid', 'teams.naam', 'teams.rangNr', 'teams.wedAant', 'teams.wedPunt', 'teams.wedWinst', 'teams.wedVerloren', 'teams.wedGelijk', 'teams.ptVoor', 'teams.ptTegen'],
  },
  // Geeft sinds 24 november 2026 `null`. De app heeft het niet meer nodig; dat het
  // terug opengaat, is wel nieuws.
  { naam: 'TeamDetailByGuid', waarvoor: 'enkel nog een voorstel voor de clubkleur', url: ({ ploeg }) => ploeg && teamDetailUrl(ploeg), velden: [], stil: true },
  { naam: 'Aanmeldpagina', waarvoor: 'het eigen account van de bond testen', pagina: bondPagina, velden: ['signInName', 'password'] },
  // Het wedstrijdverloop (0.94.0). Enkel wat de bond aan iedereen toont, zonder account.
  { naam: 'Site van de bond', waarvoor: 'het wedstrijdverloop opvragen in naam van een gebruiker', pagina: sitePagina, velden: ['sboAccountToken'] },
  {
    naam: 'DwfVgngByWedGuid', waarvoor: 'het wedstrijdverloop', url: () => null, haal: verslagVoorControle,
    velden: ['GebNis', 'GebNis.GebType', 'GebNis.GebStatus', 'GebNis.Index', 'GebNis.Periode', 'GebNis.Minuut', 'GebNis.TofU', 'GebNis.RelGUID', 'GebNis.RugNr', 'GebNis.Text'],
  },
];

const ouder = (pad) => pad.slice(0, Math.max(0, pad.lastIndexOf('.')));

/**
 * Zuiver: het antwoord naast de vorige vorm leggen.
 *
 * Een lijst kan leeg zijn, en dan zegt ze niets over de velden erin. Een veld is
 * dus pas weg als er op dezelfde plaats wel andere velden staan, en pas nieuw als
 * er op die plaats al eerder velden stonden.
 *
 * @param {string[]} nu       de paden in het antwoord
 * @param {string[]} vroeger  de paden die we kenden, leeg bij de eerste keer
 */
export function vergelijkVorm(nu, vroeger, velden) {
  const hier = new Set(nu);
  const gekend = new Set(vroeger);
  const plaatsenNu = new Set(nu.map(ouder));
  const plaatsenVroeger = new Set(vroeger.map(ouder));
  const weg = [...new Set([...vroeger, ...velden])].filter((p) => !hier.has(p) && plaatsenNu.has(ouder(p)));
  return {
    stuk: weg.filter((p) => velden.includes(p)),
    weg: weg.filter((p) => !velden.includes(p)),
    nieuw: nu.filter((p) => !gekend.has(p) && plaatsenVroeger.has(ouder(p))),
    // Wat deze keer niet te zien was, blijft gekend.
    vorm: [...new Set([...nu, ...vroeger.filter((p) => !weg.includes(p) || velden.includes(p))])].sort(),
  };
}

/** Velden waarvan meer dan de helft van de ingevulde waarden er anders uitziet. */
export function vreemdeWaarden(data, waarden = {}) {
  const rijen = (Array.isArray(data) ? data : [data]).filter(Boolean);
  return Object.entries(waarden).filter(([veld, klopt]) => {
    const vol = rijen.map((r) => r[veld]).filter((v) => schoon(v));
    return vol.filter((v) => !klopt(v)).length * 2 > vol.length;
  }).map(([veld]) => veld);
}

async function kijkNa(oproep, waar, vroeger, fetcher) {
  let paden;
  let data = null;
  try {
    if (oproep.pagina) paden = await oproep.pagina(fetcher);
    else {
      data = oproep.haal ? await oproep.haal(waar.verslagen, fetcher) : await haalVbl(oproep.url(waar), (u, o) => fetcher(u, { ...o, signal: AbortSignal.timeout(20000) }));
      paden = sleutelpaden(data);
    }
  } catch (e) {
    const tekst = String(e?.message ?? e);
    // Er kwam een antwoord, maar geen bruikbaar: dat is een wijziging, geen storing.
    const stuk = e?.soort === 'onverwacht' || /\(null\)|geen JSON|leeg antwoord|status 4(?!29)\d\d/.test(tekst);
    // Nooit de tekst van de bond zelf: die kan namen bevatten.
    const melding = !stuk ? 'geen antwoord' : oproep.pagina ? 'ziet er anders uit' : /status \d+/.exec(tekst)?.[0] ?? (tekst.includes('(null)') ? 'geeft geen gegevens meer (null)' : 'geeft geen bruikbaar antwoord meer');
    return { stand: stuk ? 'stuk' : 'onbereikbaar', melding, vorm: vroeger };
  }
  const v = vergelijkVorm(paden, vroeger, oproep.velden);
  const vreemd = vreemdeWaarden(data, oproep.waarden).filter((veld) => !v.stuk.includes(veld));
  const delen = [
    v.stuk.length && `verdwenen en nodig: ${v.stuk.join(', ')}`,
    vreemd.length && `anders geschreven: ${vreemd.join(', ')}`,
    v.weg.length && `verdwenen, niet gebruikt: ${v.weg.join(', ')}`,
    v.nieuw.length && `nieuw: ${v.nieuw.join(', ')}`,
  ].filter(Boolean);
  const stand = v.stuk.length || vreemd.length ? 'stuk' : delen.length ? 'gewijzigd' : 'ok';
  return { stand, melding: delen.join('; ').slice(0, 500), vorm: v.vorm };
}

/** Is dit nieuws voor de beheerders? Zuiver. */
export function isNieuws(vorige, nu, stil = false) {
  if (nu.stand === 'gewijzigd') return true;
  if (nu.stand === 'ok') return Boolean(vorige?.gemeld);
  if (stil) return false;
  if (nu.stand === 'onbereikbaar') return !vorige?.gemeld && nu.dagen >= 2;
  return !vorige?.gemeld || vorige.stand !== nu.stand || vorige.melding !== nu.melding;
}

const REGEL = {
  ok: () => 'werkt weer zoals voorheen',
  stuk: (n) => `werkt niet meer zoals de app het verwacht: ${n.melding}`,
  onbereikbaar: (n) => `antwoordt al ${n.dagen} dagen niet`,
  gewijzigd: (n) => `is gewijzigd, maar de app kan ermee verder: ${n.melding}`,
};

/** De taak zelf (planner.js, elke dag om 10 uur). */
export async function controleerBond(ctx, fetcher = fetch) {
  const { db, seizoen } = ctx;
  const club = await clubGuid(db);
  const ploeg = await db
    .prepare(`SELECT guid FROM teams WHERE seizoen = ? AND bij_bond = 1 AND guid LIKE 'BVBL%' ORDER BY gevolgd DESC, guid LIMIT 1`)
    .bind(seizoen.code)
    .first('guid');
  const gekend = new Map(((await db.prepare(`SELECT * FROM bond_controles`).all()).results ?? []).map((r) => [r.oproep, r]));

  // Een reeks waarvan we al een stand hadden: een oefenreeks heeft er geen.
  const poule = await db.prepare(`SELECT poule_guid FROM standen WHERE seizoen = ? AND rijen LIKE '%"rang":1,%' ORDER BY poule_guid LIMIT 1`).bind(seizoen.code).first('poule_guid');
  // De laatste gespeelde wedstrijden uit een echte reeks: van een oefenwedstrijd toont de bond niets.
  const verslagen = ((await db
    .prepare(
      `SELECT w.wedstrijd_guid, w.team_guid FROM wedstrijden w
        WHERE w.seizoen = ? AND w.bij_bond = 1 AND w.bron = 'vbl' AND trim(coalesce(w.uitslag, '')) <> '' AND substr(w.team_guid, 9, 3) IN ('HSE', 'DSE')
          AND EXISTS (SELECT 1 FROM standen s WHERE s.poule_guid = substr(w.wedstrijd_guid, 1, length(w.wedstrijd_guid) - 2))
        ORDER BY w.datum DESC, w.begin DESC LIMIT 6`
    )
    .bind(seizoen.code)
    .all()).results ?? []).filter((w) => isOpenbaar(w.team_guid)).map((w) => w.wedstrijd_guid);
  const waar = { club, ploeg, poule, verslagen };
  const uitslagen = await Promise.all(OPROEPEN.filter((o) => o.pagina || (o.haal ? verslagen.length : o.url(waar))).map(async (o) => {
    const vorige = gekend.get(o.naam);
    const nu = await kijkNa(o, waar, JSON.parse(vorige?.vorm ?? '[]'), fetcher);
    nu.dagen = nu.stand === 'onbereikbaar' ? (vorige?.stand === 'onbereikbaar' ? vorige.dagen : 0) + 1 : 0;
    return { o, vorige, nu, nieuws: isNieuws(vorige, nu, o.stil) };
  }));

  const nieuws = uitslagen.filter((u) => u.nieuws);
  if (nieuws.length) {
    const regels = nieuws.map(({ o, nu }) => `- ${o.naam} (${o.waarvoor}) ${REGEL[nu.stand](nu)}.`);
    const erg = nieuws.some(({ nu }) => nu.stand === 'stuk' || nu.stand === 'onbereikbaar');
    await logSchrijf(db, { soort: erg ? 'fout' : 'sync', wat: 'wijziging bij Basketbal Vlaanderen', details: regels.join('\n').slice(0, 1500), afgehandeld: erg ? 0 : 1 });
    const onderwerp = erg ? 'TeamAssist: iets werkt niet meer bij Basketbal Vlaanderen' : 'TeamAssist: wijziging bij Basketbal Vlaanderen';
    for (const id of await techniekbeheerders(db)) {
      await verwittig(ctx, {
        persoon_id: id, onderwerp, soort: 'systeem', kort: onderwerp,
        inhoud: `De dagelijkse controle van de gegevens van Basketbal Vlaanderen vond dit:\n\n${regels.join('\n')}\n\n` +
          (erg ? 'Wat de app al had, blijft staan. Tot dit opgelost is, komt er bij die onderdelen mogelijk niets nieuws bij. Geef dit bericht door aan wie de app onderhoudt.' : 'Je hoeft niets te doen.'),
      }).catch(() => {});
    }
  }

  // Na het bericht: loopt het daar mis, dan komt het morgen opnieuw.
  for (const { o, vorige, nu, nieuws: ja } of uitslagen) {
    const fout = nu.stand === 'stuk' || nu.stand === 'onbereikbaar';
    const gemeld = fout && (ja || o.stil || Boolean(vorige?.gemeld)) ? 1 : 0;
    await db
      .prepare(
        `INSERT INTO bond_controles (oproep, stand, melding, dagen, gemeld, vorm) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (oproep) DO UPDATE SET stand = excluded.stand, melding = excluded.melding, dagen = excluded.dagen,
           gemeld = excluded.gemeld, vorm = excluded.vorm, tijdstip = datetime('now')`
      )
      .bind(o.naam, nu.stand, nu.melding || null, nu.dagen, gemeld, JSON.stringify(nu.vorm))
      .run();
  }
  const tel = (stand) => uitslagen.filter(({ nu }) => nu.stand === stand).map(({ o }) => o.naam);
  const delen = ['stuk', 'onbereikbaar', 'gewijzigd'].map((s) => [s, tel(s)]).filter(([, n]) => n.length).map(([s, n]) => `${s}: ${n.join(', ')}`);
  return { nagekeken: uitslagen.length, gemeld: nieuws.length, wacht: `${tel('ok').length} van ${uitslagen.length} in orde${delen.length ? `; ${delen.join('; ')}` : ''}` };
}
