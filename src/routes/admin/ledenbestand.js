// Alle leden in één bestand: downloaden, aanpassen in een rekenblad, opladen (0.77.0).
//
// Wat een opgeladen bestand doet, beslist lib/ledenbestand.js. Hier staat enkel het
// lezen en wegschrijven. De droogloop en het uitvoeren maken hetzelfde plan, elk op
// de stand van dat moment.

import { TAAL_VAN_DE_CLUB } from '../../lib/taal.js';
import { csvLezen, csvSchrijven } from '../../lib/csv.js';
import { voerBundelUit } from '../../lib/bundel.js';
import { fout, json, leesJson } from '../../lib/http.js';
import { brusselDatum } from '../../lib/klok.js';
import { KOLOMMEN, MAX_RIJEN, herkenKolommen, maakLedenplan, maakRijen } from '../../lib/ledenbestand.js';
import { logSchrijf } from '../../lib/logboek.js';
import { verwittigBundel } from '../../lib/verwittigen.js';
import { AANPASBAAR, berekenWijziging, enigeBeheerder } from '../../lib/persoonwijzigen.js';

const MAX_TEKENS = 2_000_000;

async function stand(db, seizoen) {
  const alle = (sql, ...w) => db.prepare(sql).bind(...w).all().then((r) => r.results ?? []);
  const [personen, ouders, teams, spelers, oudSpelers, geweigerd, enige] = await Promise.all([
    alle(
      `SELECT id, voornaam, achternaam, naam_vbl, lid_nr, geboortedatum, email, tel_vast, tel_gsm, straat, nummer, bus,
              postcode, gemeente, actief, is_testpersoon, naam_bron, geboortedatum_bron FROM personen ORDER BY achternaam, voornaam, id`
    ),
    alle(`SELECT ouder_id, kind_id FROM ouder_kind`),
    alle(`SELECT guid, naam, naam_kort FROM teams WHERE seizoen = ? ORDER BY naam`, seizoen),
    alle(`SELECT persoon_id, team_guid FROM team_spelers WHERE seizoen = ? AND (bij_bond = 1 OR bron = 'club')`, seizoen),
    // Wie er al een rij heeft, maar niet meer in de ploeg zit: enkel voor het terugdraaien.
    alle(`SELECT persoon_id, team_guid FROM team_spelers WHERE seizoen = ? AND bij_bond = 0 AND bron <> 'club'`, seizoen),
    alle(`SELECT persoon_id, waarde FROM contactbewijzen WHERE soort = 'email' AND stand = 'nee'`),
    enigeBeheerder(db),
  ]);
  return { personen, ouders, teams, spelers, oudSpelers, geweigerd, enigeBeheerder: enige };
}

/** GET /api/admin/ledenbestand */
export async function ledenbestandMaken({ db, persoon, seizoen }) {
  const rijen = maakRijen(await stand(db, seizoen.code));
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'ledenbestand gedownload', details: `${rijen.length} personen` });
  // Puntkomma's en een BOM: zo opent een Belgische Excel het meteen in kolommen, met de accenten juist.
  return new Response(`\uFEFF${csvSchrijven(rijen, KOLOMMEN.map((k) => ({ sleutel: k, label: k })), ';')}`, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="ledenbestand.csv"',
      'cache-control': 'no-store',
    },
  });
}

