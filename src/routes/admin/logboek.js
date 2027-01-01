// Het logboek en de geplande taken bekijken (0.48.0, uit YOAssist 0.11).
//
// De Worker schreef altijd al naar `logboek` en `taak_runs`, maar enkel wie de
// D1-console opende, zag het. Zo bleef ook een alarm dat niemand bereikte
// onzichtbaar.
//
// Een geslaagde ping staat bewust niet in het logboek zelf: 24 regels per dag
// verdringen wat aandacht vraagt. Elke run staat wel in `taak_runs`, en die
// komen hier apart bovenaan.

import { modulesUit, runHoortStilTeZijn } from '../../lib/modules.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { HARTSLAG, OUDE_PING } from '../../lib/hartslag.js';
import { zonderAdressen } from '../../lib/techniek.js';

export const SOORTEN = ['beheer', 'sync', 'officials', 'taak', 'fout', 'aanmelding'];
const LIMIET = 200;
const RUNS_PER_TAAK = 24;
// De hartslag loopt elk uur. Blijft die uren weg, dan draait de cron zelf niet, en
// dus geen enkele taak: dat geeft nergens een mislukte run.
const STIL_UREN = 3;
// Deze lopen elke dag, met of zonder resultaat. Staat er langer niets, dan is
// de taak onderweg afgebroken voor ze zelf iets kon noteren: de wedstrijden
// voor de officials lagen zo in december 2026 stil zonder dat het ergens
// opviel (0.60.1). Taken met een schakelaar, of een vaste weekdag, horen hier
// niet bij.
const DAGELIJKS = ['wedstrijden-sync', 'officials-sync', 'teams-sync', 'leden-sync', 'regio-sync', 'bond-sync', 'opkuis-logboek'];
const DAGELIJKS_STIL_UREN = 30;

// Wie geen personen mag beheren (de IT-beheerder, 0.75.0), ziet enkel deze
// soorten: de andere gaan over wat iemand deed.
const TECHNISCH = ['sync', 'taak', 'fout'];
// Een foutregel kan een naam of een persoonlijk onderwerp noemen. Enkel van deze
// weten we dat ze dat niet doen; een nieuwe soort fout blijft dus dicht tot
// iemand ze hier bijzet.
const FOUT_ZONDER_NAAM = /^(onverwachte fout op |token geweigerd$|aanmeldlink niet verstuurd$|meldingen aanzetten mislukt$|openen duurde lang$|Face ID instellen mislukt$|melding geweigerd door de pushdienst$|aanmelden bij Basketbal Vlaanderen mislukt$|wijziging bij Basketbal Vlaanderen$|vbl-diagnose mislukt$|gewijzigde wedstrijden melden mislukt$|Mijn club: volgers verwittigen mislukt$|officials: (ophalen mislukt|synchronisatie afgebroken)$|.+ ophalen mislukt$|.+: beheerders verwittigen mislukt$)/;

const zietNamen = (rechten) => rechten.mag('personen.beheren');
/** Welke soorten iemand mag zien; ook voor de teller bij Beheer (S58). */
export const soortenVoor = (rechten) => (zietNamen(rechten) ? SOORTEN : TECHNISCH);

/** De details van een regel voor wie geen namen mag zien, of null als dat niet zeker is. */
function technischeDetails(r) {
  if (r.soort !== 'fout' || FOUT_ZONDER_NAAM.test(r.wat)) return zonderAdressen(r.details);
  // 'adres: onderwerp — wat er misging': enkel dat laatste, dat van de maildienst komt.
  if (r.wat === 'bericht versturen mislukt' && r.details?.includes(' — ')) return zonderAdressen(r.details.split(' — ').at(-1));
  return null;
}

/**
 * De melding van een taak zonder de lijsten erin. Een ophaling bewaart haar hele
 * antwoord, soms met namen van leden; het scherm gebruikt enkel de getallen vooraan.
 */
