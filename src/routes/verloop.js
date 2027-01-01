// Het verloop van een gespeelde wedstrijd van een eigen ploeg (T25 stap 2, 0.94.0).
//
// Enkel wat de bond aan die persoon toont. De voorwaarden, hier of in de routetabel:
//   - het recht op de ploeg (`team.spelers.namen`, in de routetabel);
//   - de wedstrijd staat bij die ploeg in onze eigen databank. Van buitenaf komt enkel ons
//     eigen nummer binnen, nooit een GUID van de bond;
//   - bij de jeugd: een eigen account bij Mijn gegevens, dat de bond niet geweigerd heeft.
// Bij de senioren (HSE, DSE) toont de bond het verslag aan iedereen. Dan is er geen account
// nodig (0.95.0), melden we niet aan, en delen de kijkers één kopie. Bij alle andere reeksen meldt de app aan in naam van de kijker,
// en is de kopie enkel van hem.

import { FORFAIT } from '../lib/aanwezigheidregels.js';
import { json, fout } from '../lib/http.js';
import { BondFout } from '../lib/bondlogin.js';
import { bondSessie, haalVerslag, heeftVerloop, isOpenbaar, leesVerloop } from '../lib/bondverloop.js';
import { brusselDatum, plusDagen } from '../lib/klok.js';
import { logSchrijf } from '../lib/logboek.js';
import { bewaarTijdelijk, leesTijdelijk } from '../lib/tijdelijk.js';
import { aanmeldenMetBewaard, bondRij, magHet } from './bondaccount.js';

const MINUUT = 60;
/** De eerste dagen kan de tafel nog iets rechtzetten, of komt het verslag later. */
const VERS_DAGEN = 3;

/** Is er een verloop voor deze rij? Voor de knop op de kaart: 'open' (iedereen van de ploeg), 'account' (enkel met een eigen account), of null. */
export function kanVerloop(w) {
  if (!String(w.uitslag ?? '').trim() || w.forfait || w.bron === 'handmatig' || !heeftVerloop(w.team_guid)) return null;
  return isOpenbaar(w.team_guid) ? 'open' : 'account';
}

/** Hoe staat het met het account van wie kijkt? Null: de club zette het niet aan voor hem. */
export async function verloopStand(ctx) {
  if (ctx.als || !ctx.rechten || !(await magHet(ctx))) return null;
  const r = await bondRij(ctx.db, ctx.persoon.id);
  return !r ? 'geen_account' : r.geweigerd_op ? 'geweigerd' : 'klaar';
}

const MELDING = {
  onbereikbaar: [503, 'Basketbal Vlaanderen antwoordt nu niet. Probeer het later opnieuw'],
  koppeling: [403, 'je account van Basketbal Vlaanderen is daar niet gekoppeld aan een lidnummer. Dat regel je op hun website'],
  onverwacht: [502, 'het opvragen bij Basketbal Vlaanderen werkt nu niet zoals verwacht. De beheerder kan het zien in het logboek'],
};