/** POST /api/admin/ledenbestand?uitvoeren=1, met de tekst van het bestand */
export async function ledenbestandLezen(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const uitvoeren = new URL(request.url).searchParams.get('uitvoeren') === '1';
  const tekst = await request.text();
  if (tekst.length > MAX_TEKENS) return fout(413, 'dat bestand is te groot');
  const rijen = csvLezen(tekst);
  if (!rijen.length) return fout(400, 'er staan geen leden in dat bestand');
  if (rijen.length > MAX_RIJEN) return fout(400, `hoogstens ${MAX_RIJEN} rijen per bestand`);
  const kolommen = [...herkenKolommen(Object.keys(rijen[0])).naar.values()];
  if (!kolommen.includes('id') && !(kolommen.includes('voornaam') && kolommen.includes('achternaam'))) {
    return fout(400, 'dat lijkt geen ledenbestand: op de eerste rij moeten de kolomnamen staan, met voornaam en achternaam');
  }

  const nu = await stand(db, seizoen.code);
  const plan = maakLedenplan(rijen, nu, { vandaag: brusselDatum(), nieuwId: () => `p-${crypto.randomUUID()}` });
  const antwoord = {
    droogloop: !uitvoeren,
    ongewijzigd: plan.ongewijzigd,
    onbekend: plan.onbekend,
    nieuw: plan.nieuw.map(({ id, naam }) => ({ naam, ploegen: plan.ploegen.filter((p) => p.persoon_id === id).map((p) => p.ploeg) })),
    wijzigen: plan.wijzigen.map(({ id, naam, verschil, ander_adres }) => ({ id, naam, verschil, ander_adres })),
    ouders: plan.ouders.map(({ kind, email, nieuw }) => ({ kind, email, nieuw })),
    ploegen: plan.ploegen.map(({ naam, ploeg }) => ({ naam, ploeg })),
    overgeslagen: plan.overgeslagen,
  };
  if (!uitvoeren) return json(antwoord);

  // Naar het oude adres, dus voor het wegschrijven (0.96.0): zo gaan ze in één bundel, en ook wie er geen
  // bericht van verwachtte, weet het.
  const opId = new Map(nu.personen.map((p) => [p.id, p]));
  const anderAdres = plan.wijzigen.filter((w) => opId.get(w.id).email && berekenWijziging(opId.get(w.id), w.velden).gewijzigd.some(([veld]) => veld === 'email'));
  if (anderAdres.length) {
    await verwittigBundel(ctx, anderAdres.map((w) => ({
      persoon_id: w.id, onderwerp: 'Je e-mailadres is gewijzigd', kort: 'Je e-mailadres is gewijzigd',
      inhoud: 'De club wijzigde je adres. Aanmelden met dit adres kan niet meer.\n\nVroeg jij dit niet? Laat het meteen weten aan de club.',
    })), { soort: 'systeem' }).catch(() => null);
  }

  const terug = JSON.stringify(vorigeStand(plan, nu, seizoen.code));
  // Een rij in D1 is hoogstens 2 MB. Zo'n groot bestand is er niet; anders is het enkel niet terug te draaien.
  const terugTeDraaien = terug.length < 1_500_000;
  try {
    await voerBundelUit(db, [
      ...(terugTeDraaien ? [db.prepare(`INSERT INTO ledenbestand_invoer (door, wijziging) VALUES (?, ?)`).bind(persoon.id, terug)] : []),
      ...opdrachten(db, plan, nu, seizoen.code),
    ]);
  } catch (e) {
    if (!String(e.message).toLowerCase().includes('constraint')) throw e;
    return fout(409, 'intussen is er iets veranderd bij de leden. Kijk het bestand opnieuw na');
  }
  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'ledenbestand opgeladen',
    details: `${plan.nieuw.length} nieuw, ${plan.wijzigen.length} aangepast, ${plan.ouders.length} ouderkoppelingen, ${plan.ploegen.length} in een ploeg, ${plan.overgeslagen.length} overgeslagen`,
  });
  return json(antwoord);
}

// --- Terugdraaien (C38, 0.88.0) ----------------------------------------------

const BRON = Object.fromEntries(Object.entries(AANPASBAAR).filter(([, v]) => v.bron).map(([k, v]) => [k, v.bron]));

