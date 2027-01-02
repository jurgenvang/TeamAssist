// De woorden van je taal alvast halen, samen met de rest van de app (S125, 0.109.0). app.js begint
// pas als al zijn bestanden binnen zijn, en vroeg er dan nog twee. Wie Nederlands leest, haalt
// hier niets. taal.js doet het echte werk, ook als dit mislukt.

try {
  const taal = localStorage.getItem('teamassist-taal');
  if (taal === 'fr' || taal === 'en') for (const pad of ['./vertaal.js', `./talen/${taal}.js`]) import(pad).catch(() => {});
} catch { /* geen geheugen: dan kiest taal.js */ }
