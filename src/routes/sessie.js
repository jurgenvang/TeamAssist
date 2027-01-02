// Aanmelden, aangemeld blijven en afmelden (M19, 0.96.0). Zie src/lib/sessies.js.
//
// Deze routes zijn publiek: ze zijn de aanmelding zelf.

import { json, fout, leesJson } from '../lib/http.js';
import { logBegrensd } from '../lib/logboek.js';
import { gebruikCode, gebruikLink } from '../lib/aanmeldcodes.js';
import { keurAanmelding, maakUitdaging } from '../lib/passkeys.js';
import { gsmTekst } from '../lib/gsm.js';
import { geefPogingTerug, keurGsmcode, neemGsmcode, wieMetGsm } from '../lib/gsmcodes.js';
import { VIA_GSM, eigenHerkomst, leesSessie, maakSessie, sessieCookie, stopSessie } from '../lib/sessies.js';
import { OUDE_COOKIE_WEG, zetOver } from '../lib/overzetten.js';
import { isPlatformbeheerder } from '../platform/platform.js';

const VREEMD = () => fout(403, 'dat kan enkel vanuit de app zelf');

/** Met de cookies erbij. Elke cookie is een eigen kop; in een gewoon object overschrijft de ene de andere. */
function metCookies(antwoord, ...cookies) {
  for (const c of cookies.filter(Boolean)) antwoord.headers.append('set-cookie', c);
  return antwoord;
}

/**
 * POST /api/sessie/start  { code, pogingen } of { link, pogingen, bevestigd? }
 *
 * Eén antwoord voor alles wat niet lukt: verkeerd, te laat, op, of nooit verstuurd omdat het
 * adres niet gekend is. Een verschil zou zeggen wie er lid is.
 */
export async function sessieStarten({ db, env, request }) {
  if (!eigenHerkomst(request)) return VREEMD();
  const body = (await leesJson(request)) ?? {};
  if (body.sms === true) return metSms({ db, request }, body);
  const uit = body.link
    ? await gebruikLink(db, { link: body.link, pogingen: body.pogingen, bevestigd: body.bevestigd === true })
    : await gebruikCode(db, { code: body.code, pogingen: body.pogingen, doel: 'aanmelden' });
  if (!uit) {
    await logBegrensd(db, { soort: 'aanmelding', wat: 'foute of te oude code of link' });
    return fout(401, 'die code of link is niet meer geldig');
  }
  if (uit.vraag) return json({ bevestig: uit.email });

  // Nu pas: tussen het vragen en het gebruiken kan iemand geen lid meer zijn.
  const persoon = await db.prepare(`SELECT id FROM personen WHERE email = ? AND actief = 1`).bind(uit.email).first();
  if (!persoon && !(await isPlatformbeheerder(env, uit.email))) return fout(401, 'die code of link is niet meer geldig');
  // Was hier al iemand aangemeld, dan is die sessie voorbij.
  await stopSessie(db, request);
  return metCookies(json({ ok: true }), sessieCookie(await maakSessie(db, { email: uit.email, persoon, request })), OUDE_COOKIE_WEG);
}

/**
 * Met een code per sms (S123, 0.108.0): { sms: true, code, pogingen, wie? }. Delen volwassenen een
 * nummer, dan komt eerst de vraag wie het is (`kies`), en daarna hetzelfde verzoek met `wie`.
 */
