// Kleine hulpjes rond Request en Response. Bewust dun: alles wat hier bij komt,
// komt in elke route terecht.

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
  });
}

export function fout(status, boodschap, extra = {}) {
  return json({ fout: boodschap, ...extra }, status);
}

export async function leesJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** Een stroom lezen, en stoppen zodra ze te groot is: dan null. Zo komt een te groot bestand nooit helemaal binnen. */
export async function leesHoogstens(stroom, grens) {
  const lezer = stroom.getReader();
  const stukken = [];
  let lengte = 0;
  for (;;) {
    const { done, value } = await lezer.read();
    if (done) break;
    lengte += value.byteLength;
    if (lengte > grens) {
      await lezer.cancel().catch(() => null);
      return null;
    }
    stukken.push(value);
  }
  const uit = new Uint8Array(lengte);
  let i = 0;
  for (const s of stukken) {
    uit.set(s, i);
    i += s.byteLength;
  }
  return uit;
}

/**
 * Hetzelfde verzoek met een inhoud van hoogstens `grens` bytes, of null als het er meer zijn (0.96.0).
 * Zegt het zelf hoe groot het is, dan houdt Cloudflare het daaraan. Zo niet, dan lezen we het hier.
 */
export async function begrensd(request, grens) {
  if (!request.body) return request;
  const gezegd = request.headers.get('content-length');
  if (gezegd !== null) return Number(gezegd) <= grens ? request : null;
  const inhoud = await leesHoogstens(request.body, grens);
  return inhoud && new Request(request.url, { method: request.method, headers: request.headers, body: inhoud });
}

// Een pad opdelen zonder lege stukken, zodat '/api/mij/' en '/api/mij'
// hetzelfde opleveren.
export function paddelen(pad) {
  return pad.split('/').filter(Boolean);
}
