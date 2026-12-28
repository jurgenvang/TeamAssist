// De platformbeheerder laten meekijken (S32, 0.86.0): enkel een clubbeheerder beslist.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { TERMIJNEN, meekijkstand, zetMeekijken } from '../../lib/meekijken.js';

async function stand({ db, env }) {
  if (!env?.PLATFORM) return { platform: false };
  const nu = await meekijkstand(db);
  return { platform: true, termijnen: TERMIJNEN, tot: nu?.meekijken_tot ?? null, door: nu ? `${nu.voornaam} ${nu.achternaam}`.trim() : null };
}

/** GET /api/admin/meekijken */
export const meekijkenTonen = async (ctx) => json(await stand(ctx));

/** POST /api/admin/meekijken { dagen }  0: meteen stoppen */
export async function meekijkenZetten(ctx) {
  const { db, env, persoon, rechten, request } = ctx;
  if (!env?.PLATFORM) return fout(400, 'er is geen platformbeheerder');
  // Meekijken toont wat deze persoon ziet. Een IT-beheerder ziet geen leden en kan dus ook niemand binnenlaten.
  if (!rechten.rollen.includes('ADMIN')) return fout(403, 'enkel een clubbeheerder kan dat toestaan');
  const dagen = (await leesJson(request))?.dagen;
  if (dagen !== 0 && !TERMIJNEN.includes(dagen)) return fout(400, `kies ${TERMIJNEN.join(', ')} dagen, of 0 om te stoppen`);
  await zetMeekijken(db, persoon.id, dagen);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: dagen ? 'platformbeheerder mag meekijken' : 'platformbeheerder mag niet meer meekijken', details: dagen ? `${dagen} dag${dagen === 1 ? '' : 'en'}` : null });
  return json(await stand(ctx));
}