async function metSms({ db, request }, body) {
  const code = await keurGsmcode(db, { code: body.code, pogingen: body.pogingen, doel: 'aanmelden' });
  const nee = async () => {
    await logBegrensd(db, { soort: 'aanmelding', wat: 'foute of te oude code of link' });
    return fout(401, 'die code of link is niet meer geldig');
  };
  if (!code) return nee();
  // Nu pas kijken wie het is: intussen kan iemand beheerder geworden zijn, of een ander nummer hebben.
  const { mensen, kiezen } = await wieMetGsm(db, code.gsm);
  if (kiezen && body.wie === undefined && mensen.length) {
    await geefPogingTerug(db, code.id);
    return json({ kies: mensen.map((m) => ({ id: m.id, naam: `${m.voornaam} ${m.achternaam}`.trim() })) });
  }
  const persoon = kiezen ? mensen.find((m) => m.id === body.wie) : mensen[0];
  if (!persoon || !(await neemGsmcode(db, code.id))) return nee();
  // Stond het nog anders geschreven, dan nu in de vaste vorm: daarop vergelijkt elk verzoek.
  await db.prepare(`UPDATE personen SET tel_gsm = ? WHERE id = ?`).bind(gsmTekst(code.gsm), persoon.id).run();
  await stopSessie(db, request);
  return metCookies(json({ ok: true }), sessieCookie(await maakSessie(db, { email: `${VIA_GSM}${code.gsm}`, persoon: { id: persoon.id }, request })), OUDE_COOKIE_WEG);
}

/** POST /api/sessie/uitdaging — het getal dat het toestel ondertekent, bij Face ID of een vingerafdruk (C61, 0.98.0). */
export async function sessieUitdaging({ db, request }) {
  if (!eigenHerkomst(request)) return VREEMD();
  const uitdaging = await maakUitdaging(db);
  return uitdaging ? json({ uitdaging, plaats: new URL(request.url).hostname }) : fout(429, 'even te druk; probeer het over een paar minuten opnieuw');
}

/** POST /api/sessie/sleutel  { id, client, auth, handtekening } — aanmelden met Face ID of een vingerafdruk. */
export async function sessieMetSleutel({ db, request }) {
  if (!eigenHerkomst(request)) return VREEMD();
  const uit = await keurAanmelding(db, request, (await leesJson(request)) ?? {});
  // `onbekend` verklapt niets: het nummer van een sleutel kent enkel het toestel waar hij op staat.
  if (uit?.onbekend) return fout(401, 'deze sleutel is hier niet meer gekend', { onbekend: true });
  if (!uit) {
    await logBegrensd(db, { soort: 'aanmelding', wat: 'aanmelden met Face ID of vingerafdruk geweigerd' });
    return fout(401, 'dat klopt niet, of het duurde te lang');
  }
  await stopSessie(db, request);
  return metCookies(json({ ok: true }), sessieCookie(await maakSessie(db, { email: uit.email, persoon: uit.persoon, request, id: uit.sessieId })), OUDE_COOKIE_WEG);
}

/**
 * POST /api/sessie/vernieuw — ben ik aangemeld?
 *
 * Zet ook de sessie van 0.95.2 en vroeger om, zodat niemand door de overstap opnieuw moet
 * aanmelden. `access_token` staat er voor een app die nog in die oude versie openstaat: ze stuurt
 * het mee, en hier leest niemand het.
 */
export async function sessieVernieuwen({ db, env, request }) {
  if (!eigenHerkomst(request)) return VREEMD();
  const sessie = await leesSessie(db, request);
  if (sessie) return metCookies(json({ ok: true, access_token: 'cookie' }), sessie.koekje);
  const oud = await zetOver({ db, env, request });
  if (oud.soort === 'storing') return fout(503, 'het aanmeldsysteem is even niet bereikbaar');
  if (oud.soort !== 'ok') return metCookies(fout(401, 'niet aangemeld'), oud.soort === 'ongeldig' && OUDE_COOKIE_WEG);
  return metCookies(json({ ok: true, access_token: 'cookie' }), sessieCookie(await maakSessie(db, { ...oud, request })), OUDE_COOKIE_WEG);
}

/** POST /api/sessie/stop — afmelden, enkel op dit toestel. */
export async function sessieStoppen({ db, request }) {
  if (!eigenHerkomst(request)) return VREEMD();
  await stopSessie(db, request);
  return metCookies(json({ ok: true }), sessieCookie(null), OUDE_COOKIE_WEG);
}
