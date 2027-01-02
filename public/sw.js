// Service worker voor TeamAssist (0.29.0, uit YOAssist).
//
// Doet twee dingen: pushmeldingen tonen, en een kopie van de app op het toestel houden.
//
// Eerst het net, het toestel enkel als er geen antwoord komt (0.98.4, keuze van Jurgen). Van
// 0.95.2 tot 0.98.3 opende de app altijd van het toestel, en dan bleef je een oude versie zien
// tot de nieuwe volledig binnen was. Nu:
//  - de pagina komt van het net, en is dus altijd de nieuwste. Komt er na GEDULD niets, of is er
//    geen verbinding, dan opent de kopie;
//  - de kopie wordt op de achtergrond opgehaald, nadat de app open is ('vul', uit js/schil.js).
//    Een set telt pas als elk bestand klopt met zijn controlegetal; tot dan blijft de vorige;
//  - de pagina uit de kopie vraagt haar bestanden onder /bewaard/<set>/. Zo lopen er nooit twee
//    versies door elkaar, ook niet als de browser de service worker tussendoor stillegt.
//
// Wie luistert naar 'fetch', krijgt elk verzoek van de pagina, ook als hij er niets mee doet.
// Loopt de service worker vast, dan wacht elk verzoek op hem, en WebKit zet daar voor een gewoon
// verzoek geen grens op (ServiceWorkerFetchTask.cpp; 0.98.3). Daarom gaat bij wie dat kan (iOS 27,
// Chrome 123) alles buiten de kopie rechtstreeks naar het net, en is de pagina een wedloop. Een
// iPhone die het niet kan, krijgt geen kopie: zonder 'fetch' slaat WebKit de service worker over.
// Meldingen blijven daar werken, openen zonder internet niet.