function enkelGetallen(melding) {
  if (!melding?.startsWith('{')) return zonderAdressen(melding);
  const vooraan = melding.slice(1).split(/[[{]/)[0];
  return JSON.stringify(Object.fromEntries([...vooraan.matchAll(/"(\w+)":(\d+)(?=[,}])/g)].map(([, k, n]) => [k, Number(n)])));
}

const isGeheel = (n) => Number.isInteger(n) && n > 0;

/** GET /api/admin/logboek?soort=&dagen=&open=1&zoek= — nieuwste eerst. */
export async function logboekTonen({ db, request, rechten }) {
  const namen = zietNamen(rechten);
  const soorten = soortenVoor(rechten);
  const vraag = new URL(request.url).searchParams;
  const soort = vraag.get('soort') || null;
  if (soort && !soorten.includes(soort)) return fout(400, 'onbekende soort');
  const dagen = Math.min(Math.max(Math.trunc(Number(vraag.get('dagen'))) || 30, 1), 400);
  const open = vraag.get('open') === '1';
  const zoek = (vraag.get('zoek') ?? '').trim().slice(0, 100);
  const sinds = `-${dagen} days`;

  const waar = [`l.soort IN (${soorten.map(() => '?').join(', ')})`];
  const waarden = [...soorten];
  // Wat openstaat, blijft zichtbaar tot iemand het afvinkt, ook buiten de
  // gekozen periode: anders verdwijnt een vergeten probleem vanzelf.
  if (open) waar.push('l.afgehandeld = 0');
  else { waar.push(`l.tijdstip >= datetime('now', ?)`); waarden.push(sinds); }
  if (soort) { waar.push('l.soort = ?'); waarden.push(soort); }
  if (zoek) {
    // Een % of _ in de zoekterm is tekst, geen jokerteken.
    const patroon = `%${zoek.replace(/[\\%_]/g, '\\$&')}%`;
    // Zoeken in wat iemand niet mag lezen, zou het toch verklappen.
    const velden = ['l.wat', ...(namen ? ['l.details', `p.voornaam || ' ' || p.achternaam`] : []), 't.naam', 't.naam_kort', 'w.tegenstander'];
    waar.push(`(${velden.map((v) => `${v} LIKE ? ESCAPE '\\'`).join(' OR ')})`);
    waarden.push(...velden.map(() => patroon));
  }

  // Een gewijzigde wedstrijd staat in het logboek met haar GUID. De ploegen
  // komen er hier bij, zoals de wedstrijd nu is. Een wedstrijd tussen twee
  // eigen ploegen staat er twee keer; één ervan volstaat.
  const [regels, tellers] = await Promise.all([
    db.prepare(
      `SELECT l.id, l.tijdstip, l.soort, l.wat, l.details, l.afgehandeld,
              p.voornaam, p.achternaam, l.wie,
              w.datum, w.thuis, w.tegenstander, coalesce(t.naam_kort, t.naam) AS ploeg
         FROM logboek l
         LEFT JOIN personen p ON p.id = l.wie
         LEFT JOIN wedstrijden w ON w.id = (
           SELECT min(x.id) FROM wedstrijden x WHERE x.wedstrijd_guid = CASE
             WHEN l.wat LIKE 'wedstrijd gewijzigd: %' THEN substr(l.wat, 22)
             WHEN l.wat LIKE 'forfait: %' THEN substr(l.wat, 10)
             WHEN l.wat LIKE 'gaat niet door: %' OR l.wat LIKE 'gaat toch door: %' THEN substr(l.wat, 17) END)
         LEFT JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
        WHERE ${waar.join(' AND ')}
        ORDER BY l.id DESC LIMIT ${LIMIET + 1}`
    ).bind(...waarden).all(),
    // Los van de filters: zo blijft zichtbaar wat er in de andere soorten zit.
    // In twee keer geteld, elk met een eigen index: samen liep het door het hele logboek (M20).
    db.prepare(
      `SELECT soort, sum(aantal) AS aantal, sum(open) AS open FROM (
         SELECT soort, count(*) AS aantal, 0 AS open FROM logboek WHERE tijdstip >= datetime('now', ?) GROUP BY soort
         UNION ALL SELECT soort, 0, count(*) FROM logboek WHERE afgehandeld = 0 GROUP BY soort)
        WHERE soort IN (${soorten.map(() => '?').join(', ')}) GROUP BY soort`
    ).bind(sinds, ...soorten).all(),
  ]);

  const rijen = regels.results ?? [];
  return json({
    dagen,
    meer: rijen.length > LIMIET,
    tellers: Object.fromEntries((tellers.results ?? []).map((t) => [t.soort, { aantal: t.aantal, open: t.open }])),
    regels: rijen.slice(0, LIMIET).map((r) => ({
      id: r.id,
      tijdstip: r.tijdstip,
      soort: r.soort,
      wat: r.wat,
      details: namen ? r.details : technischeDetails(r),
      open: !r.afgehandeld,
      // Wie intussen verwijderd is, laat enkel zijn id achter.
      wie: r.wie && !namen ? 'iemand van de club' : r.wie ? (r.voornaam ? `${r.voornaam} ${r.achternaam}` : 'verwijderde persoon') : null,
      wedstrijd: r.ploeg ? { datum: r.datum, thuis: Boolean(r.thuis), ploeg: r.ploeg, tegenstander: r.tegenstander } : null,
    })),
  });
}

/** POST /api/admin/logboek/afvinken  { id, open? } — of open: true, om een vergissing terug te draaien. */
export async function logboekAfvinken({ db, request, rechten }) {
  const body = await leesJson(request);
  if (!isGeheel(body?.id)) return fout(400, 'id ontbreekt');
  const soorten = soortenVoor(rechten);
  const r = await db
    .prepare(`UPDATE logboek SET afgehandeld = ? WHERE id = ? AND soort IN (${soorten.map(() => '?').join(', ')})`)
    .bind(body.open === true ? 0 : 1, body.id, ...soorten)
    .run();
  if (!r.meta?.changes) return fout(404, 'die regel bestaat niet');
  return json({ id: body.id, open: body.open === true });
}

/**
 * POST /api/admin/logboek/alles-afvinken  { tot, soort? }
 *
 * `tot` is de nieuwste regel die op het scherm stond: wat er intussen bijkwam,
 * heeft niemand gezien en blijft dus open.
 */
export async function logboekAllesAfvinken({ db, request, persoon, rechten }) {
  const body = await leesJson(request);
  if (!isGeheel(body?.tot)) return fout(400, 'tot ontbreekt');
  const soorten = soortenVoor(rechten);
  if (body.soort && !soorten.includes(body.soort)) return fout(400, 'onbekende soort');
  const kies = body.soort ? [body.soort] : soorten;
  const r = await db
    .prepare(`UPDATE logboek SET afgehandeld = 1 WHERE afgehandeld = 0 AND id <= ? AND soort IN (${kies.map(() => '?').join(', ')})`)
    .bind(body.tot, ...kies)
    .run();
  const aantal = r.meta?.changes ?? 0;
  if (aantal) {
    await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'logboek: alles afgevinkt', details: `${aantal} ${aantal === 1 ? 'regel' : 'regels'}${body.soort ? ` (${body.soort})` : ''}` });
  }
  return json({ aantal });
}

