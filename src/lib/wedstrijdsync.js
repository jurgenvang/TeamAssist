// Wedstrijden van de bond naast de club leggen.
//
// Zuivere functie, zoals bij de ploegen en de leden. Het bijzondere hier is de
// wijzigingshash: die dekt wat een official of een ouder moet weten (datum,
// uur, locatie, tegenstander) en bewust niet de uitslag — die komt vanzelf
// binnen en is geen wijziging die iemand moet worden gemeld.

import { plusDagen } from './klok.js';
import { vblDatumNaarIso, vblTijdNaarUur } from './datum.js';
import { normaliseerForfait } from '../officials/regels.js';

export const VERDWIJNGRENS = 1 / 3;

// De twee vensters waarin de bond de kalender toch herschikt: het begin van
// een nieuw seizoen en de wissel naar de tweede ronde. Wijzigingen daarbinnen
// worden niet gemeld — dat zou de betrokkenen platspammen met iets dat de bond
// hoe dan ook doet. Dit zijn de standaardwaarden; de route laat ze instellen.
export const STANDAARD_STILLE_PERIODES = [
  { van_dag: '06-01', tot_dag: '08-15' },
  { van_dag: '12-28', tot_dag: '01-03' },
];

/** Valt een datum (jjjj-mm-dd) binnen een van de stille periodes? */
export function inStillePeriode(datumIso, periodes = STANDAARD_STILLE_PERIODES) {
  const dag = datumIso.slice(5); // 'mm-dd'
  return periodes.some((p) =>
    p.van_dag <= p.tot_dag
      ? dag >= p.van_dag && dag <= p.tot_dag
      : dag >= p.van_dag || dag <= p.tot_dag // periode die de jaargrens overspant
  );
}

// Een stille periode is er voor het herschikken van de kalender, maanden vooruit.
// Speel je binnen twee weken, dan wil je een verplaatsing altijd weten (0.79.0).
export const DICHTBIJ_DAGEN = 14;
const isDichtbij = (vandaag, ...datums) => datums.some((d) => d >= vandaag && d <= plusDagen(vandaag, DICHTBIJ_DAGEN));

/**
 * Hash over wat een official of ouder moet weten. De uitslag zit er bewust
 * niet in: die verandert een wedstrijd niet in iets dat gemeld moet worden.
 */
export function wijzigingshash(w) {
  const stukken = [w.datum ?? '', w.begin ?? '', w.locatie_tekst ?? '', w.tegenstander ?? '', w.thuis ? '1' : '0'];
  // Geen crypto nodig voor een vergelijkingssleutel; een simpele join volstaat
  // en blijft leesbaar in het logboek.
  return stukken.join('|');
}

function verwerkVblRij(ruw) {
  const datum = vblDatumNaarIso(ruw.datum_ruw);
  const begin = vblTijdNaarUur(ruw.begin_ruw);
  const rij = {
    wedstrijd_guid: ruw.wedstrijd_guid,
    datum,
    begin,
    thuis: ruw.thuis,
    tegenstander: ruw.tegenstander,
    locatie_tekst: ruw.locatie_tekst,
    vbl_acc_guid: ruw.vbl_acc_guid,
    uitslag: ruw.gespeeld ? ruw.uitslag : null,
  };
  return {
    ...rij, hash: wijzigingshash(rij), onleesbaar: Boolean(ruw.datum_ruw) && !datum,
    // Een forfait kan er staan voor de bond de wedstrijd 'gespeeld' noemt.
    forfait: normaliseerForfait(ruw.uitslag), zonderDatum: !String(ruw.datum_ruw ?? '').trim(),
  };
}

/**
 * Gaat een gekende wedstrijd niet door zoals gepland, of net weer wel (S101,
 * 0.103.0)? Enkel wat verschilt van wat we al wisten (`toestand` en
 * `toestand_wie` op de bestaande rij).
 *
 * Geen datum meer bij de bond: uitgesteld. Is enkel het uur weg, dan blijft de
 * dag wel staan en zeggen we niets.
 */
function zoekToestanden(gezien, verdwenen, nieuw, isMeldbaar) {
  const uit = [];
  for (const { w, oud } of gezien) {
    const wat = w.forfait ? 'forfait' : w.zonderDatum ? 'uitgesteld' : null;
    if (wat === (oud.toestand ?? null) && (w.forfait ?? null) === (oud.toestand_wie ?? null) && (wat || oud.bij_bond !== 0)) continue;
    uit.push({ id: oud.id, oud, wat, wie: w.forfait ?? null, meldbaar: isMeldbaar(oud.datum), vervangen: null });
  }
  // De bond maakt een wedstrijd soms opnieuw aan onder een andere code. Staat ze
  // er op hetzelfde moment weer, dan is er voor niemand iets veranderd.
  const over = [...nieuw];
  for (const oud of verdwenen) {
    const i = over.findIndex((n) => n.tegenstander && n.tegenstander === oud.tegenstander && Boolean(n.thuis) === Boolean(oud.thuis));
    const vervangen = i < 0 ? null : over.splice(i, 1)[0];
    const zelfde = vervangen && vervangen.datum === oud.datum && vervangen.begin === oud.begin && (vervangen.locatie_tekst ?? null) === (oud.locatie_tekst ?? null);
    uit.push({ id: oud.id, oud, wat: 'weg', wie: null, meldbaar: !zelfde && isMeldbaar(oud.datum), vervangen });
  }
  return uit;
}

