// Een volledige backup ontsleutelen buiten de app, bijvoorbeeld als de app zelf
// niet meer werkt (0.64.0). Het resultaat bevat persoonsgegevens: bewaar het niet.
//
//   BACKUP_WACHTWOORD=… node tools/ontgrendel-backup.mjs backup.tabackup uit.json

import { readFileSync, writeFileSync } from 'node:fs';
import { leesBestand } from '../public/js/backup.js';

const [, , van, naar] = process.argv;
const wachtwoord = process.env.BACKUP_WACHTWOORD;
if (!van || !naar || !wachtwoord) {
  console.error('gebruik: BACKUP_WACHTWOORD=… node tools/ontgrendel-backup.mjs <backup.tabackup> <uit.json>');
  process.exit(1);
}
try {
  writeFileSync(naar, await leesBestand(new Uint8Array(readFileSync(van)), wachtwoord), { mode: 0o600 });
  console.log(`geschreven: ${naar}`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
