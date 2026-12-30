// Wie blijft er volgend seizoen (S77, 0.99.0)? De clubbeheerder stelt de vraag, kiest de
// laatste dag, en herinnert wie niet antwoordde. Het antwoord zelf: ../blijven.js.

import { json, fout, leesJson } from '../../lib/http.js';
import { MINSTENS_DAGEN, berichtenBlijf, gevraagden, isOpen, stuurHerinnering, vraagVan } from '../../lib/blijven.js';
import { brusselDatum, isDatum, plusDagen } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { isHuidigSeizoen } from '../../lib/seizoen.js';
import { isVoorbij, volgendSeizoen } from '../../lib/seizoensgrens.js';
import { verwittigBundel } from '../../lib/verwittigen.js';

/**
 * POST /api/admin/indeling/vraag { doe: 'stellen' | 'datum' | 'herinneren' | 'sluiten', tot?, uitvoeren? }
 * Enkel de clubbeheerder. Wat berichten stuurt, is eerst een droogloop.
 */
export async function blijfVraag(ctx) {
  const { db, persoon, seizoen } = ctx;
  if (!(await isHuidigSeizoen(db, seizoen))) return fout(409, 'dat kan enkel vanuit het huidige seizoen');
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend) return fout(409, 'van dit seizoen is het volgende niet af te leiden');
  const body = (await leesJson(ctx.request)) ?? {};
  const vandaag = brusselDatum();
  const vraag = await vraagVan(db, volgend.code);
  const log = (wat, details) => logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat, details });
  const datumFout = (vroegst) => {
    if (!isDatum(body.tot)) return 'kies een laatste dag';
    if (body.tot < vroegst) return `geef minstens ${MINSTENS_DAGEN} dagen de tijd`;
    return isVoorbij(seizoen.code, body.tot) ? 'kies een dag voor het nieuwe seizoen begint' : null;
  };

  if (body.doe === 'stellen') {
    if (vraag) return fout(409, 'die vraag is al gesteld');
    const mis = datumFout(plusDagen(vandaag, MINSTENS_DAGEN));
    if (mis) return fout(400, mis);
    const wie = await gevraagden(db, seizoen.code, volgend.code);
    const berichten = berichtenBlijf(wie, volgend.naam, body.tot);
    const plan = { mensen: berichten.length, spelers: wie.filter((w) => w.als === 'speler').length, coaches: wie.filter((w) => w.als === 'coach').length };
    if (!berichten.length) return fout(409, 'er is nog niemand om het aan te vragen');
    if (body.uitvoeren !== true) return json({ droogloop: true, ...plan });
    const uit = await db.prepare(`INSERT INTO blijfvragen (seizoen, tot) VALUES (?, ?) ON CONFLICT DO NOTHING`).bind(volgend.code, body.tot).run();
    // Twee beheerders tegelijk: enkel wie de vraag echt stelde, verstuurt.
    if (!uit.meta?.changes) return fout(409, 'die vraag is al gesteld');
    await log('gevraagd wie volgend seizoen blijft', `${volgend.code}, tot en met ${body.tot}`);
    return json({ droogloop: false, ...plan, berichten: await verstuur(ctx, berichten) });
  }

  if (!vraag) return fout(404, 'die vraag is nog niet gesteld');
  if (body.doe === 'datum') {
    const mis = datumFout(vandaag);
    if (mis) return fout(400, body.tot < vandaag ? 'kies een dag die nog moet komen' : mis);
    await db.prepare(`UPDATE blijfvragen SET tot = ? WHERE seizoen = ?`).bind(body.tot, volgend.code).run();
    await log('laatste dag om te zeggen wie blijft gewijzigd', `${vraag.tot} → ${body.tot}`);
    return json({ tot: body.tot });
  }
  if (body.doe === 'sluiten') {
    if (!isOpen(vraag, vandaag)) return fout(409, 'die vraag is al gesloten');
    await db.prepare(`UPDATE blijfvragen SET tot = ? WHERE seizoen = ?`).bind(plusDagen(vandaag, -1), volgend.code).run();
    await log('vraag wie volgend seizoen blijft gesloten', volgend.code);
    return json({ tot: plusDagen(vandaag, -1) });
  }
  if (body.doe === 'herinneren') {
    if (!isOpen(vraag, vandaag)) return fout(409, 'die vraag is gesloten');
    if (vraag.herinnerd_op === vandaag) return fout(409, 'er vertrok vandaag al een herinnering');
    const mensen = new Set((await gevraagden(db, seizoen.code, volgend.code)).filter((w) => !w.antwoord).map((w) => w.id)).size;
    if (!mensen) return fout(409, 'iedereen antwoordde al');
    if (body.uitvoeren !== true) return json({ droogloop: true, mensen });
    const berichten = await stuurHerinnering(ctx, volgend, vraag, vandaag);
    if (!berichten) return fout(409, 'dat is intussen al gebeurd');
    await log('herinnerd aan de vraag wie blijft', `${mensen} personen`);
    return json({ droogloop: false, mensen, berichten });
  }
  return fout(400, 'onbekende vraag');
}

/** De vraag staat in de app, ook als een bericht niet vertrekt. */
const verstuur = (ctx, berichten) =>
  verwittigBundel(ctx, berichten, { soort: 'indeling' }).catch((e) => ({ verstuurd: 0, uitgesteld: 0, niet: berichten.length, reden: String(e?.message ?? e) }));
