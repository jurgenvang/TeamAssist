// Antwoorden vanuit een mail, zonder aan te melden (0.66.0).
//
// De link is het bewijs. Daarom geldt hij voor één persoon en één activiteit,
// en voor wie de mail kreeg: de speler zelf of een ouder. Hij is ondertekend en
// staat nergens bewaard. Bij het openen wordt alles opnieuw nagekeken: is de
// ontvanger nog actief en nog ouder, en heeft hij nog hetzelfde mailadres. Een
// ander adres maakt oude mails dus waardeloos. De termijn van de ploeg geldt
// zoals in de app (aanwezigheid-opgave.js).
//
// De sleutel maakt de app zelf, in `instellingen`. Ze staat niet in INSTELBAAR
// en niet in een backup. Wis je de rij, dan werkt geen enkele oude link meer.

import { magNamens } from './namens.js';
import { nieuweSleutel } from './ics.js';

export const SLEUTELNAAM = 'antwoord_sleutel';
export const APP = 'https://teamassist.clubassist.org';

const tekens = new TextEncoder();
const naarTekst = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const naarBytes = (tekst) => Uint8Array.from(atob(tekst.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** De geheime sleutel; `maken` enkel bij het versturen. */
export async function antwoordSleutel(db, { maken = false } = {}) {
  const lees = () => db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(SLEUTELNAAM).first('waarde');
  const al = await lees();
  if (al || !maken) return al || null;
  await db.prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO NOTHING`).bind(SLEUTELNAAM, nieuweSleutel()).run();
  return lees();
}

const hmac = (sleutel, waarvoor) => crypto.subtle.importKey('raw', tekens.encode(sleutel), { name: 'HMAC', hash: 'SHA-256' }, false, [waarvoor]);
// Het adres telt mee in de handtekening, maar staat niet in de link.
const teTekenen = (inhoud, email) => tekens.encode(`antwoord|${inhoud}|${String(email).trim().toLowerCase()}`);

/**
 * @param {{soort, id, persoon, door, email, test}} l  `door`: wie de mail krijgt, op `email`.
 *   `test`: de mail gaat naar het testadres; de link toont alles en bewaart niets.
 */
export async function maakLink(sleutel, { soort, id, persoon, door, email, test = false }) {
  const inhoud = naarTekst(tekens.encode(JSON.stringify([soort === 'training' ? 't' : 'w', id, persoon, door === persoon ? 0 : door, test ? 1 : 0])));
  const getekend = await crypto.subtle.sign('HMAC', await hmac(sleutel, 'sign'), teTekenen(inhoud, email));
  return `${inhoud}.${naarTekst(new Uint8Array(getekend))}`;
}

/** @returns {{soort, id, persoon, door, voornaam, test}|null}  null: de link geldt niet (meer). */
export async function leesLink(db, link) {
  if (typeof link !== 'string') return null;
  const [inhoud, handtekening, rest] = link.split('.');
  if (!inhoud || !handtekening || rest !== undefined) return null;
  let l;
  let getekend;
  try {
    const [s, id, persoon, d, test] = JSON.parse(new TextDecoder().decode(naarBytes(inhoud)));
    l = { soort: s === 't' ? 'training' : 'wedstrijd', id, persoon, door: d || persoon, test: test === 1 };
    getekend = naarBytes(handtekening);
  } catch {
    return null;
  }
  if (![l.persoon, l.door].every((x) => typeof x === 'string') || !Number.isInteger(l.id)) return null;

  const sleutel = await antwoordSleutel(db);
  if (!sleutel) return null;
  const wie = await db
    .prepare(
      `SELECT d.email, p.voornaam FROM personen d JOIN personen p ON p.id = ?2 AND p.actief = 1
        WHERE d.id = ?1 AND d.actief = 1 AND d.email IS NOT NULL`
    )
    .bind(l.door, l.persoon)
    .first();
  if (!wie) return null;
  if (!(await crypto.subtle.verify('HMAC', await hmac(sleutel, 'verify'), getekend, teTekenen(inhoud, wie.email)))) return null;
  if (!(await magNamens(db, l.door, l.persoon))) return null;
  return { ...l, voornaam: wie.voornaam };
}

/** De twee regels in de mail. mailHtml() maakt er knoppen van. */
export const linkRegels = (link) => `Aanwezig: ${APP}/antwoord.html#j.${link}\nAfwezig: ${APP}/antwoord.html#n.${link}`;
