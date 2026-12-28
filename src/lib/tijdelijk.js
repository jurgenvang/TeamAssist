// Iets kort onthouden zonder databank (0.94.0): in het geheugen van Cloudflare zelf, dat
// het na de opgegeven tijd vanzelf weggooit. Voor wat we bij een ander opvragen en niet
// willen bewaren.
//
// Een eigen naam en een adres dat niet bestaat: zo kan niemand er van buitenaf bij, ook niet
// wie de sleutel raadt. Zonder dat geheugen (in de tests) onthoudt het gewoon niets.

const NAAM = 'teamassist-tijdelijk';
const adres = (sleutel) => `https://tijdelijk.invalid/${encodeURIComponent(sleutel)}`;

export async function leesTijdelijk(sleutel) {
  try {
    const r = await (await caches.open(NAAM)).match(adres(sleutel));
    return r ? await r.json() : undefined;
  } catch {
    return undefined;
  }
}

export async function bewaarTijdelijk(sleutel, waarde, seconden) {
  try {
    await (await caches.open(NAAM)).put(adres(sleutel), new Response(JSON.stringify(waarde), { headers: { 'content-type': 'application/json', 'cache-control': `max-age=${seconden}` } }));
  } catch { /* dan de volgende keer opnieuw vragen */ }
}
