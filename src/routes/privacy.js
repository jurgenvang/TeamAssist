// De privacyverklaring (0.65.0): publiek zodra ze gepubliceerd is, en voor een
// beheerder ook als ontwerp.

import { json } from '../lib/http.js';
import { privacyVan } from '../lib/privacy.js';

/** GET /api/privacy — zonder aanmelden. Een ontwerp blijft binnen. */
export async function privacyTonen({ db }) {
  const p = await privacyVan(db);
  return json(p.gepubliceerd ? p : { gepubliceerd: false });
}

/** GET /api/admin/privacy — ook het ontwerp. */
export async function privacyOntwerp({ db }) {
  return json(await privacyVan(db));
}