/**
 * @param {Array} gevonden       ruwe rijen uit leesWedstrijden()
 * @param {Array} bestaand       rijen uit de tabel wedstrijden voor deze ploeg
 * @param {Array} periodes       stille periodes; standaard STANDAARD_STILLE_PERIODES
 * @param {string} vandaag       'jjjj-mm-dd'; zonder dag geldt de stille periode altijd
 */
export function maakWedstrijdplan(gevonden, bestaand, periodes = STANDAARD_STILLE_PERIODES, vandaag = null) {
  const bestaandOpGuid = new Map(bestaand.map((r) => [r.wedstrijd_guid, r]));
  const gevondenGuids = new Set(gevonden.map((w) => w.wedstrijd_guid));

  const nieuw = [];
  const gewijzigd = [];
  const ongewijzigd = [];
  const uitslagBijgewerkt = [];
  const onleesbareDatums = [];
  const onvolledig = [];
  const zonderMoment = [];
  const gezien = [];
  const isMeldbaar = (...datums) => !inStillePeriode(datums.at(-1), periodes) || (vandaag !== null && isDichtbij(vandaag, ...datums));

  for (const ruw of gevonden) {
    const w = verwerkVblRij(ruw);
    if (w.onleesbaar) onleesbareDatums.push({ guid: w.wedstrijd_guid, waarde: ruw.datum_ruw });

    const oud = bestaandOpGuid.get(w.wedstrijd_guid);
    if (!oud) {
      // Nog zonder datum of uur: die komt erbij zodra de bond ze invult. Tot
      // 0.60.1 telde ze elke ronde opnieuw als 'nieuw', zonder ooit bewaard te
      // worden.
      if (w.datum && w.begin) nieuw.push(w);
      else zonderMoment.push(w);
      continue;
    }

    gezien.push({ w, oud });

    // De bond haalt soms datum of uur weg bij een wedstrijd die we al kennen
    // (meestal: wordt verplaatst, nieuw moment nog niet gekend). Overschrijven
    // kan niet — beide kolommen zijn NOT NULL, en tot 0.30.1 liet dat de hele
    // ploeg mislukken — en de wedstrijd als verdwenen zetten zou erger zijn.
    // Dus: het gekende moment blijft staan tot de bond een nieuw doorgeeft.
    if (!w.datum || !w.begin) {
      onvolledig.push({ ...w, was: oud });
      continue;
    }

    if (oud.wijzigingshash === w.hash) {
      if ((oud.uitslag ?? null) !== (w.uitslag ?? null)) {
        // De uitslag verandert de hash niet, maar moet wel bijgewerkt worden.
        uitslagBijgewerkt.push({ ...w, was: oud });
      } else {
        ongewijzigd.push(w);
      }
      continue;
    }

    // Tot 0.30.1 bleef de tegenstander bij elke thuiswedstrijd leeg (een
    // verkeerde veldnaam, zie vbl.js). Dat nu aanvullen is geen wijziging die
    // iemand moet horen: anders kreeg de begeleiding bij de eerste sync een
    // bericht per thuiswedstrijd.
    const enkelAangevuld =
      !oud.tegenstander &&
      oud.datum === w.datum && oud.begin === w.begin &&
      (oud.locatie_tekst ?? null) === (w.locatie_tekst ?? null) &&
      Boolean(oud.thuis) === Boolean(w.thuis);
    // Wie hoort dat een wedstrijd met forfait niet doorgaat, heeft aan een ander uur niets.
    // En wie hoorde dat ze uitgesteld is, moet het nieuwe moment altijd weten, ook in een stille periode.
    const meldbaar = !enkelAangevuld && !w.forfait && (oud.toestand_gemeld === 1 || isMeldbaar(oud.datum, w.datum));
    gewijzigd.push({ ...w, was: oud, meldbaar });
  }

  const verdwenen = bestaand.filter((r) => !gevondenGuids.has(r.wedstrijd_guid) && r.bij_bond !== 0);
  const teVeelWeg =
    bestaand.length > 0 &&
    (gevonden.length === 0 || verdwenen.length > bestaand.length * VERDWIJNGRENS);

  // Dezelfde rem als bij verdwenen: haalt de bond bij een derde van de
  // wedstrijden de datum weg, dan is er eerder iets mis met het antwoord.
  const teVeelZonder = gezien.filter((g) => g.w.zonderDatum && !g.w.forfait).length > bestaand.length * VERDWIJNGRENS;
  const toestanden = zoekToestanden(teVeelZonder ? gezien.filter((g) => !g.w.zonderDatum || g.w.forfait) : gezien, teVeelWeg ? [] : verdwenen, nieuw, isMeldbaar);

  return {
    nieuw,
    toestanden,
    gewijzigd,
    ongewijzigd,
    uitslag_bijgewerkt: uitslagBijgewerkt,
    verdwenen: teVeelWeg ? [] : verdwenen,
    genegeerd_verdwenen: teVeelWeg ? verdwenen : [],
    onleesbare_datums: onleesbareDatums,
    onvolledig,
    zonder_moment: zonderMoment,
    status: teVeelWeg || teVeelZonder ? 'deels' : 'ok',
    melding: teVeelWeg
      ? `${verdwenen.length} van ${bestaand.length} wedstrijden ontbraken; er is niets ` +
        'weggezet omdat dat eerder op een storing wijst'
      : teVeelZonder
        ? `bij meer dan een derde van de ${bestaand.length} wedstrijden ontbrak de datum; er is niets als uitgesteld gezet, want dat wijst eerder op een storing`
        : null,
  };
}
