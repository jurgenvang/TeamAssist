// Een vraag over de club, een probleem met de app of een idee (S37, 0.89.0).
//
// Twee stromen die nooit door elkaar lopen. Over de club (een training, het lidgeld):
// een bericht aan de clubbeheerders, zoals een vraag over je gegevens. Over de app
// zelf: een rij in `app_meldingen`, met vaste velden zodat gelijke meldingen te
// herkennen zijn. Scherm, versie, toestel en rol vult de app zelf in.
//
// De lijst over de app is ook van buitenaf te lezen, met een eigen sleutel die niets
// anders opent. Van wie een melding komt, gaat daar niet mee, en een adres of
// telefoonnummer in de tekst ook niet.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { zonderAdressen, techniekbeheerders } from '../lib/techniek.js';
import { verwittig } from '../lib/verwittigen.js';
import { clubbeheerders } from '../officials/ontvangers.js';
import { gelijk } from '../officials/extern.js';
import { VERSIE } from '../versie.js';

export const CLUB_LOGREGEL = 'vraag aan de club';
const PER_DAG = 10;
const CLUB_PER_DAG = 5;
export const STATUSSEN = { nieuw: 'nieuw', bekeken: 'bekeken', gepland: 'gepland', klaar: 'klaar', niet: 'doen we niet' };
const PRIORITEITEN = ['must', 'should', 'could', 'wont'];
const OPEN = `status NOT IN ('klaar', 'niet')`;

const schoon = (t, n) => String(t ?? '').trim().slice(0, n + 1);

/** 'iPhone, Safari, op het beginscherm': genoeg om een probleem na te doen, te weinig om iemand te herkennen. */
export function toestelVan(agent, opBeginscherm = false) {
  const a = String(agent ?? '');
  const zoek = (lijst) => lijst.find(([, patroon]) => patroon.test(a))?.[0];
  const soort = zoek([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Macintosh/], ['Linux', /Linux/]]);
  const browser = zoek([['Edge', /Edg/], ['Firefox', /Firefox|FxiOS/], ['Samsung Internet', /SamsungBrowser/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]);
  return [soort ?? 'onbekend toestel', browser, opBeginscherm ? 'op het beginscherm' : null].filter(Boolean).join(', ');
}

/** GET /api/mij/meldingen — wat jij over de app doorgaf, met wat ermee gebeurt. */
export async function meldingenVanMij({ db, persoon }) {
  const r = await db.prepare(`SELECT id, soort, titel, status, antwoord, aangemaakt FROM app_meldingen WHERE persoon_id = ? ORDER BY id DESC LIMIT 50`).bind(persoon.id).all();
  return json({ meldingen: r.results ?? [] });
}

async function vraagOverDeClub(ctx, body) {
  const { db, persoon } = ctx;
  const tekst = schoon(body.uitleg, 1500);
  if (!tekst) return fout(400, 'schrijf eerst je vraag');
  if (tekst.length > 1500) return fout(400, 'hoogstens 1500 tekens');
  const vandaag = await db.prepare(`SELECT count(*) AS n FROM logboek WHERE wie = ? AND wat = ? AND tijdstip > datetime('now', '-1 day')`).bind(persoon.id, CLUB_LOGREGEL).first('n');
  if (vandaag >= CLUB_PER_DAG) return fout(429, 'je stelde vandaag al vijf vragen; de club antwoordt je');
  const naam = `${persoon.voornaam} ${persoon.achternaam}`.trim();
  // Eerst het logboek: daar staat de vraag open tot een beheerder ze afhandelt, ook als een mail niet aankomt.
  if (!(await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: CLUB_LOGREGEL, details: `${naam}: ${tekst}`, afgehandeld: 0 }))) return fout(503, 'dat lukt nu even niet');
  for (const id of await clubbeheerders(db)) {
    try {
      await verwittig(ctx, {
        persoon_id: id, soort: 'systeem', onderwerp: `Vraag van ${naam}`, kort: `Vraag van ${naam}`,
        inhoud: `${naam} vraagt:\n\n${tekst}\n\n${persoon.email ? `Antwoord op ${persoon.email}.\n` : ''}De vraag staat open in het logboek tot je ze afhandelt.`,
        vrij: tekst,
      });
    } catch {
      // De vraag staat in het logboek; een mislukt bericht verandert daar niets aan.
    }
  }
  return json({ ok: true, over: 'club' });
}

