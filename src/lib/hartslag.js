// Elk uur één regel in taak_runs (0.96.0): zo weten /api/gezond en het logboek dat het uurwerk
// van Cloudflare nog loopt. Tot 0.95.2 was dat de ping die Supabase wakker hield.

export const HARTSLAG = 'hartslag';
/** De taak van vroeger: haar laatste runs staan nog in de databank, en zeggen niets meer. */
export const OUDE_PING = 'supabase-ping';

export const voerHartslagUit = (db) =>
  db.prepare(`INSERT INTO taak_runs (taak, geeindigd, status, melding) VALUES ('${HARTSLAG}', datetime('now'), 'ok', 'het uurwerk loopt')`).run();
