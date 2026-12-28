// De kalender voor de website van de club (C17, 0.88.0). Staat daar in een kader
// (iframe). Zonder aanmelden, en zonder iets op het toestel te bewaren.

import { haalWebsitekalender } from './api.js';
import { kalenderHtml } from './wedstrijden-tekst.js';

const vak = document.getElementById('wedstrijden');
const uit = await haalWebsitekalender(new URLSearchParams(location.search).get('ploeg'));
vak.innerHTML = uit ? kalenderHtml(uit) : '<p>De kalender is nu niet beschikbaar.</p>';