/** De namen van onze eigen spelers erbij; de sleutel van de bond gaat er weer uit. */
async function metNamen(db, verloop) {
  const sleutels = JSON.stringify([...new Set(verloop.lijnen.map((l) => l.rel).filter(Boolean))]);
  const { results = [] } = await db
    .prepare(`SELECT rel_guid, voornaam, achternaam FROM personen WHERE rel_guid IN (SELECT value FROM json_each(?)) AND actief = 1 AND is_testpersoon = 0`)
    .bind(sleutels)
    .all();
  const namen = new Map(results.map((p) => [p.rel_guid, `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim()]));
  const zonder = ({ rel, ...r }) => ({ ...r, naam: namen.get(rel) ?? null });
  return { ...verloop, eigen: verloop.eigen.map(zonder), lijnen: verloop.lijnen.map((l) => (l.kant === 'eigen' ? zonder(l) : l)) };
}

/** GET /api/ploeg/verloop?team=…&wedstrijd=… */
export async function wedstrijdVerloop(ctx) {
  const { db, request, seizoen, persoon } = ctx;
  const vraag = new URL(request.url).searchParams;
  const team = vraag.get('team');
  const id = Number(vraag.get('wedstrijd'));
  if (!team || !Number.isInteger(id)) return fout(400, 'team of wedstrijd ontbreekt');
  const w = await db
    .prepare(
      `SELECT w.id, w.wedstrijd_guid, w.team_guid, w.datum, w.thuis, w.uitslag, w.bron, w.tegenstander, ${FORFAIT} AS forfait, coalesce(t.naam_kort, t.naam) AS ploeg
         FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE w.id = ? AND w.team_guid = ? AND w.seizoen = ? AND w.bij_bond = 1`
    )
    .bind(id, team, seizoen.code)
    .first();
  if (!w) return fout(404, 'die wedstrijd is er niet bij deze ploeg');
  const soort = kanVerloop(w);
  if (!soort) return fout(404, 'van deze wedstrijd is er geen verloop');

  const openbaar = soort === 'open';
  let account = null;
  if (!openbaar) {
    // Met iemands account opvragen mag enkel hij zelf, niet wie als hem werkt of meekijkt.
    if (ctx.als) return fout(403, 'dat kan enkel als je onder je eigen naam werkt');
    if (!(await magHet(ctx))) return fout(403, 'de club heeft dit niet voor jou aangezet');
    account = await bondRij(db, persoon.id);
    if (!account) return fout(409, 'vul eerst je account van Basketbal Vlaanderen in bij Mijn gegevens');
    if (account.geweigerd_op) return fout(409, 'Basketbal Vlaanderen aanvaardde je account niet meer. Zet het eerst recht bij Mijn gegevens');
  }
  // Met het tijdstip van het account erbij: wie een ander account invult, begint opnieuw.
  const sleutel = openbaar ? `verloop-${w.wedstrijd_guid}-${w.thuis}` : `verloop-${w.wedstrijd_guid}-${w.thuis}-${persoon.id}-${account.getest_op}`;
  let verloop = await leesTijdelijk(sleutel);
  if (verloop === undefined) {
    try {
      let kop;
      if (!openbaar) {
        const { uit, mis } = await aanmeldenMetBewaard(ctx, account);
        if (mis) return mis;
        const sessie = await bondSessie(uit.wie);
        // Dezelfde grens als op de site van de bond, en die staat enkel daar: zonder deze
        // regel zou de app meer tonen dan de bond aan deze persoon toont.
        if (!sessie.clubs.includes(w.team_guid.slice(0, 8))) return fout(403, 'Basketbal Vlaanderen toont dit verslag niet aan jouw account: het is bij de bond niet aangesloten bij deze club');
        kop = sessie.kop;
      }
      verloop = leesVerloop(await haalVerslag(w.wedstrijd_guid, kop), w.thuis === 1);
    } catch (e) {
      const mis = e instanceof BondFout ? e.soort : 'onverwacht';
      if (mis !== 'koppeling') {
        await logSchrijf(db, { soort: 'fout', wat: 'wedstrijdverloop ophalen mislukt', details: e instanceof BondFout ? e.message : 'onbekende fout', afgehandeld: mis === 'onverwacht' ? 0 : 1 });
      }
      return fout(...(MELDING[mis] ?? MELDING.onverwacht));
    }
    const vers = w.datum >= plusDagen(brusselDatum(new Date()), -VERS_DAGEN);
    await bewaarTijdelijk(sleutel, verloop, vers ? 10 * MINUUT : openbaar ? 24 * 60 * MINUUT : 60 * MINUUT);
  }
  return json({ ploeg: w.ploeg, tegenstander: w.tegenstander, thuis: w.thuis === 1, uitslag: w.uitslag, verloop: verloop && (await metNamen(db, verloop)) });
}
