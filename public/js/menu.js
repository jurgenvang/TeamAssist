// Wat achter het menu onder je naam zit (S125, 0.109.0). Tot 0.108.0 kwam dat bij elk openen mee,
// en stond je agenda er daardoor later. app.js haalt dit bestand op zodra de app open is, of
// meteen als iemand er eerder op tikt.

import { koppelLidgeld, toonLidgeld } from './schermen/lidgeld.js';
import { toonLidkaart } from './schermen/lidkaart.js';
import { toonDocumenten } from './schermen/documenten.js';
import { koppelMelden, toonMelden } from './schermen/melden.js';
import { koppelMijnGegevens, toonMijnGegevens } from './schermen/mijn-gegevens.js';
import { toonMijnVergoeding } from './schermen/mijn-vergoeding.js';

koppelLidgeld();
koppelMelden();
koppelMijnGegevens();

export { toonDocumenten, toonLidgeld, toonLidkaart, toonMelden, toonMijnGegevens, toonMijnVergoeding };
