// Voert de taken uit die takenVoorUur() aanwijst.
//
// Elke run komt in
// taak_runs, en twee opeenvolgende mislukkingen geven een onafgehandelde
// logboekregel. Een automatische synchronisatie is bewust dezelfde functie
// als een handmatige (wedstrijdenSync, teamsSync, ledenSync, vakantiesSync,
// feestdagenSync) — geen tweede kopie van die logica, enkel een andere
// aanroeper. Dat betekent ook dat een automatische wedstrijdwijziging
// dezelfde weg naar verwittig() aflegt als een handmatige (sinds 0.18.0):
// een echt bericht vertrekt zodra bericht_modus dat toelaat, zonder dat een
// beheerder ernaar hoefde te klikken.

import { modulesUit, taakLoopt } from './modules.js';
import { logSchrijf } from './logboek.js';
import { alarmeerBijHerhaling } from './taakalarm.js';
import { actiefSeizoen } from './seizoen.js';
import { teamsSync } from '../routes/admin/teams.js';
import { ledenSync } from '../routes/admin/leden.js';
import { wedstrijdenSync } from '../routes/admin/wedstrijden.js';
import { officialsSync } from '../officials/sync-route.js';
import { vakantiesSync, feestdagenSync } from '../routes/admin/periodes.js';
import { woensdagOm14, woensdagTerugval, avondcontrole } from '../officials/woensdaglijst.js';
import { herinner, weekoverzicht } from '../officials/herinneringen.js';
import { herinnerAanSeizoen } from './seizoenalarm.js';
import { herinnerOpgave } from './opgaveherinnering.js';
import { herinnerBlijven } from './blijven.js';
import { synchroniseerVolgClubs } from '../officials/regio.js';
import { synchroniseerBond } from '../officials/bond.js';
import { controleerBond } from './bondcontrole.js';
import { verwittigPloegen } from '../officials/ploegtekort.js';
import { instellingLezen } from '../routes/admin/instellingen.js';
import { verstuurWachtrij } from './maildienst.js';
import { json } from './http.js';
import { nachtbackup } from './nachtbackup.js';
import { wisAccounts } from './accountswissen.js';
import { zoekReistijden } from './reistijd.js';
import { haalStanden } from './standen.js';
import { meldBotsingen } from './zaalgebruik.js';
import { werkAfwezighedenBij } from './afwezigheid.js';
import { kuisLogboekOp, kuisTaakRunsOp, kuisBerichtenOp, kuisRedenenOp, kuisWachtrijOp, kuisSessiesOp, kuisBondaccountsOp, kuisInvoerOp, verwijderInactievePersonenOp } from './opkuis.js';

const OFFICIALS_AUTOMATISCH = [
  'woensdagregel', 'woensdag-terugval', 'avondcontrole', 'herinnering-avond', 'herinnering-ochtend', 'weekoverzicht',
  'ploegen-woensdag', 'ploegen-donderdag',
];

// wie = null: het systeem, niet een aangemelde persoon (schema.sql, logboek.wie).
const SYSTEEM_PERSOON = { id: null };

function verzoek() {
  return new Request('https://systeem/taak?uitvoeren=1', { method: 'POST' });
}

/**
 * Een enkele reden om een 400 niet als mislukking te behandelen: nog geen
 * enkele gevolgde ploeg. Dat is voor een verse installatie een normale
 * beginstand, geen storing — twee keer na elkaar 'niets gevolgd' hoeft
 * niemand te alarmeren.
 */
function isLegeUitgangspositie(status, body) {
  // Idem voor de officials (0.33.0): nog geen enkele ploeg met officials.
  return status === 400 && typeof body?.fout === 'string' &&
    (body.fout.includes('gevolgde ploeg') || body.fout.includes('ploeg met officials'));
}

/**
 * wedstrijdenSync vangt een mislukking per ploeg intern op (zodat één
 * ploeg met een probleem de andere niet blokkeert) en geeft toch status 200
 * terug, met de mislukte ploeg gemarkeerd in het antwoord zelf
 * (`ploegen: [{ status: 'fout', ... }]`). Enkel op HTTP-status controleren
 * zou zo'n mislukking dus nooit opmerken.
 */
function heeftMislukteploeg(body) {
  return Array.isArray(body?.ploegen) && body.ploegen.some((p) => p?.status === 'fout');
}

/** Waarom het mislukte. Een taak die meer dan één ding ophaalt, geeft een lijst: tot 0.98.6 bleef de melding dan leeg. */
function redenVan(body) {
  if (body?.fout) return body.fout;
  const lijst = Array.isArray(body?.fouten) ? body.fouten : [];
  return lijst.map((f) => (typeof f === 'string' ? f : JSON.stringify(f))).join('; ').slice(0, 500) || 'geen reden bekend';
}

