// Een mail met knoppen (0.66.0), gemaakt uit de gewone tekst. De tekst gaat
// altijd mee, voor wie geen opgemaakte mail toont.
//
// Een regel 'Aanwezig: https://…' wordt een knop. Al de rest wordt ontsmet.

const ontsmet = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KNOP = /^(Aanwezig|Afwezig): (https:\/\/\S+)$/;
const KLEUR = { Aanwezig: '#1a7f37', Afwezig: '#b3261e' };

function regel(r) {
  const k = KNOP.exec(r);
  if (k) {
    return `<a href="${ontsmet(k[2])}" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 22px;border-radius:8px;` +
      `background:${KLEUR[k[1]]};color:#ffffff;font-weight:bold;text-decoration:none">${k[1]}</a>`;
  }
  return `${ontsmet(r).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`)}<br>`;
}

export const mailHtml = (tekst) =>
  `<!doctype html><html lang="nl"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#12161c">` +
  `${String(tekst).split('\n').map(regel).join('')}</body></html>`;
