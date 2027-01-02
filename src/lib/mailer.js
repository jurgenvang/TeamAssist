// Mail versturen via Resend.
//
// Wordt enkel aangeroepen door maildienst.js (de daggrens), en die door
// verwittigen.js — dat legt
// bericht_modus, het loggen en het bewaren in `berichten` vast. Deze functie
// doet enkel het versturen zelf, zonder databanktoegang, zodat ze apart en
// zonder netwerk te testen is (met een eigen fetcher meegegeven, zoals overal
// elders in dit project waar een externe dienst wordt aangeroepen).
//
// Sinds 0.93.0 (S63) ook via Cloudflare, als `dienst` 'cloudflare' is en de binding
// MAIL bestaat (wrangler.toml). Dat vraagt het betalende plan van Workers. Lukt het
// daar niet, dan vertrekt dezelfde mail via Resend, zolang die sleutel er is.

/**
 * Het antwoord van Resend. `gebruikt`: hoeveel mails er vandaag al weg zijn, ook wat
 * buiten de app om vertrok. Dat staat er enkel bij op het gratis plan.
 */
async function lees(antwoord) {
  if (!antwoord.ok) {
    const body = await antwoord.text().catch(() => '');
    throw Object.assign(new Error(`Resend gaf status ${antwoord.status}${body ? `: ${body}` : ''}`), { status: antwoord.status });
  }
  return { ...(await antwoord.json()), gebruikt: Number(antwoord.headers?.get('x-resend-daily-quota')) || null };
}

const body = (m) => ({
  from: m.van, to: m.naar, subject: m.onderwerp, text: m.tekst, ...(m.html ? { html: m.html } : {}), ...(m.antwoordAan ? { reply_to: m.antwoordAan } : {}),
});

const resend = async (pad, inhoud, env, fetcher) =>
  lees(await fetcher(`https://api.resend.com/${pad}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(inhoud),
  }));

/** Welke codes van Cloudflare gelijk zijn aan een 429 of een 400 van Resend. De rest is een storing. */
const STATUS = {
  E_RATE_LIMIT_EXCEEDED: 429, E_DAILY_LIMIT_EXCEEDED: 429,
  E_VALIDATION_ERROR: 400, E_RECIPIENT_SUPPRESSED: 400, E_CONTENT_TOO_LARGE: 400,
};
/** Zoveel mails tegelijk naar Cloudflare: er is geen batch, elke mail is een oproep. */
const TEGELIJK = 6;

/** 'Naam <adres>' zoals Cloudflare het wil. */
export function alsAdres(tekst) {
  const m = /^\s*"?([^"<]*?)"?\s*<([^<>\s]+)>\s*$/.exec(String(tekst ?? ''));
  if (!m) return String(tekst ?? '').trim();
  return m[1] ? { name: m[1], email: m[2] } : m[2];
}

async function cloudflare(m, env) {
  try {
    await env.MAIL.send({
      from: alsAdres(m.van), to: m.naar, subject: m.onderwerp, text: m.tekst, ...(m.html ? { html: m.html } : {}), ...(m.antwoordAan ? { replyTo: m.antwoordAan } : {}),
    });
    return null;
  } catch (e) {
    return Object.assign(new Error(`Cloudflare gaf ${e?.code ?? 'een fout'}: ${e?.message ?? ''}`.slice(0, 300)), { status: e instanceof TypeError ? 400 : STATUS[e?.code] ?? 500 });
  }
}

export const viaCloudflare = (dienst, env) => dienst === 'cloudflare' && Boolean(env?.MAIL);

/** In de demo vertrekt niets (S110). Het bericht staat wel bij Mijn berichten, zoals in een echte club. */
const inDemo = (env) => env?.CLUB?.demo === true;

export async function verstuurMail(mail, env, fetcher = fetch, dienst = 'resend') {
  if (inDemo(env)) return { dienst: 'demo' };
  if (viaCloudflare(dienst, env)) {
    const e = await cloudflare(mail, env);
    if (!e) return { dienst: 'cloudflare' };
    // Een adres dat niet deugt, deugt bij Resend ook niet.
    if (!env.RESEND_API_KEY || e.status === 400) throw e;
  }
  return resend('emails', body(mail), env, fetcher);
}

/**
 * Veel mails in één keer, via het batch-endpoint van Resend (honderd per
 * oproep). Voor een mededeling aan de hele club: elke mail apart versturen
 * zou per ontvanger een uitgaande oproep kosten, en een Worker mag er per
 * aanroep maar een beperkt aantal doen.
 *
 * Via Cloudflare is het een oproep per mail. Dan kan een deel lukken en een deel niet:
 * wat niet lukte, gaat in één keer naar Resend. Lukt ook dat niet, dan staat het in
 * `geweigerd`, met de plaats in de lijst. Nooit een fout voor het geheel: anders zou
 * wie zijn mail al heeft, hem nog eens krijgen.
 *
 * @param {Array<{van, naar, onderwerp, tekst, html?, antwoordAan?}>} mails  hoogstens honderd
 * @returns {Promise<{gebruikt?: number, geweigerd?: Array<{plaats: number, fout: Error}>}>}
 */
export async function verstuurMailBatch(mails, env, fetcher = fetch, dienst = 'resend') {
  if (inDemo(env)) return {};
  if (mails.length > 100) throw new Error('hoogstens honderd mails per batch');
  if (!viaCloudflare(dienst, env)) return resend('emails/batch', mails.map(body), env, fetcher);
  const mis = [];
  for (let i = 0; i < mails.length; i += TEGELIJK) {
    const fouten = await Promise.all(mails.slice(i, i + TEGELIJK).map((m) => cloudflare(m, env)));
    fouten.forEach((e, k) => { if (e) mis.push({ plaats: i + k, fout: e }); });
  }
  const opnieuw = mis.filter((x) => x.fout.status !== 400);
  if (!opnieuw.length || !env.RESEND_API_KEY) return { geweigerd: mis };
  try {
    await resend('emails/batch', opnieuw.map((x) => body(mails[x.plaats])), env, fetcher);
    return { geweigerd: mis.filter((x) => x.fout.status === 400) };
  } catch (e) {
    return { geweigerd: mis.map((x) => (x.fout.status === 400 ? x : { ...x, fout: e })) };
  }
}
