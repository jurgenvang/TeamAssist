// Vragen of een e-mailadres of een gsm-nummer klopt (S104, 0.108.0). Nooit vanzelf: enkel als een
// beheerder op de knop drukt, voor één persoon of voor wie hij bij Personen gefilterd heeft.
//
// Eerst altijd een droogloop: wie het krijgt, wie niet en waarom, en wat de sms'en ongeveer kosten.

import { fout, json, leesJson } from '../../lib/http.js';
import { appAdres } from '../../lib/adres.js';
import { EMAIL_BEVESTIGD, GSM_BEVESTIGD, zetGevraagd } from '../../lib/contactbewijs.js';
import { smsTekst } from '../../lib/drietalig.js';
import { gsmNummer } from '../../lib/gsm.js';
import { logSchrijf } from '../../lib/logboek.js';
import { enigeBeheerder } from '../../lib/persoonwijzigen.js';
import { afdruk, nieuwGeheim } from '../../lib/sessies.js';
import { ONGEVEER_CENT, SMSREGEL, smsInstelling, stuurSms } from '../../lib/smsdienst.js';
import { TAAL_GEKEND } from '../../lib/taal.js';
import { VRAAG_NUMMER, verwittigBundel, vraagAdressen, vraagNummerTekst } from '../../lib/verwittigen.js';
import { PROEF } from '../bevestig.js';
import { personenFilter } from './bekijken.js';

export const HOOGSTENS = 500;
const naam = (p) => `${p.voornaam} ${p.achternaam}`.trim();

/** Wie het krijgt, en wie niet met de reden. */
async function verdeel(db, soort, rijen, eenPersoon) {
  const uit = { krijgt: [], niet: [], al_gevraagd: 0 };
  const enige = soort === 'email' ? await enigeBeheerder(db) : null;
  for (const p of rijen) {
    const nee = (reden) => uit.niet.push({ naam: naam(p), reden });
    if (soort === 'email' && !p.email) nee('heeft geen e-mailadres');
    else if (soort === 'gsm' && !gsmNummer(p.tel_gsm)) nee(p.tel_gsm ? 'dat nummer is geen gsm' : 'heeft geen gsm-nummer');
    else if (soort === 'email' ? p.mail_ok : p.gsm_ok) nee('is al bevestigd');
    else if (p.id === enige) nee('is de enige Club Admin: die meldt zich gewoon aan');
    else if (soort === 'gsm' && !p.email && !p.toestel) nee('heeft geen e-mailadres, en krijgt de vraag dus niet');
    // Een groep krijgt dezelfde vraag geen twee keer in een week. Voor één persoon kan het opnieuw.
    else if (p.gevraagd && !eenPersoon) uit.al_gevraagd += 1;
    else uit.krijgt.push(p);
  }
  return uit;
}

const VELDEN = `p.id, p.voornaam, p.achternaam, p.email, p.tel_gsm, p.taal, p.actief, p.is_testpersoon, NOT ${TAAL_GEKEND} AS drietalig, ${EMAIL_BEVESTIGD} AS mail_ok, ${GSM_BEVESTIGD} AS gsm_ok,
  EXISTS (SELECT 1 FROM push_abonnementen t WHERE t.persoon_id = p.id) AS toestel,
  EXISTS (SELECT 1 FROM contactbewijzen cb WHERE cb.persoon_id = p.id AND cb.soort = ?5 AND cb.stand = 'gevraagd' AND cb.geldig_tot > datetime('now')) AS gevraagd`;

