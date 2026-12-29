// Documenten en contactpersonen van de club zelf (S82, 0.97.0).

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { CONTACTEN, DOCUMENTEN, HOOGSTENS, keurContact, keurDocument, leesLijst, opVolgorde } from '../lib/clubinfo.js';

const SOORTEN = {
  document: { sleutel: DOCUMENTEN, keur: keurDocument, vol: 'er staan al twintig documenten: haal er eerst een weg' },
  contact: { sleutel: CONTACTEN, keur: keurContact, vol: 'er staan al tien contactpersonen: haal er eerst een weg' },
};

const alles = async (db) => {
  const [documenten, contacten] = await Promise.all([leesLijst(db, DOCUMENTEN), leesLijst(db, CONTACTEN)]);
  return { documenten, contacten: opVolgorde(contacten) };
};

/** GET /api/clubinfo — voor elk lid. Wat enkel voor de begeleiding is, komt bij een ander niet mee. */
export async function clubinfoTonen({ db, rechten }) {
  const { documenten, contacten } = await alles(db);
  const begeleiding = rechten.mag('systeem.beheren') || rechten.ploegenMet('team.spelers.bekijken').length > 0;
  return json({
    documenten: documenten.filter((d) => d.voor !== 'begeleiding' || begeleiding),
    contacten,
  });
}

/** GET /api/admin/clubinfo */
export async function clubinfoBeheer({ db }) {
  return json(await alles(db));
}

const bewaar = (db, sleutel, lijst) => db
  .prepare(
    `INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?)
     ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`
  )
  .bind(sleutel, JSON.stringify(lijst))
  .run();

/** POST /api/admin/clubinfo {soort, id?, …velden}: zonder id erbij, met id gewijzigd. */
export async function clubinfoBewaren({ db, request, persoon }) {
  const body = await leesJson(request);
  const soort = Object.hasOwn(SOORTEN, body?.soort ?? '') ? SOORTEN[body.soort] : null;
  if (!soort) return fout(400, 'soort moet document of contact zijn');
  const velden = soort.keur(body);
  if (velden.fout) return fout(400, velden.fout);
  const lijst = await leesLijst(db, soort.sleutel);
  const plaats = body.id ? lijst.findIndex((x) => x.id === body.id) : -1;
  if (body.id && plaats < 0) return fout(404, 'dat staat er niet meer');
  if (!body.id && lijst.length >= HOOGSTENS[soort.sleutel]) return fout(400, soort.vol);
  const rij = { id: body.id ?? crypto.randomUUID(), ...velden };
  if (plaats < 0) lijst.push(rij);
  else lijst[plaats] = rij;
  await bewaar(db, soort.sleutel, lijst);
  // Van een contactpersoon geen naam in het logboek: ook de IT-beheerder leest het.
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `${body.soort} ${plaats < 0 ? 'toegevoegd' : 'gewijzigd'}`, details: body.soort === 'document' ? velden.naam : velden.waarvoor });
  return json({ id: rij.id });
}

/** POST /api/admin/clubinfo/weghalen {soort, id} */
export async function clubinfoWeghalen({ db, request, persoon }) {
  const body = await leesJson(request);
  const soort = Object.hasOwn(SOORTEN, body?.soort ?? '') ? SOORTEN[body.soort] : null;
  if (!soort) return fout(400, 'soort moet document of contact zijn');
  const lijst = await leesLijst(db, soort.sleutel);
  const weg = lijst.find((x) => x.id === body.id);
  if (!weg) return fout(404, 'dat staat er niet meer');
  await bewaar(db, soort.sleutel, lijst.filter((x) => x !== weg));
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `${body.soort} weggehaald`, details: body.soort === 'document' ? weg.naam : weg.waarvoor });
  return json({ weg: true });
}