// bestanden:begin — niet met de hand: node tools/genereer-preload.mjs
const SET = 'toestel-0.114.0-61b33723';
const BESTANDEN = {
 "/": "34a706774083e565",
 "/icoon/apple-touch-icon.png": "8d99222b469c6954",
 "/icoon/favicon-32.png": "79ec1d2bae65138e",
 "/icoon/icoon-192.png": "20ed3275be36df19",
 "/icoon/icoon-512-maskable.png": "e01bda4caec944cb",
 "/icoon/icoon-512.png": "922ce17899048b14",
 "/js/afdruk.js": "b24c0d6cd133da32",
 "/js/afspraak.js": "81bdb41167a224a7",
 "/js/antwoord-tekst.js": "ad607e52294d796f",
 "/js/antwoord.js": "1a7663de52069b7b",
 "/js/api.js": "f3f47d2ce86e72d5",
 "/js/app.js": "6dd428d1e0c09478",
 "/js/backup.js": "b480c379439bce6a",
 "/js/bankbestand.js": "d93815252b5f448d",
 "/js/bestand.js": "2a63bcde65f31988",
 "/js/bevestig.js": "e5ed7fc6a2e71ea5",
 "/js/clubs.js": "502035351f474d20",
 "/js/contact.js": "c195540c1a2a1e19",
 "/js/contactvelden.js": "a8ff7927095daff1",
 "/js/handleiding-delen.js": "0435f3c14e03431f",
 "/js/handleiding.js": "c06b5b381482d0e8",
 "/js/huisstijl.js": "fc9425250011f507",
 "/js/hulp.js": "bb913180a56087dd",
 "/js/iconen.js": "7894b65968954c93",
 "/js/kaart.js": "8c64694c34f7f2db",
 "/js/menu.js": "2700331b89ae77fd",
 "/js/nachtbackup.js": "7410d5ffc1ae0124",
 "/js/navigatie.js": "309590d780c1015f",
 "/js/officials-hulp.js": "c9b05fd9797e1eb7",
 "/js/offline.js": "c88ecfbd24df1865",
 "/js/paneel.js": "8fa51edd5a22bfef",
 "/js/passkey.js": "002df939cb2baa85",
 "/js/platform-tekst.js": "e40064f406d7b365",
 "/js/platform.js": "39816fc750d876ec",
 "/js/privacy-tekst.js": "c4eabc260b983ff7",
 "/js/privacy.js": "0b67b008c11e7273",
 "/js/qr.js": "1b74a7daeadb5112",
 "/js/schermen/aandacht.js": "bb8a8c5b0d46d4d6",
 "/js/schermen/aanduidingen.js": "8508a80cb1a1aa98",
 "/js/schermen/aanmelden-als.js": "127f3919588ae0d5",
 "/js/schermen/aanmelden.js": "3fa3fafda0edd22c",
 "/js/schermen/aanmeldingen.js": "a92297e3feeccd78",
 "/js/schermen/aanvullen.js": "a522d6e09739bf22",
 "/js/schermen/aanwezigheid-beheer.js": "034f2a516314b965",
 "/js/schermen/activiteiten.js": "112b4157d4f540e7",
 "/js/schermen/afwezig.js": "3c5596c877b13238",
 "/js/schermen/agenda-weergave.js": "37ea1467c58070ce",
 "/js/schermen/agenda.js": "72d4bf33606dc6e8",
 "/js/schermen/agendalink.js": "840797673572041e",
 "/js/schermen/appmeldingen.js": "494fb8f0fe6d24aa",
 "/js/schermen/backup.js": "62b874becafd1bb5",
 "/js/schermen/bereik.js": "5f642589595cb585",
 "/js/schermen/berichten.js": "20e47adf81508624",
 "/js/schermen/blijven-beheer.js": "11c60a2503ac82f7",
 "/js/schermen/blijven.js": "a0e128308c1566c6",
 "/js/schermen/bondaccount.js": "b3fc4a448c70ea65",
 "/js/schermen/bus.js": "b2009e6ec6b680f1",
 "/js/schermen/cijfers.js": "c261f120d3c605ae",
 "/js/schermen/clubinfo.js": "d0d7cd0695b1f6f6",
 "/js/schermen/cluboverzicht.js": "220708eb60960360",
 "/js/schermen/clubvragen.js": "0371caed7f15da15",
 "/js/schermen/demo.js": "defe536e345e155f",
 "/js/schermen/diagnose.js": "a74e9c27f59fc569",
 "/js/schermen/documenten.js": "6caa80d17327e7e4",
 "/js/schermen/eigen-wedstrijden.js": "e9b166f6723c792a",
 "/js/schermen/gezin.js": "cdb311c3c32240f7",
 "/js/schermen/heenenterug.js": "5654455e458018f0",
 "/js/schermen/herinner.js": "e224a86b7d4e3dbd",
 "/js/schermen/indeling.js": "710e4a165f0dfc8e",
 "/js/schermen/instellingen.js": "fcd57fb1454c8112",
 "/js/schermen/ledenbestand.js": "1a37d0b26f48c5a5",
 "/js/schermen/ledentoewijzen.js": "54f86bc80f35b9b7",
 "/js/schermen/lidgeld-beheer.js": "085c823fc84afdf3",
 "/js/schermen/lidgeld.js": "d6e449ad27f60bb2",
 "/js/schermen/lidkaart.js": "a6ddbdfa6c399474",
 "/js/schermen/logboek.js": "e789e9b6380b4aad",
 "/js/schermen/mails.js": "e49e305b1edc5295",
 "/js/schermen/mededeling-beheer.js": "3fcd6888fed1a403",
 "/js/schermen/meekijken.js": "ff3b83787ebe7d19",
 "/js/schermen/meelezen.js": "a9c756129d863216",
 "/js/schermen/melden.js": "b8e7ff674164377f",
 "/js/schermen/meldingen.js": "3ac90b488dae2304",
 "/js/schermen/mijn-gegevens.js": "fa75884ddce3ec9c",
 "/js/schermen/mijn-ploegen.js": "ee9b67f5b0070ec0",
 "/js/schermen/mijn-vergoeding.js": "efb550db0a939acd",
 "/js/schermen/mijnclub.js": "36cf6807461881b9",
 "/js/schermen/modules.js": "592f28e1fb34388d",
 "/js/schermen/nachtbackup.js": "1cb556019c1846ab",
 "/js/schermen/nota.js": "143c6ff4494cea66",
 "/js/schermen/officials-beheer.js": "967d76c319ea6e64",
 "/js/schermen/officials-voorkeuren.js": "805931d9d28a21a3",
 "/js/schermen/offline.js": "bf028ce8bae3e694",
 "/js/schermen/opkomst.js": "d4a91b9b992db0b4",
 "/js/schermen/oudervragen.js": "ae6720d35d3afc6f",
 "/js/schermen/personen.js": "428d7c861e450b17",
 "/js/schermen/persoon.js": "b5864015a11741e5",
 "/js/schermen/ploeg-bericht.js": "544fd0e70e230e06",
 "/js/schermen/ploeg-spelers.js": "231789c17c9a8a13",
 "/js/schermen/ploeg.js": "7ce82f1aeb6cca27",
 "/js/schermen/ploegen.js": "09b46fe7a3a01f14",
 "/js/schermen/privacy.js": "eafcf4c84f32ba6d",
 "/js/schermen/regio.js": "68dcc98895ab406c",
 "/js/schermen/reistijden.js": "9a394e98c6ac98cc",
 "/js/schermen/rollen.js": "ac9f113335e78bf5",
 "/js/schermen/rondleiding.js": "fd681b6e11b1ef4f",
 "/js/schermen/samenvoegen.js": "d74b18cf182a53c4",
 "/js/schermen/seizoen.js": "8a291252a377667c",
 "/js/schermen/sleutels.js": "e4a2c5cd94b1818f",
 "/js/schermen/sms.js": "17747b40d297c63d",
 "/js/schermen/testgegevens.js": "5cdae848e53aeb92",
 "/js/schermen/testrol.js": "ee26a186864c8e03",
 "/js/schermen/thuisdag.js": "767b42c327d453ce",
 "/js/schermen/toestellen.js": "47b80f7b21724f10",
 "/js/schermen/toestemming.js": "702f65374d61dc76",
 "/js/schermen/training-wijzigen.js": "62f7e007131b4ae7",
 "/js/schermen/trainingen.js": "1531c4fbe75f62be",
 "/js/schermen/trainingsplan.js": "21537952b153c698",
 "/js/schermen/trainingsstart.js": "8979fe47f6114b6d",
 "/js/schermen/vergoeding-coaches.js": "88f5146b18e2ee58",
 "/js/schermen/vergoedingen-club.js": "3bd0c9284bae3240",
 "/js/schermen/verloop.js": "773b87992c1ccfa8",
 "/js/schermen/vervoer.js": "89a686e4864fa0f3",
 "/js/schermen/voorkeuren.js": "e0a93e007c78efc8",
 "/js/schermen/vrijespelers.js": "f93e34a6c685afe0",
 "/js/schermen/website.js": "7f5b13fa84cb5b32",
 "/js/schermen/welkom.js": "11ac66a28bbc296f",
 "/js/schermen/wisselschema.js": "ce2d4aaade4f4ff8",
 "/js/schermen/zaalbeheer.js": "0132384aaa91e9b5",
 "/js/schermen/zaaltoekennen.js": "829b380d088b2166",
 "/js/schermen/zaalweek.js": "061d2964e21aae17",
 "/js/schil.js": "3377ec7f87cd0f7f",
 "/js/slang.js": "99a348b45d16161c",
 "/js/taal.js": "6765664504ece480",
 "/js/talen/en.js": "f98bebeb98c65246",
 "/js/talen/fr.js": "f2371ddeb5715fe0",
 "/js/teller.js": "36fa3103b6633cb6",
 "/js/terug.js": "53024970f0bb86c5",
 "/js/traag.js": "15dc8ba3faf5f284",
 "/js/vertaal.js": "4f85b820efd517ca",
 "/js/vraag.js": "1700c01fd846e418",
 "/js/vroeg.js": "90d5961514952632",
 "/js/wedstrijden-tekst.js": "aa8eb979346c07e9",
 "/js/wedstrijden.js": "c66624d5964392ec",
 "/js/werk.js": "c62325427f8f8451",
 "/manifest.json": "b96c2bba806a6296",
 "/stijl.css": "499b5f7c1204b42c"
};
// bestanden:einde