/** POST /api/admin/bevestiging  { soort: 'email'|'gsm', persoon_id? of zoek?, ploeg?, rol?, mist?, uitvoeren? } */
export async function bevestigingVragen(ctx) {
  const { db, env, persoon: beheerder, request, seizoen } = ctx;
  const body = (await leesJson(request)) ?? {};
  const { soort } = body;
  if (!['email', 'gsm'].includes(soort)) return fout(400, 'kies e-mail of gsm');
  if (soort === 'gsm' && !(await smsInstelling(db, env))) return fout(400, 'sms staat niet aan bij de technische instellingen');

  const filter = body.persoon_id
    ? { waar: 'p.id = ?1 AND ?2 IS ?2 AND ?3 IS ?3 AND ?4 IS ?4', waarden: [String(body.persoon_id), null, null, null] }
    // Zonder andere filter: iedereen van wie het nog niet bevestigd is.
    : personenFilter({ zoek: body.zoek, ploeg: body.ploeg, rol: body.rol, mist: body.mist || (soort === 'email' ? 'mailopen' : 'gsmopen') }, seizoen.code);
  if (filter.fout) return fout(400, filter.fout);
  const rijen = (
    await db.prepare(`SELECT ${VELDEN} FROM personen p WHERE p.is_testpersoon = 0 AND p.actief = 1 AND ${filter.waar} ORDER BY lower(p.achternaam), lower(p.voornaam) LIMIT ${HOOGSTENS + 1}`).bind(...filter.waarden, soort).all()
  ).results ?? [];
  if (body.persoon_id && !rijen.length) return fout(404, 'die persoon bestaat niet, of staat op te verwijderen');
  if (rijen.length > HOOGSTENS) return fout(400, `dat zijn er meer dan ${HOOGSTENS}: filter eerst op een ploeg of een functie`);

  const { krijgt, niet, al_gevraagd } = await verdeel(db, soort, rijen, Boolean(body.persoon_id));
  const overzicht = { ontvangers: krijgt.map(naam), niet, al_gevraagd, ...(soort === 'gsm' ? { cent: krijgt.length * ONGEVEER_CENT } : {}) };
  if (body.uitvoeren !== true) return json({ uitgevoerd: false, ...overzicht });
  if (!krijgt.length) return json({ uitgevoerd: true, ...overzicht, verstuurd: 0, uitgesteld: 0 });

  const basis = await appAdres(db, new URL(request.url).origin);
  const club = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'clubnaam'`).first('waarde');
  const uit = soort === 'email' ? await vraagMails(ctx, krijgt, { basis, club, een: Boolean(body.persoon_id) }) : await vraagNummers(ctx, krijgt, { basis, club });
  await logSchrijf(db, {
    soort: 'beheer', wie: beheerder.id, wat: soort === 'email' ? 'gevraagd om het e-mailadres te bevestigen' : 'gevraagd om het gsm-nummer te bevestigen',
    details: `${uit.verstuurd} verstuurd, ${uit.uitgesteld} later${uit.omgeleid ? ', omgeleid' : ''}${uit.reden ? ` (${uit.reden})` : ''} — ${krijgt.slice(0, 20).map(naam).join(', ')}${krijgt.length > 20 ? ` en nog ${krijgt.length - 20}` : ''}`,
  });
  return json({ uitgevoerd: true, ...overzicht, ...uit });
}

async function vraagMails(ctx, krijgt, { basis, club, een }) {
  const pagina = (link) => `${basis}/bevestig.html#${link}`;
  const mensen = await Promise.all(krijgt.map(async (p) => {
    const geheim = nieuwGeheim();
    return { ...p, link: pagina(geheim), link_hash: await afdruk(geheim), waarde: p.email.toLowerCase() };
  }));
  // Na het versturen bewaren zou te laat zijn voor wie meteen tikt; wat niet vertrok, nemen we terug.
  const modus = await ctx.db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'bericht_modus'`).first('waarde');
  const echt = modus === 'normaal' && !ctx.env?.ALS_PERSOON;
  if (echt) await zetGevraagd(ctx.db, 'email', mensen.map(({ id, waarde, link_hash }) => ({ id, waarde, link_hash })), ctx.persoon.id);
  const { niet, ...uit } = await vraagAdressen(ctx, mensen, { club, proef: pagina(PROEF), dringend: een });
  if (echt && niet.length) await ctx.db.prepare(`DELETE FROM contactbewijzen WHERE soort = 'email' AND stand = 'gevraagd' AND persoon_id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(niet)).run();
  return { ...uit, mislukt: echt ? niet.length : 0 };
}

