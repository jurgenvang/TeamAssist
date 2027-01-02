// Welke club hoort bij dit adres? (S32, 0.85.0)
//
// Eén Worker voor alle clubs, met een eigen D1-databank per club. De club volgt uit
// het adres waarop iemand de app opent, en nergens anders uit: niet uit een header,
// niet uit de aanmelding. Alles achter index.js krijgt enkel de databank van die ene
// club te zien, dus een vergeten filter kan nooit leden van een andere club tonen.
//
// Een club erbij: README, "Een club erbij". Elke club staat hier én in wrangler.toml
// (haar databank en haar uurwerk); test/clubs.test.mjs kijkt na of dat klopt.
//
// `cron`: elke club heeft haar eigen minuut, dus haar eigen aanroep. De grenzen van
// Cloudflare (1000 databankopdrachten, 50 oproepen naar buiten) gelden per aanroep:
// samen zouden twee clubs ze delen. Het gratis plan kent vijf uurwerken per account.
//
// `uid`: het kenmerk in de agendafeed. Dat van de eerste club is het adres van vroeger
// en mag nooit veranderen: anders staat elke afspraak dubbel in iemands agenda.

/**
 * De demo (S110, 0.114.0): een club met verzonnen gegevens, waar niets naar buiten gaat.
 * Zie src/demo/. Ze krijgt van de omgeving enkel wat in omgevingVan() met naam genoemd staat.
 */
export const DEMO = { code: 'demo', binding: 'DB_DEMO', cron: '1 * * * *', adressen: ['demo.clubassist.org'], demo: true };

export const CLUBS = [
  {
    code: 'leuvenbears',
    binding: 'DB',
    cron: '0 * * * *',
    adressen: ['leuvenbears.clubassist.org', 'teamassist.clubassist.org'],
    uid: 'teamassist.clubassist.org',
  },
  // Pas aanzetten samen met haar databank en haar uurwerk in wrangler.toml: anders mislukt elke
  // deploy. Zet de streepjes weg op de drie plaatsen (README, "De demo").
  // DEMO,
];

const VAN_YOASSIST = ['yoassist.org', 'www.yoassist.org'];

/**
 * De club van een adres, of null. Zolang er maar één club is, is het altijd die:
 * dan kan er niets verwisseld worden, en blijft de app werken op een nieuw adres dat
 * hier nog niet staat. Vanaf twee clubs moet een adres gekend zijn; raden zou iemand
 * bij de verkeerde club brengen.
 */
export function clubVoorAdres(hostnaam, clubs = CLUBS) {
  if (clubs.length === 1) return clubs[0];
  const host = String(hostnaam).toLowerCase();
  const gevonden = clubs.find((c) => c.adressen.includes(host));
  if (gevonden) return gevonden;
  // yoassist.org, het nooddres van Cloudflare en een ontwikkelcomputer horen bij de eerste club.
  if (VAN_YOASSIST.includes(host) || host.endsWith('.workers.dev') || host === 'localhost') return clubs[0];
  return null;
}

/**
 * De club van een binnenkomende mail: `vbl-gent@clubassist.org` is voor de club met
 * code `gent`. Zonder code: de eerste club, want haar adres bestond al.
 */
export function clubVoorMail(naar, clubs = CLUBS) {
  const voor = String(naar ?? '').toLowerCase().split('@')[0];
  return clubs.find((c) => voor.endsWith(`-${c.code}`) || voor.endsWith(`+${c.code}`)) ?? clubs[0];
}

/** De club van een uurwerk. Een onbekend uurwerk doet niets: dubbel lopen betekent dubbele berichten. */
export function clubVoorCron(cron, clubs = CLUBS) {
  if (clubs.length === 1) return clubs[0];
  return clubs.find((c) => c.cron === cron) ?? null;
}

/**
 * Wat de rest van de app van de omgeving te zien krijgt: de databank van deze club
 * als `DB`, en geen spoor van die van een andere.
 */
export function omgevingVan(env, club, clubs = CLUBS) {
  // De demo: enkel wat hier staat. Een sleutel die er later bij komt, krijgt ze dus nooit vanzelf.
  if (club.demo) return { DB: env[club.binding], CLUB: club, ASSETS: env.ASSETS, DEMO_WACHTWOORD: env.DEMO_WACHTWOORD, ELDERS: async () => false };
  const eigen = { ...env };
  for (const c of clubs) delete eigen[c.binding];
  delete eigen.DEMO_WACHTWOORD;
  eigen.DB = env[club.binding];
  eigen.CLUB = club;
  // De sleutel van de externe API opent de aanduidingen van een club, met namen. Een
  // andere club krijgt dus haar eigen sleutel, en nooit stil die van de eerste.
  if (club !== clubs[0]) eigen.EXTERN_API_SLEUTEL = env[`EXTERN_API_SLEUTEL_${club.code.toUpperCase()}`];
  if (club !== clubs[0]) eigen.MELDINGEN_SLEUTEL = env[`MELDINGEN_SLEUTEL_${club.code.toUpperCase()}`];
  // Is dit account ook in een andere club in gebruik? Enkel ja of nee, voor wie het bij
  // Supabase wil wissen (S14, 0.88.0): de databank van een ander krijgt niemand te zien.
  eigen.ELDERS = async (sub) => {
    for (const c of clubs) {
      if (c !== club && env[c.binding] && (await env[c.binding].prepare(`SELECT 1 AS ja FROM accounts WHERE sub = ?`).bind(sub).first())) return true;
    }
    return false;
  };
  return eigen;
}

/** Het kenmerk achter @ in de agendafeed. Nummers van trainingen komen in elke club voor. */
export const agendakenmerk = (club) => club?.uid ?? (club ? `${club.code}.clubassist.org` : CLUBS[0].uid);