/** Wat er stond en wat ervoor in de plaats komt: genoeg om het terug te zetten. */
function vorigeStand(plan, nu, seizoen) {
  const opId = new Map(nu.personen.map((p) => [p.id, p]));
  const inPloeg = new Set(nu.oudSpelers.map((s) => `${s.persoon_id}|${s.team_guid}`));
  return {
    seizoen,
    nieuw: [...plan.nieuw.map((p) => p.id), ...plan.ouders.filter((o) => o.nieuw).map((o) => o.ouder_id)],
    gewijzigd: plan.wijzigen.map((w) => ({
      id: w.id,
      velden: berekenWijziging(opId.get(w.id), w.velden).gewijzigd.map(([veld, werd]) => ({
        veld, was: opId.get(w.id)[veld] ?? null, werd: veld === 'voornaam' ? werd ?? '' : werd, bron: BRON[veld] ? opId.get(w.id)[BRON[veld]] : undefined,
      })),
    })),
    ouders: plan.ouders.map(({ ouder_id, kind_id }) => [ouder_id, kind_id]),
    ploegen: plan.ploegen.map(({ persoon_id, team_guid }) => [persoon_id, team_guid, inPloeg.has(`${persoon_id}|${team_guid}`) ? 1 : 0]),
  };
}

const laatsteInvoer = (db) =>
  db.prepare(
    `SELECT i.id, i.tijdstip, i.wijziging, i.terug_op, trim(coalesce(p.voornaam, '') || ' ' || coalesce(p.achternaam, '')) AS door
       FROM ledenbestand_invoer i LEFT JOIN personen p ON p.id = i.door WHERE i.terug_op IS NULL ORDER BY i.id DESC LIMIT 1`
  ).first();

/** GET /api/admin/ledenbestand/laatste: het laatste opgeladen bestand dat nog terug kan. */
export async function ledenbestandLaatste({ db }) {
  const i = await laatsteInvoer(db);
  if (!i) return json({ laatste: null });
  const w = JSON.parse(i.wijziging);
  return json({ laatste: { id: i.id, tijdstip: i.tijdstip, door: i.door, nieuw: w.nieuw.length, gewijzigd: w.gewijzigd.length, ouders: w.ouders.length, ploegen: w.ploegen.length } });
}

/**
 * POST /api/admin/ledenbestand/terug  { id }
 *
 * Een veld gaat enkel terug als er nog staat wat het bestand invulde: wat iemand daarna
 * zelf verbeterde, blijft. Nieuwe personen worden niet gewist maar op te verwijderen gezet.
 */
export async function ledenbestandTerug({ db, persoon, request }) {
  const i = await laatsteInvoer(db);
  if (!i || i.id !== Number((await leesJson(request))?.id)) return fout(409, 'enkel het laatste opgeladen bestand kan terug, en hoogstens dertig dagen lang');
  const w = JSON.parse(i.wijziging);
  const uit = [];
  for (const p of w.gewijzigd) {
    for (const v of p.velden) {
      const bron = v.bron ? `, ${BRON[v.veld]} = '${v.bron === 'club' ? 'club' : v.bron === 'vbl' ? 'vbl' : 'afgeleid'}'` : '';
      if (!Object.hasOwn(AANPASBAAR, v.veld)) continue;
      uit.push(db.prepare(`UPDATE OR IGNORE personen SET ${v.veld} = ?1${bron}, gewijzigd = datetime('now') WHERE id = ?2 AND ${v.veld} IS ?3`).bind(v.was ?? (v.veld === 'voornaam' ? '' : null), p.id, v.werd));
    }
  }
  const metJson = (rijen, sql, ...rest) => rijen.length && uit.push(db.prepare(sql).bind(JSON.stringify(rijen), ...rest));
  metJson(w.ouders, `DELETE FROM ouder_kind WHERE EXISTS (SELECT 1 FROM json_each(?1) j WHERE j.value ->> 0 = ouder_id AND j.value ->> 1 = kind_id)`);
  metJson(w.ploegen.filter((p) => !p[2]), `DELETE FROM team_spelers WHERE seizoen = ?2 AND bron = 'club' AND EXISTS (SELECT 1 FROM json_each(?1) j WHERE j.value ->> 0 = persoon_id AND j.value ->> 1 = team_guid)`, w.seizoen);
  metJson(w.ploegen.filter((p) => p[2]), `UPDATE team_spelers SET bron = 'vbl' WHERE seizoen = ?2 AND bij_bond = 0 AND EXISTS (SELECT 1 FROM json_each(?1) j WHERE j.value ->> 0 = persoon_id AND j.value ->> 1 = team_guid)`, w.seizoen);
  metJson(w.nieuw.filter((id) => id !== persoon.id), `UPDATE personen SET actief = 0, inactief_sinds = datetime('now'), gewijzigd = datetime('now') WHERE actief = 1 AND id IN (SELECT value FROM json_each(?1))`);
  uit.push(db.prepare(`UPDATE ledenbestand_invoer SET terug_op = datetime('now'), wijziging = '{}' WHERE id = ?`).bind(i.id));
  await voerBundelUit(db, uit);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'opgeladen ledenbestand teruggedraaid', details: `${w.gewijzigd.length} aangepast, ${w.nieuw.length} nieuw, ${w.ouders.length} ouderkoppelingen, ${w.ploegen.length} in een ploeg` });
  return json({ ok: true });
}

