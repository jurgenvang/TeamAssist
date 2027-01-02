// Een mail met knoppen (0.66.0), gemaakt uit de gewone tekst. De tekst gaat
// altijd mee, voor wie geen opgemaakte mail toont.
//
// Een regel 'Aanwezig: https://…' wordt een knop, een code van zes cijfers staat er groot. Al de rest wordt ontsmet.

import { vertaal } from '../../public/js/vertaal.js';

const ontsmet = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KNOP = /^(Aanwezig|Afwezig|Aanmelden|Bevestigen): (https:\/\/\S+)$/;
const KLEUR = { Aanwezig: '#1a7f37', Afwezig: '#b3261e', Aanmelden: '#1f4e8c', Bevestigen: '#1f4e8c' };

function regel(r, taal) {
  const k = KNOP.exec(r);
  if (k) {
    return `<a href="${ontsmet(k[2])}" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 22px;border-radius:8px;` +
      `background:${KLEUR[k[1]]};color:#ffffff;font-weight:bold;text-decoration:none">${vertaal(k[1], taal)}</a>`;
  }
  // Een aanmeldcode, alleen op haar regel (0.96.0).
  if (/^\d{6}$/.test(r)) return `<div style="margin:10px 0;font-size:32px;font-weight:bold;letter-spacing:6px">${r}</div>`;
  return `${ontsmet(vertaal(r, taal)).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`)}<br>`;
}

const regels = (tekst, taal) => String(tekst).split('\n').map((r) => regel(r, taal)).join('');
const blad = (taal, inhoud) => `<!doctype html><html lang="${taal || 'nl'}"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#12161c">${inhoud}</body></html>`;

export const mailHtml = (tekst, taal = 'nl') => blad(taal, regels(tekst, taal));

/** Dezelfde mail in meer talen onder elkaar (0.108.0). `boven`: wat voor elke taal hetzelfde is. Zie drietalig.js. */
export const mailHtmlTalen = (stukken, boven = '') => blad('nl', regels(boven, 'nl') + stukken
  .map(({ taal, kop, tekst }) => `<div lang="${taal}"${kop ? ' style="margin-top:28px;padding-top:12px;border-top:1px solid #c9d1d9"' : ''}>${kop ? `<strong>${ontsmet(kop.replace(/— ?/g, '').trim())}</strong><br>` : ''}${regels(tekst, taal)}</div>`)
  .join(''));