/** GET /api/admin/taken — elke geplande taak met haar laatste runs. */
export async function takenTonen({ db, rechten, nu = new Date() }) {
  const namen = zietNamen(rechten);
  const [runs, sinds, stil] = await Promise.all([
    db.prepare(
      `SELECT taak, tijdstip, status, melding FROM (
         SELECT id, taak, coalesce(geeindigd, gestart) AS tijdstip, status, melding,
                row_number() OVER (PARTITION BY taak ORDER BY id DESC) AS nr
           FROM taak_runs WHERE taak <> '${OUDE_PING}')
        WHERE nr <= ${RUNS_PER_TAAK} ORDER BY taak, id DESC`
    ).all(),
    // De eerste mislukking na de laatste geslaagde run, niet de laatste.
    db.prepare(
      `SELECT r.taak, min(coalesce(r.geeindigd, r.gestart)) AS sinds, count(*) AS aantal
         FROM taak_runs r
        WHERE r.status = 'fout' AND r.taak <> '${OUDE_PING}'
          AND r.id > coalesce((SELECT max(o.id) FROM taak_runs o WHERE o.taak = r.taak AND o.status = 'ok'), 0)
        GROUP BY r.taak`
    ).all(),
    db.prepare(
      `SELECT count(*) AS runs, sum(coalesce(geeindigd, gestart) >= datetime('now', ?)) AS recent FROM taak_runs WHERE taak = ?`
    ).bind(`-${STIL_UREN} hours`, HARTSLAG).first(),
  ]);

  const uit = await modulesUit(db);
  const taken = new Map();
  for (const r of runs.results ?? []) {
    if (!taken.has(r.taak)) {
      const oud = nu - Date.parse(`${r.tijdstip.replace(' ', 'T')}Z`) > DAGELIJKS_STIL_UREN * 3600000;
      taken.set(r.taak, { taak: r.taak, mislukt: null, stil: oud && DAGELIJKS.includes(r.taak) && !runHoortStilTeZijn(r.taak, uit), runs: [] });
    }
    taken.get(r.taak).runs.push({ tijdstip: r.tijdstip, status: r.status, melding: namen ? r.melding : enkelGetallen(r.melding) });
  }
  for (const m of sinds.results ?? []) taken.get(m.taak).mislukt = { sinds: m.sinds, aantal: m.aantal };
  // Wat mislukt of stilligt eerst, dan de hartslag, dan op naam.
  const rang = (t) => (t.mislukt || t.stil ? 0 : t.taak === HARTSLAG ? 1 : 2);
  return json({
    stil: stil.runs > 0 && !stil.recent,
    taken: [...taken.values()].sort((a, b) => rang(a) - rang(b) || a.taak.localeCompare(b.taak)),
  });
}