/** Nieuwe rijen gaan als JSON in één opdracht; een wijziging raakt enkel de velden die veranderen. */
function opdrachten(db, plan, nu, seizoen) {
  const uit = [];
  const velden = ['voornaam', 'achternaam', 'geboortedatum', 'email', 'tel_gsm', 'tel_vast', 'straat', 'nummer', 'bus', 'postcode', 'gemeente', 'lid_nr'];
  const nieuw = [
    ...plan.nieuw.map((p) => ({ id: p.id, ...p.velden })),
    ...plan.ouders.filter((o) => o.nieuw).map((o) => ({ id: o.ouder_id, email: o.email })),
  ];
  const alsJson = (rijen, sql, ...w) => rijen.length && uit.push(db.prepare(sql).bind(JSON.stringify(rijen), ...w));
  const uitJson = (v) => `j.value ->> '$.${v}'`;

  alsJson(
    nieuw,
    `INSERT INTO personen (id, ${velden.join(', ')}, taal)
     SELECT ${uitJson('id')}, coalesce(${uitJson('voornaam')}, ''), coalesce(${uitJson('achternaam')}, ''), ${velden.slice(2).map(uitJson).join(', ')}, ${TAAL_VAN_DE_CLUB}
       FROM json_each(?1) AS j`
  );
  const opId = new Map(nu.personen.map((p) => [p.id, p]));
  for (const w of plan.wijzigen) {
    const { gewijzigd, bronnen } = berekenWijziging(opId.get(w.id), w.velden);
    const zet = [...gewijzigd.map(([v]) => `${v} = ?`), ...bronnen.map((b) => `${b} = 'club'`), `gewijzigd = datetime('now')`];
    // `voornaam` mag niet leeg zijn in de tabel; leegmaken is er een lege tekst.
    const waarden = gewijzigd.map(([v, x]) => (v === 'voornaam' ? x ?? '' : x));
    uit.push(db.prepare(`UPDATE personen SET ${zet.join(', ')} WHERE id = ?`).bind(...waarden, w.id));
  }
  alsJson(
    plan.ouders,
    `INSERT INTO ouder_kind (ouder_id, kind_id) SELECT ${uitJson('ouder_id')}, ${uitJson('kind_id')} FROM json_each(?1) AS j WHERE true ON CONFLICT DO NOTHING`
  );
  // Wie de bond niet meer in de ploeg heeft en hier wel staat, wordt een speler van de club.
  alsJson(
    plan.ploegen,
    `INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond)
     SELECT ${uitJson('persoon_id')}, ${uitJson('team_guid')}, ?2, 'club', 0 FROM json_each(?1) AS j WHERE true
     ON CONFLICT (persoon_id, team_guid, seizoen) DO UPDATE SET bron = 'club' WHERE bij_bond = 0`,
    seizoen
  );
  return uit;
}
