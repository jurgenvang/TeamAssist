// Het ledenbestand van de hele club (0.77.0): wat een opgeladen bestand zou doen.
//
// Zuivere functies, zoals sjabloonplan.js. Dat sjabloon is per ploeg en kent enkel
// spelers die er al zijn; dit bestand mag ook nieuwe personen bevatten. Daarom is
// hier de vraag 'is dit iemand die we al hebben?' het belangrijkste: twee fiches van
// dezelfde persoon zijn achteraf niet samen te voegen. Bij twijfel gebeurt er dus
// niets, en staat de rij in de lijst.
//
// Drie regels:
//  - een lege cel laat staan wat er stond. Wie een kolom kwijtspeelt, wist zo geen
//    telefoonnummers van de hele club. Leegmaken doe je met WISSEN;
//  - wie niet in het bestand staat, blijft; koppelingen komen er enkel bij;
//  - rollen staan er niet in: een bestand mag niemand beheerder maken.

import { normaliseerNaam } from './naam.js';
import { ENIGE_BEHEERDER, GEWEIGERD, klaarmaken } from './persoonwijzigen.js';

export const KOLOMMEN = [
  'id', 'lidnummer', 'naam_bond', 'voornaam', 'achternaam', 'geboortedatum', 'email', 'email_ouder',
  'tel_gsm', 'tel_vast', 'straat', 'nummer', 'bus', 'postcode', 'gemeente', 'ploegen',
];
const VELDEN = ['voornaam', 'achternaam', 'geboortedatum', 'email', 'tel_gsm', 'tel_vast', 'straat', 'nummer', 'bus', 'postcode', 'gemeente'];

// Hoe de kolommen in een eigen lijst van de club vaak heten.
const ANDERS = {
  gsm: 'tel_gsm', gsmnummer: 'tel_gsm', mobiel: 'tel_gsm', telefoon: 'tel_vast', tel: 'tel_vast', mail: 'email', e_mail: 'email',
  e_mailadres: 'email', emailadres: 'email', naam: 'achternaam', familienaam: 'achternaam', huisnummer: 'nummer', woonplaats: 'gemeente',
  stad: 'gemeente', ploeg: 'ploegen', team: 'ploegen', e_mail_ouder: 'email_ouder', lid_nr: 'lidnummer', lidnr: 'lidnummer',
};

export const MAX_RIJEN = 3000;
const WISSEN = 'WISSEN';
const NIEUW = 'nieuw';

// --- Naar het bestand ---------------------------------------------------------

// Excel voert een cel uit die met = + - of @ begint, en leden vullen hun eigen naam in.
// En van huisnummer 12/14 maakt het 12 december. Een ' ervoor houdt het bij tekst.
const GEVAARLIJK = /^[=@\t\r+-]/;
const DATUMACHTIG = /^(\d{1,2}[-/.]\d{1,4}|0\d+)$/;
const isTelefoon = (t) => /^\+\d[\d ]*$/.test(t);

export function voorExcel(waarde) {
  const t = String(waarde ?? '');
  return (GEVAARLIJK.test(t) && !isTelefoon(t)) || DATUMACHTIG.test(t) ? `'${t}` : t;
}

const uitExcel = (t) => (t.startsWith("'") && (GEVAARLIJK.test(t.slice(1)) || /^\d/.test(t.slice(1))) ? t.slice(1).trim() : t);

export const naamVan = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();
const ploegnaam = (t) => t.naam_kort || t.naam;

/** Eén rij per persoon, klaar voor csvSchrijven(). */
export function maakRijen({ personen, ouders, teams, spelers }) {
  const teamOp = new Map(teams.map((t) => [t.guid, t]));
  const emailOp = new Map(personen.map((p) => [p.id, p.email]));
  const perPersoon = (rijen, wie, wat) => {
    const m = new Map();
    for (const r of rijen) if (wat(r)) m.set(r[wie], [...(m.get(r[wie]) ?? []), wat(r)]);
    return m;
  };
  const oudersVan = perPersoon(ouders, 'kind_id', (o) => emailOp.get(o.ouder_id));
  const ploegenVan = perPersoon(spelers, 'persoon_id', (s) => teamOp.has(s.team_guid) && ploegnaam(teamOp.get(s.team_guid)));
  return personen
    .filter((p) => p.actief && !p.is_testpersoon)
    .map((p) => {
      const rij = { id: p.id, lidnummer: p.lid_nr, naam_bond: p.naam_vbl, email_ouder: (oudersVan.get(p.id) ?? []).join('; '), ploegen: (ploegenVan.get(p.id) ?? []).join('; ') };
      for (const v of VELDEN) rij[v] = p[v];
      return Object.fromEntries(KOLOMMEN.map((k) => [k, voorExcel(rij[k])]));
    });
}

