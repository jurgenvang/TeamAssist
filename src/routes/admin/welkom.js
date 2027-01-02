// De welkomstmail versturen (0.53.0, uit YOAssist).
//
// Eén route voor twee knoppen: een groep vanuit Beheer, of één
// persoon vanuit zijn fiche. Altijd eerst een droogloop, met de tekst zoals de
// eerste ontvanger hem krijgt — een beheerder hoort te zien wat er vertrekt.

import { privacyVan } from '../../lib/privacy.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { verwittigVelen } from '../../lib/verwittigen.js';
import { alsTijd } from '../../lib/maildienst.js';
import { logSchrijf } from '../../lib/logboek.js';
import { modulesUit } from '../../lib/modules.js';
import { appAdres } from '../../lib/adres.js';
import { instellingLezen } from './instellingen.js';
import {
  WELKOM_GROEPEN, ONDERWERP, KORT, welkomKandidaten, welkomPersoon, verdeel, welkomTekst,
} from '../../lib/welkom.js';

const EXTRA_MAX = 500;
const naam = (k) => `${k.voornaam} ${k.achternaam}`.trim();

/** Wie de mail krijgt. Geeft { fout, status } of de verdeling (welkom.js) terug. */
async function bepaal(db, body, seizoen) {
  if (body.persoon_id) {
    const p = await welkomPersoon(db, String(body.persoon_id), seizoen);
    if (!p) return { status: 404, fout: 'die persoon bestaat niet' };
    if (p.is_testpersoon) return { status: 409, fout: 'De testpersoon krijgt geen welkomstmail.' };
    if (!p.actief) return { status: 409, fout: 'Die persoon staat op te verwijderen en kan niet aanmelden.' };
    if (!p.email) return { status: 409, fout: 'Die persoon heeft geen e-mailadres.' };
    // Bewust ook wie ze al kreeg of al een account heeft: wie op de fiche op
    // de knop drukt, wil ze net opnieuw sturen. Het scherm zegt het er wel bij.
    return { krijgt: [p], heeft_account: 0, al_verwelkomd: 0, zonder_mail: 0 };
  }

  const groep = body.groep;
  if (!WELKOM_GROEPEN.includes(groep)) return { status: 400, fout: `groep moet een van ${WELKOM_GROEPEN.join(', ')} zijn` };
  const team_guid = groep === 'ploeg' ? String(body.team_guid ?? '').trim() : null;
  if (groep === 'ploeg') {
    const ploeg = team_guid && (await db.prepare(`SELECT 1 FROM teams WHERE guid = ? AND seizoen = ?`).bind(team_guid, seizoen).first());
    if (!ploeg) return { status: 400, fout: 'Kies de ploeg.' };
  }
  return verdeel(await welkomKandidaten(db, { groep, team_guid, seizoen }));
}

/** POST /api/admin/welkom  { groep, team_guid? } of { persoon_id }, en { extra?, uitvoeren? } */
export async function welkomVersturen(ctx) {
  const { db, persoon, seizoen, request } = ctx;
  const body = (await leesJson(request)) ?? {};

  const extra = String(body.extra ?? '').trim();
  if (extra.length > EXTRA_MAX) return fout(400, `Houd de extra zin onder ${EXTRA_MAX} tekens.`);

  const w = await bepaal(db, body, seizoen.code);
  if (w.fout) return fout(w.status, w.fout);

  const info = {
    adres: await appAdres(db, new URL(request.url).origin),
    clubnaam: await instellingLezen(db, 'clubnaam', ''),
    extra,
    uitgezet: await modulesUit(db),
    privacy: (await privacyVan(db)).gepubliceerd,
  };
  const tellers = { heeft_account: w.heeft_account, al_verwelkomd: w.al_verwelkomd, zonder_mail: w.zonder_mail };

  if (body.uitvoeren !== true) {
    const eerste = w.krijgt[0];
    return json({
      uitgevoerd: false,
      ontvangers: w.krijgt.map(naam),
      ...tellers,
      verwelkomd_op: body.persoon_id ? eerste.verwelkomd_op : undefined,
      account: body.persoon_id ? Boolean(eerste.heeft_account) : undefined,
      voorbeeld: eerste ? { voor: naam(eerste), onderwerp: ONDERWERP, tekst: welkomTekst(eerste, info), drietalig: w.krijgt.filter((k) => k.drietalig).length } : null,
    });
  }

  // Niemand meer over: geen lege verzending (in 'omleiden' vertrok er anders
  // toch een mail 'bedoeld voor 0 ontvangers') en geen logregel.
  if (!w.krijgt.length) return json({ uitgevoerd: true, ontvangers: [], ...tellers, verstuurd: 0, mislukt: 0 });

  const uit = await verwittigVelen(ctx, w.krijgt, {
    onderwerp: ONDERWERP,
    inhoud: (k) => welkomTekst(k, info),
    soort: 'welkom',
    vrij: extra,
    // Aan de hele club duurt op het gratis plan meerdere dagen, en ze blijft kloppen.
    geldigTot: alsTijd(new Date(Date.now() + 14 * 86400000)),
    kort: KORT,
  });

  // Wie het waren, niet enkel hoeveel: 'heeft X die mail gekregen?' is net de
  // vraag die achteraf komt.
  const namen = w.krijgt.map(naam);
  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'welkomstmail verstuurd',
    details:
      `${uit.verstuurd} verstuurd, ${uit.uitgesteld} later, ${uit.mislukt} mislukt${uit.omgeleid ? ', omgeleid' : ''}${uit.reden ? ` (${uit.reden})` : ''}` +
      ` — ${namen.slice(0, 20).join(', ')}${namen.length > 20 ? ` en nog ${namen.length - 20}` : ''}`,
  });

  return json({ uitgevoerd: true, ontvangers: namen, ...tellers, verstuurd: uit.verstuurd, uitgesteld: uit.uitgesteld, mislukt: uit.mislukt, omgeleid: uit.omgeleid, reden: uit.reden });
}
