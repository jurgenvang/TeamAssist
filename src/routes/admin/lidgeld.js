// Lidgeld beheren (C64 tot C67, 0.104.0): aanzetten, bedragen per ploeg, en wie er betaalde.
//
// Voor de clubbeheerder en de financieel beheerder (`lidgeld.beheren`). Het bankbestand zelf komt hier
// nooit: de browser leest het (public/js/bankbestand.js) en stuurt enkel wat de beheerder bevestigde.

import { json, fout, leesJson } from '../../lib/http.js';
import { brusselDatum, isDatum, plusDagen } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { HOOGSTE_CENT, epcTekst, mededeling, ibanKaal, ibanKlopt, ibanMooi, isCent, lidgelden, zietHetZelf, zorgVoorRijen } from '../../lib/lidgeld.js';
import { alsBedrag } from '../../officials/vergoeding.js';
import { verwittigVelen } from '../../lib/verwittigen.js';

const SLEUTELS = { aan: 'lidgeld_aan', iban: 'lidgeld_rekening', begunstigde: 'lidgeld_begunstigde' };
const alle = async (vraag) => (await vraag.all()).results ?? [];

/** Of de club het gebruikt, met welke rekening. Standaard uit (Jurgen, 1 januari 2027). */
export async function lidgeldStand(db) {
  const rijen = await alle(db.prepare(`SELECT sleutel, waarde FROM instellingen WHERE sleutel IN (?, ?, ?)`).bind(...Object.values(SLEUTELS)));
  const van = Object.fromEntries(rijen.map((r) => [r.sleutel, r.waarde]));
  const iban = van[SLEUTELS.iban] ?? '';
  const begunstigde = van[SLEUTELS.begunstigde] ?? '';
  // Zonder geldige rekening is er niets om te tonen, wat er ook in de databank staat.
  return { aan: van[SLEUTELS.aan] === '1' && ibanKlopt(iban) && begunstigde !== '', iban, begunstigde };
}

const bedragen = (db, seizoen) => alle(db.prepare(
  `SELECT t.guid, coalesce(t.naam_kort, t.naam) AS naam, b.bedrag_cent,
          (SELECT count(*) FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
            WHERE ts.team_guid = t.guid AND ts.seizoen = t.seizoen AND (ts.bij_bond = 1 OR ts.bron = 'club')) AS spelers
     FROM teams t LEFT JOIN lidgeld_bedragen b ON b.seizoen = t.seizoen AND b.team_guid = t.guid
    WHERE t.seizoen = ? AND t.gevolgd = 1 ORDER BY naam`
).bind(seizoen));

/** GET /api/admin/lidgeld */
export async function lidgeldOverzicht({ db, seizoen }) {
  await zorgVoorRijen(db, seizoen.code);
  const [stand, ploegen, leden] = await Promise.all([lidgeldStand(db), bedragen(db, seizoen.code), lidgelden(db, seizoen.code)]);
  return json({
    aan: stand.aan, begunstigde: stand.begunstigde, iban: ibanMooi(stand.iban), seizoen: seizoen.naam, vandaag: brusselDatum(), ploegen,
    // Eén cent, met een mededeling die bij geen enkel lid hoort: om de code met je eigen bankapp te proberen.
    proefcode: stand.iban && stand.begunstigde ? epcTekst({ begunstigde: stand.begunstigde, iban: stand.iban, cent: 1, mededeling: mededeling(0) }) : null,
    leden: leden.map(({ geboortedatum, heeft_ouder, persoon_id, voornaam, achternaam, ...l }) => ({
      ...l, persoon_id, voornaam, achternaam,
      // Wie ziet de QR-code? Niemand: dan moet de club het zelf laten weten.
      ziet: heeft_ouder ? 'ouder' : zietHetZelf({ geboortedatum }) ? 'zelf' : 'niemand',
    })),
  });
}