// --- Uit het bestand ----------------------------------------------------------

/** De koppen in onze namen, en welke we niet kennen. */
export function herkenKolommen(koppen) {
  const naar = new Map();
  const onbekend = [];
  for (const kop of koppen) {
    const k = kop.trim().toLowerCase().replace(/[\s.-]+/g, '_');
    const naam = KOLOMMEN.includes(k) ? k : ANDERS[k];
    if (naam && ![...naar.values()].includes(naam)) naar.set(kop, naam);
    else if (kop.trim()) onbekend.push(kop.trim());
  }
  return { naar, onbekend };
}

/** Een datum zoals Excel ze bewaart (27/03/2012) naar jjjj-mm-dd. Wat geen datum is, blijft zoals het was. */
export function leesDatum(tekst) {
  const m = tekst.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : tekst;
}

const MAAND = /\d.*(jan|feb|mrt|maa|mar|apr|mei|mai|may|jun|jul|aug|sep|okt|oct|nov|dec)|(jan|feb|mrt|maa|mar|apr|mei|mai|may|jun|jul|aug|sep|okt|oct|nov|dec).*\d/i;
const lijst = (tekst, teken = /;/) => [...new Set(String(tekst ?? '').split(teken).map((t) => t.trim()).filter(Boolean))];
const teamsleutel = (t) => String(t ?? '').toLowerCase().replace(/\s+/g, '');
const zonderNullen = (t) => String(t ?? '').trim().replace(/^0+/, '');

/**
 * @param {Array<object>} rijen     uit csvLezen()
 * @param {object} nu               { personen, ouders, teams, spelers, enigeBeheerder }; personen ook wie inactief is,
 *                                  met de testpersoon: hun adres is bezet
 * @param {{ vandaag: string, nieuwId: () => string }} opties
 */
