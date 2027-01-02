// Maakt de SQL waarmee een nieuwe club start (S32, 0.85.0).
//
//   node tools/nieuwe-club.mjs --code gent --naam "Basket Gent" --bond BVBL1234 \
//        --seizoen 2026-27 --email voorzitter@example.org --voornaam Ann --achternaam Aerts
//
// Schrijft club-<code>.sql: plakken in de D1-console van de NIEUWE, lege databank.
// De DROP's van schema-kaal.sql gaan eruit: per ongeluk in de databank van een bestaande
// club geplakt, stopt het bij de eerste tabel en gaat er niets verloren.
//
//   node tools/nieuwe-club.mjs --demo
//
// Schrijft club-demo.sql, voor de databank `demo` (S110): enkel de tabellen en de naam van de verzonnen
// club. De rest vult de app zelf, bij het eerste aanmelden en elke nacht.
//
// Er staat een naam en een adres in, dus het hoort niet in de repo (.gitignore).

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { DEMOCLUB } from '../src/demo/gegevens.js';

const wortel = join(dirname(fileURLToPath(import.meta.url)), '..');
const tekst = (w) => `'${String(w).replace(/'/g, "''")}'`;

/** @returns {string[]} wat er niet klopt aan de gegevens */
export function keur({ code, naam, bond, seizoen, email, voornaam, achternaam }) {
  const fouten = [];
  // De code wordt een subdomein, een stuk van een mailadres en een stuk van de naam van een secret.
  if (!/^[a-z][a-z0-9]{1,30}$/.test(code ?? '')) fouten.push('--code: kleine letters en cijfers, bijvoorbeeld gent');
  if (!naam?.trim()) fouten.push('--naam ontbreekt');
  if (!/^BVBL\d{4}$/.test(bond ?? '')) fouten.push('--bond: BVBL en vier cijfers');
  const [, a, b] = /^(20\d\d)-(\d\d)$/.exec(seizoen ?? '') ?? [];
  if (!a || (Number(a) + 1) % 100 !== Number(b)) fouten.push('--seizoen: bijvoorbeeld 2026-27');
  if (!/^[^\s@'"]+@[^\s@'"]+\.[a-z]{2,}$/.test(email ?? '')) fouten.push('--email: het adres van de eerste beheerder, in kleine letters');
  if (!voornaam?.trim() || !achternaam?.trim()) fouten.push('--voornaam en --achternaam van de eerste beheerder ontbreken');
  return fouten;
}

const zonderDrops = (schemaKaal) => schemaKaal.split('\n').filter((regel) => !/^\s*DROP\b/i.test(regel)).join('\n').trimEnd();
const zet = (sleutel, waarde) =>
  `INSERT INTO instellingen (sleutel, waarde) VALUES (${tekst(sleutel)}, ${tekst(waarde)}) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;`;

export const maakDemoSql = (schemaKaal) => [zonderDrops(schemaKaal), '', zet('clubnaam', DEMOCLUB.naam), zet('club_guid', DEMOCLUB.nummer), ''].join('\n');

export function maakSql(schemaKaal, { code, naam, bond, seizoen, email, voornaam, achternaam }) {
  return [
    zonderDrops(schemaKaal),
    '',
    zet('clubnaam', naam.trim()),
    zet('club_guid', bond),
    zet('app_adres', `https://${code}.clubassist.org`),
    // Leeg: dan is de naam van de club de afzender (src/lib/club.js).
    zet('mail_afzender', ''),
    `INSERT INTO seizoenen (code, naam, actief) VALUES (${tekst(seizoen)}, ${tekst(`${seizoen.slice(0, 4)}-20${seizoen.slice(5)}`)}, 1);`,
    `INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p-eerste', ${tekst(voornaam.trim())}, ${tekst(achternaam.trim())}, ${tekst(email)});`,
    `INSERT INTO rollen (persoon_id, rol) VALUES ('p-eerste', 'ADMIN');`,
    '',
  ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const schema = readFileSync(join(wortel, 'schema-kaal.sql'), 'utf8');
  if (process.argv[2] === '--demo') {
    writeFileSync('club-demo.sql', maakDemoSql(schema));
    console.log('club-demo.sql gemaakt. Plak het in de D1-console van de lege databank demo, daarna schema-controle.sql.');
    process.exit(0);
  }
  const opties = {};
  for (let i = 2; i < process.argv.length; i += 2) opties[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
  const fouten = keur(opties);
  if (fouten.length) {
    console.error(fouten.join('\n'));
    process.exit(1);
  }
  const bestand = `club-${opties.code}.sql`;
  writeFileSync(bestand, maakSql(schema, opties));
  console.log(`${bestand} gemaakt. Plak het in de D1-console van de nieuwe databank, daarna schema-controle.sql.`);
}
