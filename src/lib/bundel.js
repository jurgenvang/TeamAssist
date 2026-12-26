// Opdrachten aan de databank in één keer wegschrijven.
//
// Een Worker mag op het gratis plan duizend opdrachten aan D1 geven per
// aanroep, en alle geplande taken van hetzelfde uur zitten in één aanroep. Tot
// 0.60.1 schreven de synchronisaties elke wedstrijd apart weg. Toen het seizoen
// volliep, raakte de grens op bij de tweede taak van het uur — en omdat ook
// `taak_runs` en het logboek via D1 gaan, liet die taak geen spoor na.
//
// Een bundel (`batch`) telt als één opdracht, en is alles of niets.

// D1 geeft een bundel dertig seconden. Vijfhonderd kleine opdrachten halen dat
// ruim.
export const PER_BUNDEL = 500;

/** Voert de opdrachten uit in volgorde. Een lege lijst doet niets. */
export async function voerBundelUit(db, opdrachten) {
  for (let i = 0; i < opdrachten.length; i += PER_BUNDEL) {
    await db.batch(opdrachten.slice(i, i + PER_BUNDEL));
  }
}
