// Service worker voor TeamAssist (0.29.0, uit YOAssist).
//
// Doet twee dingen: pushmeldingen tonen, en de app zelf op het toestel houden.
//
// De app opent van het toestel (0.95.2). Tot dan ging elk bestand eerst naar het net, zonder
// grens in tijd. Antwoordde dat niet, zoals op wifi zonder internet, dan bleef het scherm
// zwart terwijl alles al op het toestel stond. Nu staat er per versie één volledige set:
//  - een set telt pas als elk bestand er is en klopt met zijn controlegetal. Zo lopen er
//    nooit bestanden van twee versies door elkaar;
//  - een nieuwe versie zet haar set klaar terwijl de vorige gewoon werkt. De pagina zegt
//    wanneer ze overneemt (public/js/schil.js);
//  - is er geen volledige set, dan komt alles van het net, zoals zonder service worker.
// Gegevens (/api/) gaan hier niet langs: die beheert public/js/offline.js.

// bestanden:begin — niet met de hand: node tools/genereer-preload.mjs
const SET = 'schil-0.96.0-5ee950db';
const BESTANDEN = {
 "/": "d774687af3842079",
 "/icoon/apple-touch-icon.png": "8d99222b469c6954",
 "/icoon/favicon-32.png": "79ec1d2bae65138e",
 "/icoon/icoon-192.png": "20ed3275be36df19",
 "/icoon/icoon-512-maskable.png": "e01bda4caec944cb",
 "/icoon/icoon-512.png": "922ce17899048b14",
 "/js/afdruk.js": "b24c0d6cd133da32",
 "/js/afspraak.js": "81bdb41167a224a7",
 "/js/antwoord-tekst.js": "ad607e52294d796f",
 "/js/antwoord.js": "1a7663de52069b7b",
 "/js/api.js": "f0abc3cb50f4c886",
 "/js/app.js": "8242bb5cf1749ff5",
 "/js/backup.js": "b480c379439bce6a",
 "/js/bestand.js": "2a63bcde65f31988",
 "/js/contact.js": "c195540c1a2a1e19",
 "/js/contactvelden.js": "a8ff7927095daff1",
 "/js/handleiding.js": "67cd7a59ba88f297",
 "/js/huisstijl.js": "5031bba6d3935c3c",
 "/js/hulp.js": "4a1b97633b9d9d60",
 "/js/kaart.js": "8bf55da41f807dd9",
 "/js/nachtbackup.js": "7410d5ffc1ae0124",
 "/js/navigatie.js": "bebacf641d36a343",
 "/js/officials-hulp.js": "c9b05fd9797e1eb7",
 "/js/offline.js": "1b72a8c8df2404c5",
 "/js/paneel.js": "8fa51edd5a22bfef",
 "/js/platform-tekst.js": "25b19c111e42c1cb",
 "/js/platform.js": "510e079f568b7b10",
 "/js/privacy-tekst.js": "5140072810246714",
 "/js/privacy.js": "3db5e036b118bfff",
 "/js/schermen/aandacht.js": "e9ff9a1175ae6fa2",
 "/js/schermen/aanduidingen.js": "dd13a25425d52682",
 "/js/schermen/aanmelden-als.js": "c8a280b35daaf97a",
 "/js/schermen/aanmelden.js": "e1c509d173144b39",
 "/js/schermen/aanmeldingen.js": "c7cf4463dd7e38b3",
 "/js/schermen/aanvullen.js": "15b0cbfa750c8200",
 "/js/schermen/aanwezigheid-beheer.js": "deb5e77ac45fc731",
 "/js/schermen/activiteiten.js": "7d16a01c11649d6a",
 "/js/schermen/afwezig.js": "2ea15472f4bf186e",
 "/js/schermen/agenda-weergave.js": "37ea1467c58070ce",
 "/js/schermen/agenda.js": "d5761147f0fb37f2",
 "/js/schermen/agendalink.js": "39c5a6b4a9747b04",
 "/js/schermen/appmeldingen.js": "f118675fb9496dde",
 "/js/schermen/backup.js": "cb1c02abdf1ec765",
 "/js/schermen/bereik.js": "de1dde27c8f925bf",
 "/js/schermen/berichten.js": "125c36067da7b0f1",
 "/js/schermen/bondaccount.js": "7e26d92f46211d5d",
 "/js/schermen/cijfers.js": "cc8de850d94010df",
 "/js/schermen/cluboverzicht.js": "8e14d192cd43dc17",
 "/js/schermen/diagnose.js": "a74e9c27f59fc569",
 "/js/schermen/documenten.js": "3433639574e67bf1",
 "/js/schermen/eigen-wedstrijden.js": "9ab056ebfa933e27",
 "/js/schermen/gezin.js": "fdcf9c44e61da417",
 "/js/schermen/herinner.js": "550c20a2acc1af14",
 "/js/schermen/indeling.js": "ec747e95ab18034c",
 "/js/schermen/instellingen.js": "6d35250f6c7283ad",
 "/js/schermen/ledenbestand.js": "5df0b5c7bf18eb15",
 "/js/schermen/ledentoewijzen.js": "c441141ed7626428",
 "/js/schermen/lidkaart.js": "fccba73d292ae592",
 "/js/schermen/logboek.js": "25c72119ddea3a73",
 "/js/schermen/mails.js": "175c6cee07a93d44",
 "/js/schermen/mededeling-beheer.js": "25d756fa22dd1401",
 "/js/schermen/meekijken.js": "51e01f46cd111463",
 "/js/schermen/meelezen.js": "652b417409ab7163",
 "/js/schermen/melden.js": "8ec5ea569c9c1dd1",
 "/js/schermen/meldingen.js": "88d84bb59df483df",
 "/js/schermen/mijn-gegevens.js": "e0cc558faa6f1bed",
 "/js/schermen/mijn-ploegen.js": "7a6db7d997dbe60c",
 "/js/schermen/mijn-vergoeding.js": "41aa046984d1dac5",
 "/js/schermen/mijnclub.js": "a15702f6f396b806",
 "/js/schermen/modules.js": "936df0c1a2f72680",
 "/js/schermen/nachtbackup.js": "3022147fb395f96e",
 "/js/schermen/nota.js": "88e452c0d3f7fde3",
 "/js/schermen/officials-beheer.js": "fb5d613c6566efa6",
 "/js/schermen/officials-voorkeuren.js": "a5a2bdaaf8bc2337",
 "/js/schermen/offline.js": "f07707da91af6a9d",
 "/js/schermen/opkomst.js": "a4072e16910cf9db",
 "/js/schermen/oudervragen.js": "767b2ce2fb140504",
 "/js/schermen/personen.js": "7504034736b80411",
 "/js/schermen/persoon.js": "5cdc42aea3cbb5f8",
 "/js/schermen/ploeg-bericht.js": "0feabca72c6a6b15",
 "/js/schermen/ploeg-spelers.js": "cfec2ebf49e9a057",
 "/js/schermen/ploeg.js": "c276e2a882aee032",
 "/js/schermen/ploegen.js": "48913e371f70200f",
 "/js/schermen/privacy.js": "5772b29fca92e0bb",
 "/js/schermen/regio.js": "d00a344ead8f8266",
 "/js/schermen/reistijden.js": "be073c58b6fb4c60",
 "/js/schermen/rollen.js": "4172c982395b870d",
 "/js/schermen/rondleiding.js": "daba605b6f0777bc",
 "/js/schermen/samenvoegen.js": "cd03a7f3e1eab125",
 "/js/schermen/seizoen.js": "038ddc331f12bc31",
 "/js/schermen/testrol.js": "5e1a654f5f15861e",
 "/js/schermen/thuisdag.js": "21990a1465d11c39",
 "/js/schermen/toestellen.js": "112eb673baa78147",
 "/js/schermen/toestemming.js": "2a1e5cf9425305a6",
 "/js/schermen/training-wijzigen.js": "6e39b74270a9d453",
 "/js/schermen/trainingen.js": "c5edf1bd455e89f1",
 "/js/schermen/trainingsstart.js": "165194d405c15778",
 "/js/schermen/vergoeding-coaches.js": "f5457d768bc95a60",
 "/js/schermen/vergoedingen-club.js": "0aafb597af644859",
 "/js/schermen/verloop.js": "0522ec5c0fca2150",
 "/js/schermen/vervoer.js": "da966266f4945808",
 "/js/schermen/voorkeuren.js": "7a026479a2d4acb0",
 "/js/schermen/website.js": "f768b979d4b26280",
 "/js/schermen/welkom.js": "b9274cb0e1ee80d2",
 "/js/schermen/zaalbeheer.js": "96bbe1340f5fa8e7",
 "/js/schermen/zaaltoekennen.js": "7756206d34ff4fa6",
 "/js/schermen/zaalweek.js": "debc6e1c30d713b0",
 "/js/schil.js": "23fdaf6ed33a6f02",
 "/js/taal.js": "97b6fcb03436a742",
 "/js/talen.js": "92cf4b7f27005894",
 "/js/terug.js": "53024970f0bb86c5",
 "/js/vertaal.js": "9ddb97019debd26b",
 "/js/vraag.js": "59d87d0c9853a0cb",
 "/js/wedstrijden-tekst.js": "c85b51983c83839b",
 "/js/wedstrijden.js": "c66624d5964392ec",
 "/js/werk.js": "f33254158404e0d4",
 "/manifest.json": "91d4c76660b44741",
 "/stijl.css": "a95ccb16a763816f"
};
// bestanden:einde