const EIGEN_WEG = 'addRoutes' in (self.InstallEvent?.prototype ?? {});
const WEBKIT = /AppleWebKit/.test(self.navigator?.userAgent ?? '') && !/Chrom|Edg/.test(self.navigator.userAgent);
const BEWAART = EIGEN_WEG || !WEBKIT;

const WEGEN = [
  { condition: { urlPattern: '/bewaard/*' }, source: 'fetch-event' },
  { condition: { urlPattern: '/', requestMode: 'navigate' }, source: 'race-network-and-fetch-handler' },
  { condition: { urlPattern: '/*' }, source: 'network' },
];

const TEGELIJK = 6;
// Zo lang krijgt het net voor de pagina. Daarna de kopie.
const GEDULD = 3000;
// En zo lang elk bestand van de kopie, op de achtergrond.
const HOOGSTENS = 20000;

const hex = (buffer) => [...new Uint8Array(buffer)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Cloudflare zet soms een eigen script vlak voor </body> (JavaScript Detections, 1 januari 2027), en
 * dan klopt het controlegetal van de pagina nooit meer. Haal precies dat script eruit: wat overblijft,
 * moet nog altijd tot op de letter onze pagina zijn.
 */
const zonderCloudflare = (buffer) => new TextEncoder().encode(new TextDecoder('utf-8', { ignoreBOM: true }).decode(buffer)
  .replace(/<script>(?:(?!<\/script>)[^])*\/cdn-cgi\/challenge-platform\/(?:(?!<\/script>)[^])*<\/script>/, '')).buffer;

async function haal(pad) {
  const r = await fetch(pad, { cache: 'no-cache', ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(HOOGSTENS) } : {}) });
  if (!r.ok) throw new Error(`${pad}: ${r.status}`);
  const ruw = await r.arrayBuffer();
  const inhoud = pad === '/' ? zonderCloudflare(ruw) : ruw;
  // Vlak na een nieuwe versie geeft het net soms nog een oud bestand.
  if (hex(await crypto.subtle.digest('SHA-256', inhoud)) !== BESTANDEN[pad]) throw new Error(`${pad}: andere versie`);
  const koppen = new Headers(r.headers);
  // De inhoud is al uitgepakt.
  koppen.delete('content-encoding');
  koppen.delete('content-length');
  return [pad, new Response(inhoud, { headers: koppen })];
}