async function voerTaakUit(db, env, taaknaam, fn) {
  let uitslag;
  try {
    const res = await fn();
    const body = await res.json().catch(() => null);
    if (res.status === 200 && body?.wacht) {
      uitslag = { ok: true, melding: body.wacht };
    } else if (res.status === 200 && !heeftMislukteploeg(body)) {
      uitslag = { ok: true, melding: JSON.stringify(body ?? {}).slice(0, 500) };
    } else if (isLegeUitgangspositie(res.status, body)) {
      uitslag = { ok: true, melding: 'niets gevolgd, niets te doen' };
    } else if (res.status === 200) {
      const mislukt = body.ploegen.filter((p) => p.status === 'fout');
      uitslag = { ok: false, melding: `${mislukt.length} ploeg(en) mislukt: ${[...new Set(mislukt.map((p) => p.melding))].join('; ')}` };
    } else {
      uitslag = { ok: false, melding: `status ${res.status}: ${redenVan(body)}` };
    }
  } catch (e) {
    uitslag = { ok: false, melding: String(e?.message || e) };
  }

  return registreerUitslag(db, env, taaknaam, uitslag);
}

/**
 * Voor de opkuisfuncties (opkuis.js): geen Response-object, gewoon een
 * functie die het aantal geraakte rijen teruggeeft. Zelfde registratie als
 * hierboven, andere vorm van aanroep.
 */
async function voerOpkuisFunctieUit(db, env, taaknaam, fn) {
  let uitslag;
  try {
    const aantal = await fn(db);
    uitslag = { ok: true, melding: `${aantal} rij(en)` };
  } catch (e) {
    uitslag = { ok: false, melding: String(e?.message || e) };
  }
  return registreerUitslag(db, env, taaknaam, uitslag);
}

async function registreerUitslag(db, env, taaknaam, uitslag) {
  await db
    .prepare(`INSERT INTO taak_runs (taak, geeindigd, status, melding) VALUES (?, datetime('now'), ?, ?)`)
    .bind(taaknaam, uitslag.ok ? 'ok' : 'fout', uitslag.melding)
    .run();

  if (!uitslag.ok) {
    const vorige = await db
      .prepare(`SELECT status FROM taak_runs WHERE taak = ? ORDER BY id DESC LIMIT 2`)
      .bind(taaknaam)
      .all();
    const rijen = vorige.results ?? [];
    const tweeKeerFout = rijen.length >= 2 && rijen.every((r) => r.status === 'fout');

    await logSchrijf(db, {
      soort: 'taak',
      wat: tweeKeerFout ? `${taaknaam} twee keer na elkaar mislukt` : `${taaknaam} mislukt`,
      details: uitslag.melding,
      afgehandeld: tweeKeerFout ? 0 : 1,
    });
    // Sinds 0.30.1 ook een bericht aan de beheerders, niet enkel het logboek.
    await alarmeerBijHerhaling({ db, env }, taaknaam, uitslag.melding);
  }

  return uitslag;
}

/**
 * Wat bij een module hoort die uit staat, loopt niet (0.84.0).
 *
 * @param {string[]} gepland uit takenVoorUur() — 'wedstrijden', 'teams', 'leden', 'periodes', 'opkuis'
 *
 */