/**
 * POST /api/mij/meldingen
 *   { over: 'club', uitleg } of { over: 'app', soort, titel, uitleg, gebeurd?, belang, scherm?, beginscherm? }
 */
export async function meldingMaken(ctx) {
  const { db, persoon, request, rechten } = ctx;
  const body = (await leesJson(request)) ?? {};
  if (body.over === 'club') return vraagOverDeClub(ctx, body);
  if (body.over !== 'app' || !['probleem', 'idee'].includes(body.soort)) return fout(400, 'kies eerst waarover het gaat');
  const titel = schoon(body.titel, 100);
  const uitleg = schoon(body.uitleg, 1500);
  const gebeurd = schoon(body.gebeurd, 1500) || null;
  if (!titel || !uitleg) return fout(400, 'vul de eerste twee velden in');
  if (titel.length > 100 || uitleg.length > 1500 || (gebeurd ?? '').length > 1500) return fout(400, 'dat is te lang');
  if (![1, 2, 3].includes(body.belang)) return fout(400, body.soort === 'idee' ? 'kies hoe nuttig het is' : 'kies hoe erg het is');
  const vandaag = await db.prepare(`SELECT count(*) AS n FROM app_meldingen WHERE persoon_id = ? AND aangemaakt > datetime('now', '-1 day')`).bind(persoon.id).first('n');
  if (vandaag >= PER_DAG) return fout(429, 'je gaf vandaag al tien dingen door; morgen kan het weer');

  await db
    .prepare(`INSERT INTO app_meldingen (soort, titel, uitleg, gebeurd, belang, scherm, versie, toestel, rol, persoon_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(body.soort, titel, uitleg, gebeurd, body.belang, schoon(body.scherm, 59) || null, VERSIE,
      toestelVan(request.headers.get('User-Agent'), body.beginscherm === true), rechten.rollen.join(', ') || null, persoon.id)
    .run();
  // Enkel wie niet verder kan, stoort iemand meteen. De rest wacht in de lijst.
  if (body.soort === 'probleem' && body.belang === 3) {
    for (const id of await techniekbeheerders(db)) {
      try {
        await verwittig(ctx, {
          persoon_id: id, soort: 'systeem', onderwerp: 'Probleem met de app gemeld', kort: `Probleem met de app: ${titel}`,
          inhoud: `Iemand kan niet verder in de app:\n\n${titel}\n\nJe vindt de melding in de app, bij Dagelijks beheer, onder 'Meldingen over de app'.`,
          vrij: titel,
        });
      } catch {
        // De melding staat in de lijst.
      }
    }
  }
  return json({ ok: true, over: 'app' });
}

const VELDEN = 'id, soort, titel, uitleg, gebeurd, belang, scherm, versie, toestel, rol, status, prioriteit, antwoord, aangemaakt';
const lijst = async (db, alles) => (await db.prepare(
  `SELECT ${VELDEN} FROM app_meldingen ${alles ? '' : `WHERE ${OPEN}`} ORDER BY CASE WHEN ${OPEN} THEN 0 ELSE 1 END, id DESC LIMIT 500`
).all()).results ?? [];

/** GET /api/admin/meldingen?alles=1 — zonder van wie ze komen: dat hoeft de techniek niet te weten. */
export async function appMeldingenTonen({ db, request }) {
  return json({ meldingen: await lijst(db, new URL(request.url).searchParams.get('alles') === '1') });
}

/** POST /api/admin/meldingen { id, status, prioriteit, antwoord } — een nieuw antwoord of een einde gaat als bericht naar de melder. */
export async function appMeldingZetten(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const oud = await db.prepare(`SELECT * FROM app_meldingen WHERE id = ?`).bind(body.id ?? 0).first();
  if (!oud) return fout(404, 'die melding bestaat niet');
  const status = body.status ?? oud.status;
  const prioriteit = body.prioriteit === undefined ? oud.prioriteit : body.prioriteit || null;
  const antwoord = body.antwoord === undefined ? oud.antwoord : schoon(body.antwoord, 1000) || null;
  if (!Object.hasOwn(STATUSSEN, status)) return fout(400, 'onbekende status');
  if (prioriteit && !PRIORITEITEN.includes(prioriteit)) return fout(400, 'onbekende prioriteit');
  if ((antwoord ?? '').length > 1000) return fout(400, 'hoogstens 1000 tekens');
  await db.prepare(`UPDATE app_meldingen SET status = ?, prioriteit = ?, antwoord = ?, gewijzigd = datetime('now') WHERE id = ?`).bind(status, prioriteit, antwoord, oud.id).run();

  const nieuwAntwoord = antwoord && antwoord !== oud.antwoord;
  const afgesloten = status !== oud.status && ['klaar', 'niet'].includes(status);
  let verwittigd = false;
  if (oud.persoon_id && oud.persoon_id !== persoon.id && (nieuwAntwoord || afgesloten)) {
    const stand = { klaar: 'Dit is opgelost.', niet: 'Dit doen we niet.', gepland: 'Dit staat op de planning.' }[status] ?? 'We bekijken dit.';
    try {
      verwittigd = Boolean((await verwittig(ctx, {
        persoon_id: oud.persoon_id, soort: 'systeem', onderwerp: 'Over je melding', kort: stand,
        inhoud: `Je gaf door: ${oud.titel}\n\n${stand}${antwoord ? `\n\n${antwoord}` : ''}\n\nBedankt om het te laten weten.`,
        vrij: [oud.titel, antwoord].filter(Boolean).join('\n'),
      }))?.verstuurd);
    } catch {
      // Het antwoord staat ook bij de melding zelf.
    }
  }
  return json({ ok: true, verwittigd });
}

const NUMMER = /\+?\d[\d ./-]{7,}\d/g;
/** Ook geen telefoonnummer. Een datum of een uur is te kort of heeft een ander patroon. */
export const zonderGegevens = (t) => (t == null ? null : zonderAdressen(t).replace(NUMMER, (n) => (n.replace(/\D/g, '').length >= 9 ? '(nummer)' : n)));

/**
 * GET /api/extern/meldingen?alles=1 — Authorization: Bearer <MELDINGEN_SLEUTEL>.
 * Enkel lezen, enkel deze lijst. Zonder ingestelde sleutel is ze voor niemand open.
 */
export async function appMeldingenExtern({ db, env, request }) {
  const header = request.headers.get('Authorization') ?? '';
  const opgegeven = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!env.MELDINGEN_SLEUTEL || !gelijk(opgegeven, env.MELDINGEN_SLEUTEL)) return fout(401, 'ontbrekende of onjuiste sleutel');
  const rijen = await lijst(db, new URL(request.url).searchParams.get('alles') === '1');
  return json({
    versie: VERSIE,
    belang: '1 = klein, 2 = lastig of vaak nuttig, 3 = kan niet verder of zeer nuttig',
    aantal: rijen.length,
    meldingen: rijen.map((m) => ({ ...m, titel: zonderGegevens(m.titel), uitleg: zonderGegevens(m.uitleg), gebeurd: zonderGegevens(m.gebeurd), antwoord: zonderGegevens(m.antwoord) })),
  });
}
