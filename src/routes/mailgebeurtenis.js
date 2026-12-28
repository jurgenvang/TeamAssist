// Resend meldt dat een mail niet aankwam (S26, 0.88.0).
//
// Een publiek adres, dus de handtekening is de toegang: Resend ondertekent elk bericht
// met een sleutel die enkel hij en wij kennen (RESEND_WEBHOOK_SECRET). Zonder die sleutel
// bestaat dit adres niet. Enkel wat misging wordt bewaard, nooit de inhoud van de mail.

import { fout, json } from '../lib/http.js';

const SPELING_SECONDEN = 300;
const MAX_TEKENS = 100_000;
const SOORT = { 'email.bounced': 'geweigerd', 'email.failed': 'geweigerd', 'email.suppressed': 'geweigerd', 'email.complained': 'spam', 'email.delivery_delayed': 'vertraagd' };

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** Klopt de handtekening (Svix)? Een oud bericht telt niet: anders kan iemand het opnieuw sturen. */
export async function handtekeningKlopt(geheim, koppen, tekst, nu = Date.now()) {
  const [id, tijd, tekens] = ['svix-id', 'svix-timestamp', 'svix-signature'].map((k) => koppen.get(k));
  if (!geheim || !id || !tijd || !tekens || !(Math.abs(nu / 1000 - Number(tijd)) <= SPELING_SECONDEN)) return false;
  try {
    const sleutel = await crypto.subtle.importKey('raw', bytes(String(geheim).trim().replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    for (const t of tekens.split(' ')) {
      const [versie, waarde] = t.split(',');
      // verify() vergelijkt in vaste tijd.
      if (versie === 'v1' && waarde && (await crypto.subtle.verify('HMAC', sleutel, bytes(waarde), new TextEncoder().encode(`${id}.${tijd}.${tekst}`)))) return true;
    }
  } catch {
    // Geen base64: dan is het geen handtekening van Resend.
  }
  return false;
}

/** POST /api/mailgebeurtenis */
export async function mailGebeurtenis({ db, env, request }) {
  if (!env.RESEND_WEBHOOK_SECRET) return fout(404, 'onbekende route');
  const tekst = await request.text();
  if (tekst.length > MAX_TEKENS || !(await handtekeningKlopt(env.RESEND_WEBHOOK_SECRET, request.headers, tekst))) return fout(401, 'de handtekening klopt niet');
  let g;
  try { g = JSON.parse(tekst); } catch { return fout(400, 'geen geldige JSON'); }
  const adressen = [g?.data?.to].flat().filter((a) => typeof a === 'string').map((a) => (/<([^>]+)>/.exec(a)?.[1] ?? a).trim().toLowerCase());
  // Kwam een vertraagde mail toch aan, dan is er niets meer aan de hand.
  if (g?.type === 'email.delivered') {
    for (const a of adressen) await db.prepare(`DELETE FROM mail_problemen WHERE email = ? AND soort = 'vertraagd'`).bind(a).run();
    return json({ ok: true });
  }
  const soort = SOORT[g?.type];
  if (!soort) return json({ ok: true });
  const id = request.headers.get('svix-id');
  const uitleg = [g.data.bounce?.type, g.data.bounce?.message ?? g.data.failed?.reason].filter(Boolean).join(': ').slice(0, 300) || null;
  for (const [i, a] of adressen.entries()) {
    await db.prepare(`INSERT INTO mail_problemen (gebeurtenis, email, soort, onderwerp, uitleg) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`)
      .bind(i ? `${id}-${i}` : id, a, soort, String(g.data.subject ?? '').slice(0, 200) || null, uitleg).run();
  }
  return json({ ok: true });
}
