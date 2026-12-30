// De clubkleur blijft staan als het net niet antwoordt (0.98.4).
import test from 'node:test';
import assert from 'node:assert/strict';

const ORANJE = { clubnaam: 'Testclub', kleur_topbalk: '#e26a08', kleur_topbalk_tekst: '#000000' };
const bewaar = Object.fromEntries(['document', 'localStorage', 'fetch', 'location'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
const zet = (n, w) => Object.defineProperty(globalThis, n, { value: w, configurable: true, writable: true });

test('de huisstijl: eerst wat het toestel weet, en een fout antwoord neemt de clubkleur niet weg', async () => {
  try {
    const opslag = new Map();
    const stijl = new Map();
    zet('localStorage', { getItem: (k) => opslag.get(k) ?? null, setItem: (k, v) => opslag.set(k, v), removeItem: (k) => opslag.delete(k) });
    zet('location', { origin: 'https://x', hash: '', search: '', pathname: '/' });
    zet('document', { documentElement: { style: { setProperty: (k, v) => stijl.set(k, v), removeProperty: (k) => stijl.delete(k) }, dataset: {} }, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener: () => {} });
    const kleur = () => stijl.get('--topbalk-achtergrond');
    const { pasHuisstijlToe } = await import('../public/js/huisstijl.js');

    let keren = 0;
    zet('fetch', async () => { keren += 1; if (keren === 1) throw new Error('hangt'); return Response.json(ORANJE); });
    await pasHuisstijlToe();
    assert.deepEqual([kleur(), keren], ['#e26a08', 2], 'een mislukte poging krijgt een tweede');

    // De volgende start, zonder enig antwoord.
    stijl.clear();
    zet('fetch', () => new Promise(() => {}));
    pasHuisstijlToe();
    assert.equal(kleur(), '#e26a08', 'meteen, zonder op het net te wachten');

    stijl.clear();
    zet('fetch', async () => Response.json({ fout: 'kapot' }, { status: 503 }));
    await pasHuisstijlToe();
    assert.equal(kleur(), '#e26a08');

    zet('fetch', async () => Response.json({ clubnaam: 'Testclub' }));
    await pasHuisstijlToe();
    assert.equal(kleur(), undefined, 'haalde de club de kleur weg, dan verdwijnt ze');
  } finally {
    for (const [n, d] of Object.entries(bewaar)) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n];
  }
});