export function maakLedenplan(rijen, nu, { vandaag, nieuwId }) {
  const { naar, onbekend } = herkenKolommen(Object.keys(rijen[0] ?? {}));
  const plan = { nieuw: [], wijzigen: [], ouders: [], ploegen: [], overgeslagen: [], ongewijzigd: 0, onbekend };
  const sla = (regel, naam, reden) => plan.overgeslagen.push({ regel, naam, reden });

  const opId = new Map(nu.personen.map((p) => [p.id, p]));
  const opEmail = new Map(nu.personen.filter((p) => p.email).map((p) => [p.email.toLowerCase(), p]));
  const groepeer = (sleutel) => {
    const m = new Map();
    for (const p of nu.personen) if (!p.is_testpersoon && sleutel(p)) m.set(sleutel(p), [...(m.get(sleutel(p)) ?? []), p]);
    return m;
  };
  const opLidnr = groepeer((p) => zonderNullen(p.lid_nr));
  const opNaam = groepeer((p) => normaliseerNaam(naamVan(p)));

  // Wat iemand zelf weigerde (0.108.0), zet een bestand niet stil terug.
  const geweigerd = new Set((nu.geweigerd ?? []).map((g) => `${g.persoon_id}|${g.waarde}`));
  const gezien = new Map(); // persoon → regel
  const adressen = new Map(); // adres in dit bestand → id
  const nieuweNamen = new Map();
  const verder = []; // { id, naam, regel, rij }

  /** Wie is dit? Geeft { persoon }, { nieuw: true } of { reden }. */
  const herken = (rij, velden) => {
    if (rij.id && rij.id.toLowerCase() !== NIEUW) {
      const persoon = opId.get(rij.id);
      if (!persoon || persoon.is_testpersoon) return { reden: 'die id bestaat niet. Laat de id leeg voor een nieuw lid' };
      if (rij.lidnummer && persoon.lid_nr && zonderNullen(rij.lidnummer) !== zonderNullen(persoon.lid_nr)) {
        return { reden: `het lidnummer hoort niet bij deze id (${naamVan(persoon)}). Zijn de kolommen apart gesorteerd?` };
      }
      return { persoon };
    }
    const naam = normaliseerNaam(naamVan(velden));
    if (rij.lidnummer) {
      const zelfde = opLidnr.get(zonderNullen(rij.lidnummer)) ?? [];
      if (zelfde.length === 1) return { persoon: zelfde[0] };
    }
    const metAdres = velden.email && opEmail.get(velden.email.toLowerCase());
    if (metAdres) {
      if (normaliseerNaam(naamVan(metAdres)) === naam && !metAdres.is_testpersoon) return { persoon: metAdres };
      return { reden: `dat e-mailadres staat al bij ${naamVan(metAdres) || 'iemand anders'}. Is het van een ouder, zet het dan bij email_ouder` };
    }
    const zelfdeNaam = opNaam.get(naam) ?? [];
    const zelfde = zelfdeNaam.filter((p) => velden.geboortedatum && p.geboortedatum === velden.geboortedatum);
    if (zelfde.length === 1) return { persoon: zelfde[0] };
    if (rij.id) return { nieuw: true };
    if (zelfdeNaam.length) return { reden: 'er is al iemand met die naam. Neem de id over uit het gedownloade bestand, of zet nieuw bij id als het iemand anders is' };
    if (nieuweNamen.has(naam)) return { reden: `die naam staat ook op regel ${nieuweNamen.get(naam)}. Zet nieuw bij id als het iemand anders is` };
    return { nieuw: true };
  };

  rijen.forEach((ruw, i) => {
    const regel = i + 2; // rij 1 is de koptekst
    const rij = {};
    for (const [kop, naam] of naar) rij[naam] = uitExcel(ruw[kop] ?? '');

    const aangeboden = {};
    for (const v of VELDEN) {
      if (!rij[v]) continue;
      aangeboden[v] = rij[v] === WISSEN ? null : v === 'geboortedatum' ? leesDatum(rij[v]) : rij[v];
    }
    const { persoon, nieuw, reden } = herken(rij, aangeboden);
    const naam = naamVan({ ...(persoon ?? {}), ...aangeboden });
    if (reden) return sla(regel, naam, reden);
    if (persoon && gezien.has(persoon.id)) return sla(regel, naam, `deze persoon staat ook op regel ${gezien.get(persoon.id)}`);
    if (persoon) gezien.set(persoon.id, regel);
    if (persoon && !persoon.actief) return sla(regel, naam, 'staat op te verwijderen. Zet die persoon eerst terug op de fiche');

    const { velden, fouten } = klaarmaken(aangeboden, persoon);
    for (const v of ['nummer', 'bus']) if (MAAND.test(rij[v] ?? '')) fouten.push(`${v} '${rij[v]}' lijkt een datum: Excel heeft het veranderd`);
    if (velden.geboortedatum && (velden.geboortedatum > vandaag || velden.geboortedatum < '1900')) fouten.push('die geboortedatum kan niet');
    if (nieuw && (!velden.voornaam || !velden.achternaam)) fouten.push('een nieuw lid heeft een voornaam en een achternaam nodig');
    if (Object.values(velden).some((w) => w && w.length > 100)) fouten.push('hoogstens 100 tekens per veld');

    const gewijzigd = Object.keys(velden).filter((v) => (persoon?.[v] ?? null) !== velden[v]);
    // Enkel een hoofdletter anders is hetzelfde adres om aan te melden.
    const nieuwAdres = gewijzigd.includes('email') && velden.email !== (persoon?.email ?? '').toLowerCase();
    if (nieuwAdres && velden.email) {
      const bezet = opEmail.get(velden.email);
      if (bezet && bezet.id !== persoon?.id) fouten.push(`dat e-mailadres staat al bij ${naamVan(bezet) || 'iemand anders'}`);
      else if (adressen.has(velden.email)) fouten.push('dat e-mailadres staat twee keer in het bestand');
    }
    if (nieuwAdres && velden.email && persoon && geweigerd.has(`${persoon.id}|${velden.email}`)) fouten.push(GEWEIGERD);
    if (nieuwAdres && persoon?.email && persoon.id === nu.enigeBeheerder) fouten.push(ENIGE_BEHEERDER);
    if (fouten.length) return sla(regel, naam, [...new Set(fouten)].join('; '));

    const id = persoon?.id ?? nieuwId();
    if (nieuwAdres && velden.email) adressen.set(velden.email, id);
    if (nieuw) {
      nieuweNamen.set(normaliseerNaam(naam), regel);
      plan.nieuw.push({ id, naam: naamVan(velden), velden: { ...velden, lid_nr: rij.lidnummer || null } });
    } else if (gewijzigd.length) {
      plan.wijzigen.push({
        id,
        naam,
        velden: Object.fromEntries(gewijzigd.map((v) => [v, velden[v]])),
        verschil: gewijzigd.map((v) => ({ veld: v, was: persoon[v] ?? null, wordt: velden[v] })),
        ander_adres: Boolean(nieuwAdres && persoon.email),
      });
    }
    verder.push({ id, naam: naamVan({ ...(persoon ?? {}), ...velden }), regel, rij, gelijk: Boolean(persoon) && !gewijzigd.length });
  });

  koppelen(plan, verder, nu, { opEmail, opId, adressen, nieuwId, sla });
  return plan;
}

