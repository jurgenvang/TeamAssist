// Zonder internet (C23 en C34, 0.88.0): in een zaal in een kelder is er vaak geen ontvangst.
//
// De app onthoudt op dit toestel wat ze laatst ophaalde: wie je bent, je agenda, je
// lidkaart, het programma van je ploeg en de aanwezigheid van een training. Wat je dan aanduidt, wacht hier en
// vertrekt zodra er weer verbinding is. Dit bestand kent geen netwerk en geen scherm:
// api.js beslist wanneer, schermen/offline.js zegt het.
//
// Zo weinig mogelijk en zo kort mogelijk: niet waarom iemand afwezig is of uitgesloten
// werd, hoogstens zeven dagen, en weg bij het afmelden of als iemand anders zich aanmeldt.

const OPSLAG = 'teamassist.offline';
const CONFIG = 'teamassist.config';
export const DAGEN = 7;
const MAX_LIJSTEN = 20;

const BEWAARD = [/^\/api\/mij$/, /^\/api\/mij\/(agenda|lidkaart)$/, /^\/api\/ploegen$/, /^\/api\/admin\/(trainingen|wedstrijden)\?team=[^&]+$/, /^\/api\/admin\/aanwezigheid\?soort=(training|wedstrijd)&activiteit=\d+$/];
const WACHTBAAR = ['/api/aanwezigheid/opgave', '/api/admin/aanwezigheid/vaststellen'];

export const magWachten = (pad) => WACHTBAAR.includes(pad);
export const teOnthouden = (pad) => BEWAARD.some((r) => r.test(pad));

const leeg = () => ({ persoon: null, antwoorden: {}, wachtrij: [], mislukt: [] });

function lees() {
  try {
    const s = JSON.parse(localStorage.getItem(OPSLAG) || 'null');
    return s?.antwoorden ? s : leeg();
  } catch {
    return leeg();
  }
}

function schrijf(s) {
  try {
    localStorage.setItem(OPSLAG, JSON.stringify(s));
    return true;
  } catch {
    return false; // geen opslag of geen plaats: dan werkt enkel dit niet
  }
}

export function wisOffline() {
  try { localStorage.removeItem(OPSLAG); } catch { /* niets bewaard */ }
}

/** Zonder de redenen: dat kan over ziekte gaan, en hoort niet op een toestel te blijven staan. */
const zonderRedenen = (body) => (Array.isArray(body.spelers)
  ? { ...body, spelers: body.spelers.map(({ opgave_reden, opgave_toelichting, uitgesloten_reden, ...rest }) => rest) }
  : body);

export function onthoud(pad, body, nu = Date.now()) {
  if (!teOnthouden(pad) || !body) return;
  let s = lees();
  if (pad === '/api/mij') {
    // Iemand anders op dit toestel: niets van de vorige blijft.
    if (s.persoon !== body.persoon?.id) s = { ...leeg(), persoon: body.persoon?.id ?? null };
  }
  if (!s.persoon) return;
  const oud = nu - DAGEN * 86_400_000;
  const over = Object.entries({ ...s.antwoorden, [pad]: { op: nu, body: zonderRedenen(body) } })
    .filter(([, a]) => a.op > oud).sort((a, b) => b[1].op - a[1].op);
  let lijsten = 0;
  s.antwoorden = Object.fromEntries(over.filter(([p]) => !p.includes('?') || (lijsten += 1) <= MAX_LIJSTEN));
  schrijf(s);
}

/** Wat er laatst stond, met wat nog wacht er al in. Null als er niets (bruikbaars) is. */
export function uitGeheugen(pad, nu = Date.now()) {
  const a = lees().antwoorden[pad];
  return a && a.op > nu - DAGEN * 86_400_000 ? { op: a.op, body: metWachtrij(pad, a.body) } : null;
}

const sleutel = ({ pad, body: b }) => `${pad} ${b.soort} ${b.activiteit_id} ${b.persoon_id}`;

/** Bewaart een aanduiding voor later. Eén per persoon en activiteit: de laatste telt. */
export function zetInWacht(pad, body, nu = Date.now()) {
  const s = lees();
  if (!s.persoon || !magWachten(pad)) return false;
  const nieuw = { pad, body, sinds: nu };
  s.wachtrij = [...s.wachtrij.filter((w) => sleutel(w) !== sleutel(nieuw)), nieuw];
  return schrijf(s);
}

export const wachtrij = () => lees().wachtrij;
export const mislukt = () => lees().mislukt;

/** Klaar met deze: doorgestuurd, of geweigerd met een reden. */
export function uitWacht(w, reden = null) {
  const s = lees();
  // Intussen opnieuw aangetikt? Dan blijft de nieuwere staan.
  s.wachtrij = s.wachtrij.filter((x) => !(sleutel(x) === sleutel(w) && x.sinds === w.sinds));
  if (reden) s.mislukt = [...s.mislukt, reden].slice(-5);
  schrijf(s);
}

export function misluktGezien() {
  schrijf({ ...lees(), mislukt: [] });
}

/** Wat nog wacht, verwerkt in wat de server gaf: anders lijkt je tik verloren. */
export function metWachtrij(pad, body, rij = wachtrij()) {
  if (!body || !rij.length) return body;
  if (pad === '/api/mij/agenda' && body.agenda) {
    const van = new Map(rij.filter((w) => w.pad === WACHTBAAR[0]).map((w) => [`${w.body.soort} ${w.body.activiteit_id} ${w.body.persoon_id}`, w.body]));
    return { ...body, agenda: body.agenda.map((it) => {
      const w = van.get(`${it.soort} ${it.id} ${it.voor?.id}`);
      return w ? { ...it, opgave_status: w.status, opgave_reden: w.reden ?? null } : it;
    }) };
  }
  const lijst = /soort=(\w+)&activiteit=(\d+)$/.exec(pad);
  if (lijst && body.spelers) {
    const van = new Map(rij.filter((w) => w.pad === WACHTBAAR[1] && w.body.soort === lijst[1] && String(w.body.activiteit_id) === lijst[2]).map((w) => [w.body.persoon_id, w.body.status]));
    return { ...body, spelers: body.spelers.map((s) => (van.has(s.id) ? { ...s, vaststelling_status: van.get(s.id) } : s)) };
  }
  return body;
}

/** De instellingen van de app zelf: publiek, en nodig om te kunnen starten. */
export const configBewaren = (c) => { try { localStorage.setItem(CONFIG, JSON.stringify(c)); } catch { /* dan niet */ } };
// De huisstijl van de club: niets persoonlijks, en ook nodig voor het aanmelden. Blijft dus na afmelden (0.98.4).
const HUISSTIJL = 'teamassist.huisstijl';
export const huisstijlBewaren = (h) => { try { localStorage.setItem(HUISSTIJL, JSON.stringify(h)); } catch { /* dan niet */ } };
export const huisstijlBewaard = () => { try { return JSON.parse(localStorage.getItem(HUISSTIJL) || 'null'); } catch { return null; } };
export const configBewaard = () => { try { return JSON.parse(localStorage.getItem(CONFIG) || 'null'); } catch { return null; } };
