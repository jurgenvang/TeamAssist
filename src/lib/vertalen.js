// Vertalen op de server: dezelfde functies als op het scherm, met alle talen erbij (S125, 0.109.0).
// Het scherm laadt enkel zijn eigen taal. Neem op de server dus dit bestand, en nooit
// public/js/vertaal.js: daar kent hij nog geen woord, en dan blijft een bericht Nederlands.

import { leer } from '../../public/js/vertaal.js';
import { KOLOM, lijst } from './talen.js';

for (const taal of Object.keys(KOLOM)) leer(taal, () => lijst(taal));

export { TALEN, geldigeTaal, gemist, vertaal, vertaalBericht } from '../../public/js/vertaal.js';
