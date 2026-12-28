// Service worker voor TeamAssist (0.29.0, uit YOAssist).
//
// Doet twee dingen: pushmeldingen tonen, en de app zelf bijhouden (de pagina, de code en
// de stijl) voor als er geen internet is (C23, 0.88.0). Altijd eerst het net: enkel als
// dat niet antwoordt, komt er iets uit de cache. Zo loopt er nooit een oude versie.
// Gegevens (/api/) gaan hier niet langs: die beheert public/js/offline.js, die er ook
// bij zegt van wanneer ze zijn.

const SCHIL = 'teamassist-schil';
const HOORT_ERBIJ = /^\/(js|icoon)\/|^\/(stijl\.css|manifest\.json)$/;

async function vul() {
  const cache = await caches.open(SCHIL);
  const pagina = await fetch('/');
  if (!pagina.ok) return;
  const html = await pagina.clone().text();
  await cache.put('/', pagina);
  const bestanden = [...new Set([...html.matchAll(/(?:href|src)="(\/[^"#?]+)"/g)].map((m) => m[1]).filter((p) => HOORT_ERBIJ.test(p)))];
  await Promise.all(bestanden.map(async (p) => { const r = await fetch(p); if (r.ok) await cache.put(p, r); }));
}

async function netEerst(verzoek, sleutel) {
  try {
    const antwoord = await fetch(verzoek);
    if (antwoord.ok && antwoord.type === 'basic' && !antwoord.redirected) {
      const kopie = antwoord.clone();
      caches.open(SCHIL).then((c) => c.put(sleutel, kopie)).catch(() => {});
    }
    return antwoord;
  } catch (fout) {
    const oud = await caches.match(sleutel);
    if (oud) return oud;
    throw fout;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && url.pathname === '/') event.respondWith(netEerst(request, '/'));
  else if (HOORT_ERBIJ.test(url.pathname)) event.respondWith(netEerst(request, url.pathname));
});

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // Lukt het vullen niet, dan werken de meldingen toch.
  e.waitUntil(vul().catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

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
