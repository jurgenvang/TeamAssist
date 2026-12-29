// Een mail met knoppen (0.66.0), gemaakt uit de gewone tekst. De tekst gaat
// altijd mee, voor wie geen opgemaakte mail toont.
//
// Een regel 'Aanwezig: https://…' wordt een knop, een code van zes cijfers staat er groot. Al de rest wordt ontsmet.

import { vertaal } from '../../public/js/vertaal.js';

const ontsmet = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KNOP = /^(Aanwezig|Afwezig|Aanmelden): (https:\/\/\S+)$/;
const KLEUR = { Aanwezig: '#1a7f37', Afwezig: '#b3261e', Aanmelden: '#1f4e8c' };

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

export const mailHtml = (tekst, taal = 'nl') =>
  `<!doctype html><html lang="${taal || 'nl'}"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#12161c">` +
  `${String(tekst).split('\n').map((r) => regel(r, taal)).join('')}</body></html>`;