/** De vraag gaat als gewoon bericht: de sms vertrekt pas als iemand er zelf om vraagt. */
async function vraagNummers(ctx, krijgt, { basis, club }) {
  const uit = await verwittigBundel(ctx, krijgt.map((p) => ({
    persoon_id: p.id, enkelZelf: true, drietalig: Boolean(p.drietalig), onderwerp: VRAAG_NUMMER, kort: VRAAG_NUMMER,
    inhoud: vraagNummerTekst({ club, gsm: p.tel_gsm, app: basis }),
  })), { soort: 'systeem', dringend: krijgt.length === 1, metIds: true });
  const kregen = new Set(uit.ids ?? []);
  if (kregen.size) await zetGevraagd(ctx.db, 'gsm', krijgt.filter((p) => kregen.has(p.id)).map((p) => ({ id: p.id, waarde: gsmNummer(p.tel_gsm) })), ctx.persoon.id);
  return { verstuurd: uit.verstuurd, uitgesteld: uit.uitgesteld, omgeleid: Boolean(uit.omgeleid), mislukt: uit.omgeleid ? 0 : uit.niet, reden: uit.reden };
}

/** POST /api/admin/bevestiging/wissen  { persoon_id } — het adres dat niet van deze persoon bleek, verdwijnt van de fiche. */
export async function geweigerdWissen({ db, persoon, request }) {
  const { persoon_id } = (await leesJson(request)) ?? {};
  const uit = await db.prepare(`DELETE FROM contactbewijzen WHERE persoon_id = ? AND soort = 'email' AND stand = 'nee'`).bind(String(persoon_id ?? '')).run();
  if (!uit.meta.changes) return fout(404, 'dat adres staat er niet meer');
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'geweigerd e-mailadres van de fiche gehaald', details: persoon_id });
  return json({ ok: true });
}

/** POST /api/admin/sms/test — een sms naar jezelf. Wat de dienst antwoordt, staat op het scherm. */
export async function smsTesten({ db, env, persoon }) {
  const instelling = await smsInstelling(db, env);
  if (!instelling) return fout(400, env?.SMS_SLEUTEL ? 'kies eerst langs welke dienst de sms\'en vertrekken' : 'de sleutel van de sms-dienst staat nog niet bij de Worker: volg eerst de stappen');
  const naar = gsmNummer(persoon.tel_gsm);
  if (!naar) return fout(400, 'vul eerst je gsm-nummer in bij Mijn gegevens');
  const al = await db.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-1 day')`).bind(SMSREGEL).first('n');
  if (al >= instelling.per_dag) return fout(429, 'het aantal sms\'en voor vandaag is op');
  if (!(await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: SMSREGEL, details: 'test' }))) return fout(503, 'dat lukt nu even niet');
  const club = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'clubnaam'`).first('waarde');
  try {
    // De echte tekst, met een code die niets opent: zo zie je hoe een lid hem krijgt.
    await stuurSms(env, instelling, { naar, tekst: smsTekst('123456', club, null) });
  } catch (e) {
    return fout(502, String(e?.message ?? e));
  }
  return json({ ok: true, naar: persoon.tel_gsm });
}

/** GET /api/admin/sms — staat het aan, en hoeveel vertrokken er? */
export async function smsStand({ db, env }) {
  const instelling = await smsInstelling(db, env);
  const r = await db
    .prepare(`SELECT coalesce(sum(tijdstip > datetime('now', '-1 day')), 0) AS dag, count(*) AS maand FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-30 days')`)
    .bind(SMSREGEL)
    .first();
  return json({ aan: Boolean(instelling), sleutel: Boolean(env?.SMS_SLEUTEL), dienst: instelling?.dienst ?? '', per_dag: instelling?.per_dag ?? null, ...r, cent: r.maand * ONGEVEER_CENT });
}
