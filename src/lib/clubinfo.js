// Wat de club zelf toevoegt (S82, 0.97.0): links bij Documenten, en wie je kan aanspreken.
//
// Twee korte lijsten in `instellingen`, als JSON. Geen eigen tabel: het zijn er een
// handvol, ze veranderen hoogstens een paar keer per seizoen, en ze worden altijd
// samen gelezen. De contactpersonen zijn gegevens van mensen: die sleutel staat
// daarom niet in de backup zonder persoonsgegevens (backup.js).

import { instellingLezen } from '../routes/admin/instellingen.js';
import { telefoon } from '../../public/js/contact.js';

export const DOCUMENTEN = 'eigen_documenten';
export const CONTACTEN = 'contactpersonen';
export const HOOGSTENS = { [DOCUMENTEN]: 20, [CONTACTEN]: 10 };

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;
const tekst = (w) => String(w ?? '').trim().replace(/\s+/g, ' ');

/** De lijst zoals ze bewaard is. Iets onleesbaars telt als leeg: dan blijft het scherm werken. */
export async function leesLijst(db, sleutel) {
  try {
    const lijst = JSON.parse((await instellingLezen(db, sleutel)) ?? '[]');
    return Array.isArray(lijst) ? lijst : [];
  } catch {
    return [];
  }
}

function webadres(w) {
  try {
    const u = new URL(w);
    return u.protocol === 'https:' && u.href.length <= 500 ? u.href : null;
  } catch {
    return null;
  }
}

/** Geeft { fout } of de velden zoals ze bewaard worden. */
export function keurDocument(body) {
  const naam = tekst(body?.naam);
  if (naam.length < 2 || naam.length > 80) return { fout: 'geef het document een naam van hoogstens 80 tekens' };
  const url = webadres(tekst(body?.url));
  if (!url) return { fout: 'geef een volledig webadres dat met https:// begint' };
  const uitleg = tekst(body?.uitleg);
  if (uitleg.length > 160) return { fout: 'houd de uitleg op hoogstens 160 tekens' };
  return { naam, url, uitleg, voor: body?.voor === 'begeleiding' ? 'begeleiding' : 'iedereen' };
}

export function keurContact(body) {
  const naam = tekst(body?.naam);
  if (naam.length < 2 || naam.length > 80) return { fout: 'geef een naam van hoogstens 80 tekens' };
  const waarvoor = tekst(body?.waarvoor);
  if (waarvoor.length < 2 || waarvoor.length > 120) return { fout: 'schrijf waarvoor je bij die persoon terechtkan, in hoogstens 120 tekens' };
  const email = tekst(body?.email).toLowerCase();
  if (email && !EMAIL.test(email)) return { fout: 'dat is geen e-mailadres' };
  const nummer = telefoon(body?.telefoon);
  if (nummer?.fout) return { fout: nummer.fout };
  const tel = nummer?.waarde ?? '';
  if (!email && !tel) return { fout: 'geef een telefoonnummer of een e-mailadres' };
  return { naam, waarvoor, email, telefoon: tel, integriteit: body?.integriteit === true };
}

/** Wie vertrouwelijk iets kwijt wil, zoekt niet: dat aanspreekpunt staat altijd eerst. */
export const opVolgorde = (contacten) => [...contacten].sort((a, b) => Number(b.integriteit) - Number(a.integriteit));
