// Wat een coach per maand krijgt (S34, 0.88.0). Zuiver rekenwerk op wat de route aanlevert.
//
// Twee wegen: een vast bedrag voor de persoon in totaal, of per ploeg een tarief volgens
// zijn functie (hoofd- of assistent-coach) en zijn diploma. Het vaste bedrag gaat voor.
// Wat ontbreekt, staat nooit stil op nul: het houdt het afsluiten van de maand tegen.

export const DIPLOMAS = { geen: 'Geen diploma', initiator: 'Initiator', instructeur_b: 'Instructeur B', trainer_b: 'Trainer B', trainer_a: 'Trainer A' };
export const FUNCTIES = { hoofd: 'Hoofdcoach', assistent: 'Assistent-coach' };

/** Wat geldt er in deze maand: de laatste regel die al begonnen is. */
export function geldig(regels, maand) {
  return regels.filter((r) => r.vanaf <= maand).sort((a, b) => b.vanaf.localeCompare(a.vanaf))[0] ?? null;
}

/**
 * @param {string} maand 'jjjj-mm'
 * @param {object} bron
 * @param {Array} bron.rollen   { persoon_id, naam, diploma, team_guid, ploeg, functie }, één per coach en ploeg
 * @param {Array} bron.tarieven { functie, diploma, vanaf, bedrag_cent }
 * @param {Array} bron.vast     { persoon_id, vanaf, bedrag_cent }
 * @returns {{coaches: Array, totaalCent: number, onvolledig: number}}
 */
export function berekenCoaches(maand, { rollen, tarieven, vast }) {
  const per = new Map();
  for (const r of rollen) {
    const c = per.get(r.persoon_id) ?? { persoon_id: r.persoon_id, naam: r.naam, diploma: r.diploma ?? null, ploegen: [] };
    c.ploegen.push({ team_guid: r.team_guid, naam: r.ploeg, functie: r.functie ?? null });
    per.set(r.persoon_id, c);
  }
  const coaches = [...per.values()].map((c) => {
    const vastCent = geldig(vast.filter((v) => v.persoon_id === c.persoon_id), maand)?.bedrag_cent ?? null;
    const regels = [];
    const ontbreekt = [];
    if (vastCent !== null) regels.push({ soort: 'vast', ploeg: null, functie: null, diploma: null, cent: vastCent });
    else {
      for (const p of c.ploegen) {
        if (p.functie === 'geen') continue;
        if (!p.functie) { ontbreekt.push(`functie bij ${p.naam}`); continue; }
        if (!c.diploma) { if (!ontbreekt.includes('diploma')) ontbreekt.push('diploma'); continue; }
        const t = geldig(tarieven.filter((x) => x.functie === p.functie && x.diploma === c.diploma), maand);
        if (!t) { ontbreekt.push(`tarief voor ${FUNCTIES[p.functie].toLowerCase()} met ${DIPLOMAS[c.diploma].toLowerCase()}`); continue; }
        regels.push({ soort: 'diploma', ploeg: p.naam, functie: p.functie, diploma: c.diploma, cent: t.bedrag_cent });
      }
    }
    return { ...c, vast_cent: vastCent, regels, ontbreekt: [...new Set(ontbreekt)], totaal_cent: regels.reduce((s, r) => s + r.cent, 0) };
  }).sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
  return { coaches, totaalCent: coaches.reduce((s, c) => s + c.totaal_cent, 0), onvolledig: coaches.filter((c) => c.ontbreekt.length).length };
}

/** 'Hoofdcoach U14 A (Trainer B)' of 'Vast bedrag'. */
export const regelTekst = (r) => (r.soort === 'vast' ? 'Vast bedrag' : `${FUNCTIES[r.functie] ?? r.functie} ${r.ploeg} (${DIPLOMAS[r.diploma] ?? r.diploma})`);
