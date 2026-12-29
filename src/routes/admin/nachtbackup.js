// De nachtelijke backup beheren (S25, 0.88.0). Alles vraagt de rol BACKUP naast die van
// beheerder, zoals de volledige backup: er zitten persoonsgegevens in.

import { meldClubbeheerders } from '../../officials/ontvangers.js';
import { fout, json, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { bewaarSleutel, leesPubliek, maakVerder, nachten, PUBLIEK, standVan, stukLezen, vinger } from '../../lib/nachtbackup.js';
import { instellingLezen } from './instellingen.js';

const met = (doe) => async (ctx) => {
  if (!ctx.rechten.mag('systeem.beheren')) return fout(403, 'dat kan enkel een beheerder met de rol BACKUP');
  return doe(ctx);
};

/** GET /api/admin/backup/nacht */
export const nachtTonen = met(async ({ db, env }) => {
  if (!env.NACHTBACKUP) return json({ opslag: false });
  const spki = await instellingLezen(db, PUBLIEK, '');
  const stand = await standVan(db);
  // Een nacht zonder `inhoud` is halverwege blijven steken. Enkel die van vandaag kan nog bezig zijn.
  const dagen = await Promise.all((await nachten(env)).map(async (dag) => ({
    dag, klaar: Boolean(await env.NACHTBACKUP.head(`${env.CLUB?.code ?? 'club'}/${dag}/inhoud`)), bezig: stand?.dag === dag && !stand.klaar,
  })));
  return json({ opslag: true, kenmerk: spki ? await vinger(spki) : null, dagen });
});

/** POST /api/admin/backup/nacht/sleutel  { publiek } */
export const nachtSleutel = met(async (ctx) => {
  const { db, persoon, request } = ctx;
  const { publiek } = (await leesJson(request)) ?? {};
  if (typeof publiek !== 'string' || publiek.length > 2000 || !(await leesPubliek(publiek))) return fout(400, 'dat is geen goede sleutel');
  const kenmerk = await vinger(publiek);
  if (!(await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'nieuwe sleutel voor de nachtelijke backup', details: kenmerk }))) return fout(503, 'dat lukt nu even niet');
  await bewaarSleutel(db, publiek);
  // Wie het bestand bij deze sleutel heeft, kan elke volgende nacht lezen (0.96.0).
  await meldClubbeheerders(ctx, {
    onderwerp: 'Nieuwe sleutel voor de nachtelijke backup', kort: 'Nieuwe sleutel voor de nachtelijke backup',
    inhoud: `${`${persoon.voornaam} ${persoon.achternaam}`.trim()} stelde een nieuwe sleutel in voor de nachtelijke backup (kenmerk ${kenmerk}). Wie het sleutelbestand heeft, kan vanaf nu elke nachtelijke backup lezen, met alle persoonsgegevens van de club.\n\nWas dat niet de bedoeling? Stel dan zelf een nieuwe sleutel in bij Configuratie, Backup.`,
  });
  return json({ kenmerk });
});

/** POST /api/admin/backup/nacht/nu  { begin }: nu maken, in stukken. De app roept op tot `klaar`. */
export const nachtNu = met(async (ctx) => {
  const { begin } = (await leesJson(ctx.request)) ?? {};
  const uit = await maakVerder(ctx, { opnieuw: begin === true });
  if (uit.wacht) return fout(409, uit.wacht);
  if (uit.klaar) await logSchrijf(ctx.db, { soort: 'beheer', wie: ctx.persoon.id, wat: 'nachtelijke backup met de hand gemaakt', details: `${uit.delen} stukken` });
  return json(uit);
});

/** GET /api/admin/backup/nacht/stuk?dag=&deel=: versleuteld, zoals het er staat. */
export const nachtStuk = met(async ({ db, env, persoon, request }) => {
  const vraag = new URL(request.url).searchParams;
  const dag = vraag.get('dag') ?? '';
  const deel = vraag.get('deel') ?? '';
  if (!env.NACHTBACKUP || !/^\d{4}-\d{2}-\d{2}$/.test(dag) || !/^(inhoud|\d{4}-[a-z_]+)$/.test(deel)) return fout(400, 'dat stuk bestaat niet');
  if (deel === 'inhoud' && !(await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'nachtelijke backup geopend', details: dag }))) return fout(503, 'dat lukt nu even niet');
  const o = await stukLezen(env, dag, deel);
  if (!o) return fout(404, 'dat stuk staat er niet');
  return new Response(o.body, { headers: { 'content-type': 'application/octet-stream' } });
});