// Enkel de taal van dit toestel (S125, 0.109.0): talen die hier niemand leest, waren een vijfde van de kopie.
const taalVan = (pad) => /^\/js\/talen\/(\w+)\.js$/.exec(pad)?.[1];

/** De pagina van de kopie haalt ook haar bestanden uit die kopie. De modules verwijzen zelf relatief. */
const naarKopie = (html) => html.replace(/(href|src)="(\/(?:js\/|stijl\.css))/g, `$1="/bewaard/${SET}$2`);

async function vul(taal) {
  const set = await caches.open(SET);
  if (!(await set.match('/'))) {
    const paden = Object.keys(BESTANDEN).filter((pad) => !taalVan(pad) || taalVan(pad) === taal);
    const binnen = [];
    while (paden.length) binnen.push(...(await Promise.all(paden.splice(0, TEGELIJK).map(haal))));
    for (const [pad, r] of binnen.filter(([pad]) => pad !== '/')) await set.put(pad, r);
    // De pagina als laatste: staat zij er, dan staat alles er.
    const pagina = binnen.find(([pad]) => pad === '/')[1];
    await set.put('/', new Response(naarKopie(await pagina.text()), { headers: pagina.headers }));
  }
  // Koos iemand daarna een andere taal, dan komt die er bij het volgende openen bij.
  const eigen = Object.keys(BESTANDEN).find((pad) => taal && taalVan(pad) === taal);
  if (eigen && !(await set.match(eigen))) await set.put(...(await haal(eigen)));
  await ruimOp((naam) => naam !== SET);
}
let bezig = null;
const vulEens = (taal) => { bezig ??= vul(taal).catch(() => {}).finally(() => { bezig = null; }); return bezig; };

const ruimOp = async (weg) => Promise.all((await caches.keys()).filter((n) => /^toestel-/.test(n) && weg(n)).map((n) => caches.delete(n)));

/** De pagina uit de kopie: van deze versie, of van de vorige zolang deze niet volledig is. */
async function bewaardePagina() {
  const namen = (await caches.keys()).filter((n) => /^toestel-/.test(n)).sort((a, b) => (b === SET) - (a === SET));
  for (const naam of namen) {
    const r = await (await caches.open(naam)).match('/');
    if (r) return r;
  }
  return null;
}

async function pagina(request) {
  const net = fetch(request);
  const kopie = () => bewaardePagina().catch(() => null);
  try {
    const r = await Promise.race([net, new Promise((klaar) => setTimeout(klaar, GEDULD))]);
    if (r && r.status < 500) return r;
    return (await kopie()) ?? r ?? await net;
  } catch (fout) {
    const r = await kopie();
    if (r) return r;
    throw fout;
  }
}

async function uitKopie(url) {
  const [, , naam, ...rest] = url.pathname.split('/');
  const pad = `/${rest.join('/')}`;
  return (await (await caches.open(naam)).match(pad).catch(() => null)) ?? fetch(pad);
}

if (BEWAART) self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/bewaard/toestel-')) event.respondWith(uitKopie(url));
  else if (request.mode === 'navigate' && url.pathname === '/') event.respondWith(pagina(request));
});

// Meteen klaar: de pagina komt toch van het net, en wie meldingen aanzet, wacht hierop.
self.addEventListener('install', (e) => {
  const wegen = BEWAART && e.addRoutes ? e.addRoutes(WEGEN) : null;
  e.waitUntil(Promise.resolve(wegen).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(
  // De sets van voor 0.98.4 heten schil-…: hun pagina kent /bewaard/ niet.
  caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => /schil/.test(n)).map((n) => caches.delete(n))))
    .then(() => (BEWAART ? null : ruimOp(() => true)))
    .catch(() => {})
    .then(() => self.clients.claim())
));

self.addEventListener('message', (event) => {
  if (event.data?.type === 'vul' && BEWAART) event.waitUntil(vulEens(event.data.taal));
});

// Het cijfer op het icoon (C54, 0.97.0; zie js/teller.js). De app legt de juiste stand
// klaar; zolang ze dicht is, telt elke melding er één bij.
async function telBij() {
  try {
    const bak = await caches.open('teller');
    const n = (Number(await (await bak.match('/teller'))?.text()) || 0) + 1;
    await bak.put('/teller', new Response(String(n)));
    await self.navigator.setAppBadge?.(n);
  } catch {
    // Geen cijfer is geen reden om de melding zelf niet te tonen.
  }
}

self.addEventListener('push', (event) => {
  let gegevens = { titel: 'TeamAssist', tekst: '' };
  try {
    if (event.data) gegevens = { ...gegevens, ...event.data.json() };
  } catch {
    // Geen leesbare inhoud: toch iets tonen. De browser eist een melding na
    // een push; zwijgen kost op termijn het abonnement.
    gegevens.tekst = 'Er is een nieuw bericht in TeamAssist.';
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(gegevens.titel, {
        body: gegevens.tekst,
        // Geen `tag`: met een vast label verving elke melding de vorige zonder geluid of
        // banner, en een ongelezen bericht was dan weg (0.77.1).
        icon: '/icoon/icoon-192.png',
      }),
      telBij(),
      // Staat de app al open, dan hoeft het bolletje niet te wachten tot de
      // volgende verversing.
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((vensters) => {
        for (const venster of vensters) venster.postMessage({ type: 'nieuw-bericht' });
      }),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Een melding opent altijd Mijn berichten, niet het onderwerp zelf: zo land
  // je altijd op hetzelfde vertrouwde scherm, wat het bericht ook was.
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((vensters) => {
      for (const venster of vensters) {
        if ('focus' in venster) {
          venster.postMessage({ type: 'open-berichten' });
          return venster.focus();
        }
      }
      return self.clients.openWindow('/?open=berichten');
    })
  );
});