export async function voerGeplandeTakenUit(gepland, db, env) {
  if (!gepland.length) return;
  const uit = await modulesUit(db);
  const taken = gepland.filter((t) => taakLoopt(t, uit));

  // Opruiming hangt niet af van een actief seizoen — dit loopt ook door
  // vóór een club haar eerste seizoen heeft ingesteld.
  if (taken.includes('opkuis')) {
    await voerOpkuisFunctieUit(db, env, 'opkuis-logboek', kuisLogboekOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-taak_runs', kuisTaakRunsOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-berichten', kuisBerichtenOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-redenen', (d) => kuisRedenenOp(d));
    await voerOpkuisFunctieUit(db, env, 'opkuis-wachtrij', kuisWachtrijOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-sessies', kuisSessiesOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-invoer', kuisInvoerOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-bondaccounts', kuisBondaccountsOp);
    await voerOpkuisFunctieUit(db, env, 'opkuis-personen', verwijderInactievePersonenOp);
  }

  // Ook los van een seizoen. Staat vooraan: wat al wacht, gaat voor op wat dit
  // uur nog bijkomt.
  if (taken.includes('mails')) await voerTaakUit(db, env, 'mails', async () => json(await verstuurWachtrij({ db, env })));

  // Zonder opslag of sleutel is er niets te doen, en dan hoort er ook geen regel in de lijst.
  if (taken.includes('accounts') && env.SUPABASE_SECRET_KEY) await voerTaakUit(db, env, 'accounts', async () => json(await wisAccounts({ db, env })));
  if (taken.includes('nachtbackup') && env.NACHTBACKUP) await voerTaakUit(db, env, 'nachtbackup', async () => json(await nachtbackup({ db, env })));

  const overige = taken.filter((t) => !['opkuis', 'mails', 'accounts', 'nachtbackup'].includes(t));
  if (!overige.length) return;

  const seizoen = await actiefSeizoen(db);
  if (!seizoen) return; // geen actief seizoen: nog niets om te synchroniseren

  const ctx = { db, env, persoon: SYSTEEM_PERSOON, seizoen, request: verzoek() };

  for (const taak of overige) {
    if (taak === 'wedstrijden') await voerTaakUit(db, env, 'wedstrijden-sync', () => wedstrijdenSync(ctx));
    if (taak === 'officials') await voerTaakUit(db, env, 'officials-sync', () => officialsSync(ctx));
    if (taak === 'afwezigheden') await voerTaakUit(db, env, 'afwezigheden', async () => json(await werkAfwezighedenBij(db)));
    if (taak === 'standen') {
      await voerTaakUit(db, env, 'standen', async () => {
        const r = await haalStanden(ctx);
        return json(r, r.fouten.length && !r.opgehaald ? 502 : 200);
      });
    }
    if (taak === 'botsingen') await voerTaakUit(db, env, 'botsingen', async () => json(await meldBotsingen(ctx)));
    if (taak === 'reistijden') await voerTaakUit(db, env, 'reistijden', async () => json(await zoekReistijden(ctx)));
    if (taak === 'teams') await voerTaakUit(db, env, 'teams-sync', () => teamsSync(ctx));
    if (taak === 'leden') await voerTaakUit(db, env, 'leden-sync', () => ledenSync(ctx));
    // De automatische taken van de officials staan uit tot de overstap van
    // YOAssist (instelling officials_automatisch): zolang YOAssist live is,
    // komt de woensdaglijst daar binnen (hier zou elke woensdag een vals
    // alarm vertrekken), en stuurt YOAssist zelf de herinneringen.
    if (OFFICIALS_AUTOMATISCH.includes(taak) && (await instellingLezen(db, 'officials_automatisch', '0')) === '1') {
      if (taak === 'woensdagregel') await voerTaakUit(db, env, 'woensdagregel', async () => json(await woensdagOm14(ctx)));
      if (taak === 'woensdag-terugval') {
        await voerTaakUit(db, env, 'woensdag-terugval', async () => json(await woensdagTerugval(ctx)));
      }
      if (taak === 'avondcontrole') await voerTaakUit(db, env, 'avondcontrole', async () => json(await avondcontrole(ctx)));
      if (taak === 'herinnering-avond' || taak === 'herinnering-ochtend') {
        const avond = taak === 'herinnering-avond';
        await voerTaakUit(db, env, taak, async () => json(await herinner(ctx, { avond })));
      }
      if (taak === 'weekoverzicht') await voerTaakUit(db, env, 'weekoverzicht', async () => json(await weekoverzicht(ctx)));
      if (taak === 'ploegen-woensdag' || taak === 'ploegen-donderdag') {
        const ronde = taak === 'ploegen-woensdag' ? 'woensdag' : 'donderdag';
        await voerTaakUit(db, env, taak, async () => json(await verwittigPloegen(ctx, ronde)));
      }
    }
    // Los van officials_automatisch: dit gaat over de ploegen, en staat per
    // ploeg aan of uit.
    if (taak === 'herinnering-opgave') {
      await voerTaakUit(db, env, 'herinnering-opgave', async () => json(await herinnerOpgave(ctx)));
    }
    if (taak === 'herinnering-blijven') await voerTaakUit(db, env, 'herinnering-blijven', async () => json(await herinnerBlijven(ctx)));
    if (taak === 'seizoen') await voerTaakUit(db, env, 'seizoen', async () => json(await herinnerAanSeizoen(ctx)));
    // Regio leest enkel bij de bond en verstuurt niets: geen afscherming nodig.
    if (taak === 'regio') {
      await voerTaakUit(db, env, 'regio-sync', async () => {
        const r = await synchroniseerVolgClubs(db);
        return json(r, r.fouten.length && !r.gevonden ? 502 : 200);
      });
    }
    // Idem voor de aanduidingen van de bond.
    if (taak === 'bond') {
      await voerTaakUit(db, env, 'bond-sync', async () => {
        const r = await synchroniseerBond(db);
        return json(r, r.fouten.length && !r.opgehaald ? 502 : 200);
      });
    }
    if (taak === 'bondcontrole') await voerTaakUit(db, env, 'bondcontrole', async () => json(await controleerBond(ctx)));
    if (taak === 'periodes') {
      await voerTaakUit(db, env, 'vakanties-sync', () => vakantiesSync(ctx));
      await voerTaakUit(db, env, 'feestdagen-sync', () => feestdagenSync(ctx));
    }
  }
}