const TEGELIJK = 12;
// Zo lang mag het toestel zelf erover doen. Daarna het net.
const GEDULD = 2000;

const hex = (buffer) => [...new Uint8Array(buffer)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');

async function haal(pad) {
  const r = await fetch(pad, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${pad}: ${r.status}`);
  const inhoud = await r.arrayBuffer();
  // Vlak na een nieuwe versie geeft het net soms nog een oud bestand.
  if (hex(await crypto.subtle.digest('SHA-256', inhoud)) !== BESTANDEN[pad]) throw new Error(`${pad}: andere versie`);
  const koppen = new Headers(r.headers);
  // De inhoud is al uitgepakt.
  koppen.delete('content-encoding');
  koppen.delete('content-length');
  return [pad, new Response(inhoud, { headers: koppen })];
}

async function vul() {
  const set = await caches.open(SET);
  if (await set.match('/')) return;
  const paden = Object.keys(BESTANDEN);
  const binnen = [];
  while (paden.length) binnen.push(...(await Promise.all(paden.splice(0, TEGELIJK).map(haal))));
  // De pagina als laatste: staat zij er, dan staat alles er.
  for (const [pad, r] of binnen.filter(([pad]) => pad !== '/')) await set.put(pad, r);
  await set.put(...binnen.find(([pad]) => pad === '/'));
}

// Welke pagina komt van het toestel? Een pagina van het net krijgt ook haar bestanden van het net,
// en de andere pagina's (handleiding, privacy) altijd. Niet vragen met clients.get(): dat antwoordt
// pas als de pagina klaar is, en die wacht net op haar bestanden.
const vanNet = new Set();

const vanToestel = async (pad) => (await caches.open(SET)).match(pad);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const pagina = request.mode === 'navigate';
  if (pagina && url.pathname !== '/') return void vanNet.add(event.resultingClientId);
  if (!pagina && (!Object.hasOwn(BESTANDEN, url.pathname) || (event.clientId && vanNet.has(event.clientId)))) return;
  event.respondWith(
    Promise.race([vanToestel(url.pathname), new Promise((klaar) => setTimeout(klaar, GEDULD))])
      .catch(() => null)
      .then((r) => {
        if (r) return r;
        if (pagina && event.resultingClientId) vanNet.add(event.resultingClientId);
        return fetch(request);
      })
  );
});

self.addEventListener('install', (e) => {
  // De eerste keer meteen klaar: wie meldingen aanzet, wacht hierop. De pagina vraagt de
  // set daarna zelf ('vul'). Een nieuwe versie wacht wel tot haar set volledig is.
  e.waitUntil(self.registration.active ? vul() : self.skipWaiting());
});
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => n !== SET && /schil/.test(n)).map((n) => caches.delete(n))))
    .catch(() => {})
    .then(() => self.clients.claim())
));

self.addEventListener('message', (event) => {
  const soort = event.data?.type;
  if (soort === 'vul') event.waitUntil(vul().catch(() => {}));
  else if (soort === 'neem-over') event.waitUntil(self.skipWaiting());
  // Raakt een nieuwe versie maar niet binnen, dan alles weer van het net (schil.js).
  else if (soort === 'wis') event.waitUntil(caches.delete(SET));
});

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
