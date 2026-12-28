// Hoe laat is een ploeg ter plaatse voor een wedstrijd, en hoe laat vertrekt ze (0.82.0)?
//
// Beslist door Jurgen (28 december 2026): standaard 45 minuten vooraf, aan te passen per
// ploeg, en bij een uitwedstrijd komt de rijtijd erbij. Zuiver en gedeeld: het scherm,
// de agendalink en de berichten zeggen zo altijd hetzelfde uur.

const opMinuten = (uur) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(uur ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const alsUur = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** Naar beneden, op vijf minuten: de rijtijd is een schatting zonder files. */
const opVijf = (m) => Math.floor(m / 5) * 5;

/**
 * @param {{begin, thuis, afspraak_minuten, reistijd}} w  zoals uit de databank
 * @returns {{ter_plaatse: string, vertrek: string|null, rijtijd: number|null}|null}
 *   null als de ploeg geen uur wil tonen. Zonder rijtijd (thuis, of niet gekend) enkel het uur ter plaatse.
 */
export function afspraakVan({ begin, thuis, afspraak_minuten: vooraf, reistijd }) {
  const start = opMinuten(begin);
  if (!vooraf || start === null || start < vooraf) return null;
  const terPlaatse = start - vooraf;
  const rijden = thuis === 1 || thuis === true ? null : reistijd ?? null;
  const vertrek = rijden === null ? null : opVijf(terPlaatse - rijden);
  // Een vertrek op de vorige dag zou als een gewoon uur gelezen worden.
  const kan = vertrek !== null && vertrek >= 0;
  return { ter_plaatse: alsUur(terPlaatse), vertrek: kan ? alsUur(vertrek) : null, rijtijd: kan ? rijden : null };
}

/** 83 → '1 uur en 23 minuten'. */
function duur(m) {
  const min = (n) => `${n} ${n === 1 ? 'minuut' : 'minuten'}`;
  if (m < 60) return min(m);
  return `${Math.floor(m / 60)} uur${m % 60 ? ` en ${min(m % 60)}` : ''}`;
}

/** 'Ter plaatse om 13:15. Vertrekken om 12:35 (ongeveer 40 minuten rijden).' of leeg. */
export function afspraakTekst(a) {
  if (!a) return '';
  return `Ter plaatse om ${a.ter_plaatse}.${a.vertrek ? ` Vertrekken om ${a.vertrek} (ongeveer ${duur(a.rijtijd)} rijden).` : ''}`;
}
