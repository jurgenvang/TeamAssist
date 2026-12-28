// Alle leden in één bestand: downloaden, aanpassen in een rekenblad, opladen (0.77.0).
//
// Wat een opgeladen bestand doet, beslist lib/ledenbestand.js. Hier staat enkel het
// lezen en wegschrijven. De droogloop en het uitvoeren maken hetzelfde plan, elk op
// de stand van dat moment.

import { csvLezen, csvSchrijven } from '../../lib/csv.js';
import { voerBundelUit } from '../../lib/bundel.js';
import { fout, json } from '../../lib/http.js';
import { brusselDatum } from '../../lib/klok.js';
import { KOLOMMEN, MAX_RIJEN, herkenKolommen, maakLedenplan, maakRijen } from '../../lib/ledenbestand.js';
import { logSchrijf } from '../../lib/logboek.js';
import { berekenWijziging, enigeBeheerder } from '../../lib/persoonwijzigen.js';

const MAX_TEKENS = 2_000_000;

async function stand(db, seizoen) {
  const alle = (sql, ...w) => db.prepare(sql).bind(...w).all().then((r) => r.results ?? []);
  const [personen, ouders, teams, spelers, enige] = await Promise.all([
    alle(
      `SELECT id, voornaam, achternaam, naam_vbl, lid_nr, geboortedatum, email, tel_vast, tel_gsm, straat, nummer, bus,
              postcode, gemeente, actief, is_testpersoon FROM personen ORDER BY achternaam, voornaam, id`
    ),
    alle(`SELECT ouder_id, kind_id FROM ouder_kind`),
    alle(`SELECT guid, naam, naam_kort FROM teams WHERE seizoen = ? ORDER BY naam`, seizoen),
    alle(`SELECT persoon_id, team_guid FROM team_spelers WHERE seizoen = ? AND (bij_bond = 1 OR bron = 'club')`, seizoen),
    enigeBeheerder(db),
  ]);
  return { personen, ouders, teams, spelers, enigeBeheerder: enige };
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
export async function ledenbestandLezen({ db, persoon, request, seizoen }) {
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

  try {
    await voerBundelUit(db, opdrachten(db, plan, nu, seizoen.code));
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
    `INSERT INTO personen (id, ${velden.join(', ')})
     SELECT ${uitJson('id')}, coalesce(${uitJson('voornaam')}, ''), coalesce(${uitJson('achternaam')}, ''), ${velden.slice(2).map(uitJson).join(', ')}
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