/** POST /api/admin/lidgeld/instellen  { aan, begunstigde, iban } */
export async function lidgeldInstellen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const iban = ibanKaal(body.iban);
  const begunstigde = String(body.begunstigde ?? '').replace(/\s+/g, ' ').trim();
  if (iban && !ibanKlopt(iban)) return fout(400, 'dat rekeningnummer klopt niet: kijk het na');
  if (begunstigde.length > 70) return fout(400, 'de naam van de rekening mag hoogstens 70 tekens lang zijn');
  if (body.aan === true) {
    if (!iban || !begunstigde) return fout(400, 'vul eerst het rekeningnummer in, en op wiens naam het staat');
    const eentje = await db.prepare(`SELECT 1 AS ja FROM lidgeld_bedragen WHERE seizoen = ? LIMIT 1`).bind(seizoen.code).first();
    if (!eentje) return fout(400, 'vul eerst het bedrag van minstens één ploeg in');
  }
  const vorig = await lidgeldStand(db);
  const zet = { aan: body.aan === true ? '1' : '0', iban, begunstigde };
  await db.batch(Object.entries(zet).map(([k, waarde]) => db
    .prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`)
    .bind(SLEUTELS[k], waarde)));
  const wijzigt = vorig.iban !== iban || vorig.begunstigde !== begunstigde;
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: wijzigt ? 'rekening voor het lidgeld gewijzigd' : 'lidgeld ingesteld',
    details: `${body.aan === true ? 'aan' : 'uit'}; ${iban ? `${ibanMooi(iban)}, ${begunstigde}` : 'geen rekening'}`,
  });

  // Wie een andere rekening invult, kan het lidgeld van de hele club omleiden. Dat merkt elke beheerder dus.
  // Het nummer zelf staat niet in het bericht: leden leren zo nooit dat ze een rekeningnummer uit een mail mogen halen.
  if (wijzigt && vorig.iban) {
    const beheerders = await alle(db.prepare(
      `SELECT DISTINCT p.id, p.email FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE r.rol IN ('ADMIN', 'FINADM')`
    ));
    const naam = `${persoon.voornaam ?? ''} ${persoon.achternaam ?? ''}`.trim();
    await verwittigVelen(ctx, beheerders, {
      soort: 'systeem', onderwerp: 'De rekening voor het lidgeld is gewijzigd', kort: 'De rekening voor het lidgeld is gewijzigd',
      inhoud: `${naam} wijzigde de rekening waarop leden hun lidgeld storten.\n\nKijk ze na in de app, bij Beheer > Lidgeld. Was dit niet de bedoeling, zet het lidgeld daar dan meteen uit.`,
    }).catch(() => null);
  }
  return json({ ok: true });
}

/** POST /api/admin/lidgeld/bedragen  { bedragen: [{ team_guid, cent: getal of null }] }: enkel wat wijzigt. */
export async function lidgeldBedragen({ db, persoon, request, seizoen }) {
  const rijen = (await leesJson(request))?.bedragen;
  if (!Array.isArray(rijen) || !rijen.length || rijen.length > 200) return fout(400, 'er valt niets te wijzigen');
  if (rijen.some((r) => r?.cent !== null && !isCent(r?.cent))) return fout(400, `een bedrag is hoogstens ${alsBedrag(HOOGSTE_CENT)}`);
  const ploegen = new Map((await bedragen(db, seizoen.code)).map((p) => [p.guid, p.naam]));
  if (rijen.some((r) => !ploegen.has(r.team_guid))) return fout(400, 'die ploeg is er dit seizoen niet');
  await db.batch(rijen.map((r) => (r.cent === null
    ? db.prepare(`DELETE FROM lidgeld_bedragen WHERE seizoen = ? AND team_guid = ?`).bind(seizoen.code, r.team_guid)
    : db.prepare(`INSERT INTO lidgeld_bedragen (seizoen, team_guid, bedrag_cent) VALUES (?, ?, ?) ON CONFLICT (seizoen, team_guid) DO UPDATE SET bedrag_cent = excluded.bedrag_cent`)
      .bind(seizoen.code, r.team_guid, r.cent))));
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'lidgeld: bedragen gewijzigd',
    details: rijen.map((r) => `${ploegen.get(r.team_guid)}: ${r.cent === null ? 'geen' : alsBedrag(r.cent)}`).join('; '),
  });
  return json({ ok: true });
}

/** POST /api/admin/lidgeld/lid  { id, cent: getal of null }: een eigen bedrag, of weer dat van de ploeg. */
export async function lidgeldLid({ db, persoon, request, seizoen }) {
  const { id, cent } = (await leesJson(request)) ?? {};
  if (cent !== null && !isCent(cent)) return fout(400, `een bedrag is hoogstens ${alsBedrag(HOOGSTE_CENT)}`);
  const rij = await db.prepare(`SELECT persoon_id FROM lidgelden WHERE id = ? AND seizoen = ?`).bind(Number(id) || 0, seizoen.code).first();
  if (!rij) return fout(404, 'dat lid staat niet in de lijst');
  await db.prepare(`UPDATE lidgelden SET eigen_bedrag_cent = ? WHERE id = ?`).bind(cent, id).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'lidgeld: bedrag van een lid gewijzigd', details: `${rij.persoon_id}: ${cent === null ? 'zoals de ploeg' : alsBedrag(cent)}` });
  return json({ ok: true });
}

/**
 * POST /api/admin/lidgeld/betaald  { bron, betalingen: [{ id, cent, datum, al, kenmerk? }] }
 *
 * `al` is wat er volgens het scherm al betaald was. Klopt dat niet meer, dan was iemand anders sneller (of was
 * het een dubbele klik) en telt de betaling niet. Een kenmerk dat er al is, telt evenmin.
 */
export async function lidgeldBetaald({ db, persoon, request, seizoen }) {
  const { bron, betalingen: rijen } = (await leesJson(request)) ?? {};
  if (bron !== 'manueel' && bron !== 'bank') return fout(400, 'zeg waar de betaling vandaan komt');
  if (!Array.isArray(rijen) || !rijen.length || rijen.length > 1000) return fout(400, 'kies eerst wie er betaalde');
  const vandaag = brusselDatum();
  const oudste = plusDagen(vandaag, -800);
  for (const r of rijen) {
    if (!Number.isInteger(r?.id) || !isCent(r.cent) || r.cent === 0 || !Number.isInteger(r.al)) return fout(400, 'een van de bedragen klopt niet');
    if (!isDatum(r.datum) || r.datum > plusDagen(vandaag, 1) || r.datum < oudste) return fout(400, 'een van de datums klopt niet');
    if ((bron === 'bank') !== (typeof r.kenmerk === 'string' && /^[0-9a-f]{32}$/.test(r.kenmerk))) return fout(400, 'er ontbreekt iets bij een betaling');
  }
  const uit = await db.prepare(
    `INSERT INTO lidgeld_betalingen (lidgeld_id, bedrag_cent, datum, bron, kenmerk, door)
     SELECT l.id, json_extract(j.value, '$.cent'), json_extract(j.value, '$.datum'), ?2, json_extract(j.value, '$.kenmerk'), ?3
       FROM json_each(?1) j JOIN lidgelden l ON l.id = json_extract(j.value, '$.id') AND l.seizoen = ?4
      WHERE coalesce((SELECT sum(b.bedrag_cent) FROM lidgeld_betalingen b WHERE b.lidgeld_id = l.id), 0) = json_extract(j.value, '$.al')
     ON CONFLICT (kenmerk) DO NOTHING`
  ).bind(JSON.stringify(rijen), bron, persoon.id, seizoen.code).run();
  const aantal = uit.meta?.changes ?? 0;
  if (aantal) {
    await logSchrijf(db, {
      soort: 'beheer', wie: persoon.id, wat: `lidgeld: ${aantal === 1 ? 'betaling' : `${aantal} betalingen`} genoteerd`,
      details: rijen.length === 1 ? `lidgeld ${rijen[0].id}: ${alsBedrag(rijen[0].cent)} op ${rijen[0].datum} (${bron})` : bron === 'bank' ? 'uit een bankbestand' : 'samen aangeduid',
    });
  }
  return json({ aantal, overgeslagen: rijen.length - aantal });
}

/** POST /api/admin/lidgeld/betaling-weg  { id }: een vergissing. */
export async function lidgeldBetalingWeg({ db, persoon, request }) {
  const { id } = (await leesJson(request)) ?? {};
  const rij = await db.prepare(`DELETE FROM lidgeld_betalingen WHERE id = ? RETURNING lidgeld_id, bedrag_cent, datum`).bind(Number(id) || 0).first();
  if (!rij) return fout(404, 'die betaling is er niet meer');
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'lidgeld: betaling weggehaald', details: `lidgeld ${rij.lidgeld_id}: ${alsBedrag(rij.bedrag_cent)} van ${rij.datum}` });
  return json({ ok: true });
}