/** Ouders en ploegen, pas als alle personen gekend zijn: een ouder kan verderop in het bestand staan. */
function koppelen(plan, verder, nu, { opEmail, opId, adressen, nieuwId, sla }) {
  const gekoppeld = new Set(nu.ouders.map((o) => `${o.ouder_id}|${o.kind_id}`));
  const isKind = new Set(nu.ouders.map((o) => o.kind_id));
  const isOuder = new Set(nu.ouders.map((o) => o.ouder_id));
  const inPloeg = new Set(nu.spelers.map((s) => `${s.persoon_id}|${s.team_guid}`));
  const teamOp = new Map();
  for (const t of nu.teams) {
    for (const s of new Set([teamsleutel(t.naam_kort), teamsleutel(t.naam)])) if (s) teamOp.set(s, teamOp.has(s) ? null : t);
  }

  for (const { id, naam, regel, rij, gelijk } of verder) {
    let bij = 0;
    // Een komma mag ook: zo typt iemand twee adressen.
    for (const email of lijst(rij.email_ouder, /[;,]/).map((e) => e.toLowerCase())) {
      const bestaand = opEmail.get(email);
      let ouderId = adressen.get(email) ?? bestaand?.id;
      if (ouderId && gekoppeld.has(`${ouderId}|${id}`)) continue;
      if (!ouderId && (!/^[^@\s]+@[^@\s]+$/.test(email) || email.length > 100)) { sla(regel, naam, `ouder '${email}' is geen e-mailadres`); continue; }
      if (!ouderId && (nu.geweigerd ?? []).some((g) => g.waarde === email)) { sla(regel, naam, `ouder ${email}: ${GEWEIGERD}`); continue; }
      if (ouderId === id) { sla(regel, naam, 'iemand is niet zijn eigen ouder'); continue; }
      const ouder = opId.get(ouderId);
      if (ouder && (!ouder.actief || ouder.is_testpersoon)) { sla(regel, naam, `ouder ${email} staat op te verwijderen`); continue; }
      if (isKind.has(ouderId) || isOuder.has(id)) { sla(regel, naam, `ouder ${email}: die is zelf als kind gekoppeld, of dit lid is zelf ouder`); continue; }
      const nieuweOuder = !ouderId;
      if (nieuweOuder) { ouderId = nieuwId(); adressen.set(email, ouderId); }
      gekoppeld.add(`${ouderId}|${id}`);
      isKind.add(id);
      isOuder.add(ouderId);
      plan.ouders.push({ kind_id: id, ouder_id: ouderId, kind: naam, email, nieuw: nieuweOuder });
      bij += 1;
    }
    for (const ploeg of lijst(rij.ploegen)) {
      const team = teamOp.get(teamsleutel(ploeg));
      if (!team) { sla(regel, naam, team === null ? `ploeg '${ploeg}' is niet eenduidig` : `ploeg '${ploeg}' bestaat niet dit seizoen`); continue; }
      if (inPloeg.has(`${id}|${team.guid}`)) continue;
      inPloeg.add(`${id}|${team.guid}`);
      plan.ploegen.push({ persoon_id: id, team_guid: team.guid, naam, ploeg: ploegnaam(team) });
      bij += 1;
    }
    if (gelijk && !bij) plan.ongewijzigd += 1;
  }
}
