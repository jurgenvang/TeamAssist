// Wie mag welk gsm-nummer zien (S17, 0.80.0): de begeleiding, van haar eigen
// ploeg, van dit seizoen. Nummers van kinderen en ouders: hier mag niets te veel.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { teamLeden } from '../src/routes/admin/bekijken.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { belRegels } from '../public/js/schermen/ploeg-spelers.js';
import { verklaring } from '../src/lib/privacy.js';

const jaar = (n) => `${new Date().getUTCFullYear() - n}-01-01`;

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('nu', 'nu', 1), ('oud', 'oud', 0);
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd) VALUES ('T1', 'nu', 'G14', 'G14', 1), ('T2', 'nu', 'G12', 'G12', 1), ('T1', 'oud', 'G14', 'G14', 1);
    INSERT INTO personen (id, voornaam, achternaam, tel_gsm, geboortedatum) VALUES
      ('kim', 'Kim', 'Kind', '+32 470 00 00 01', '${jaar(12)}'), ('groot', 'Gus', 'Groot', '+32 470 00 00 02', '${jaar(25)}'),
      ('onbekend', 'Ona', 'Onbekend', NULL, NULL), ('weg', 'Wim', 'Weg', '+32 470 00 00 03', '${jaar(12)}'),
      ('mama', 'Mia', 'Kind', '+32 470 00 00 04', NULL), ('papa', 'Pol', 'Kind', NULL, NULL), ('exouder', 'Ex', 'Kind', '+32 470 00 00 05', NULL),
      ('omag', 'Oma', 'Groot', '+32 470 00 00 06', NULL), ('voogd', 'Vic', 'Voogd', '+32 470 00 00 07', NULL), ('wegma', 'W', 'Weg', '+32 470 00 00 08', NULL),
      ('coach', 'Carl', 'Coach', '+32 470 00 00 09', NULL), ('coord', 'Cor', 'Co', NULL, NULL), ('pv', 'Pia', 'Pv', NULL, NULL), ('ander', 'An', 'Der', NULL, NULL), ('baas', 'B', 'Aas', NULL, NULL), ('it', 'I', 'T', NULL, NULL);
    UPDATE personen SET actief = 0 WHERE id = 'exouder';
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim'), ('papa', 'kim'), ('exouder', 'kim'), ('omag', 'groot'), ('voogd', 'onbekend'), ('wegma', 'weg');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bij_bond, bron) VALUES ('kim', 'T1', 'nu', 0, 'club'), ('groot', 'T1', 'nu', 1, 'vbl'), ('onbekend', 'T1', 'nu', 1, 'vbl'), ('weg', 'T1', 'nu', 0, 'vbl'), ('kim', 'T1', 'oud', 1, 'vbl');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'nu'), ('coord', 'COORD', 'T1', 'nu'), ('pv', 'PLOEGV', 'T1', 'nu'), ('ander', 'COACH', 'T2', 'nu'), ('ander', 'COACH', 'T1', 'oud');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('it', 'ITADM');
  `);
  return async (wie, seizoen = 'nu') => (await teamLeden({
    db, rechten: await rechtenVoor(db, wie, seizoen), seizoen: { code: seizoen }, request: new Request('https://x/?team=T1'),
  })).json();
}
const van = (lijst, id) => lijst.find((p) => p.id === id).nummers;

test('de begeleiding ziet de speler, en bij een minderjarige ook de ouders', async () => {
  const toon = zetKlaar();
  for (const wie of ['coach', 'coord', 'pv', 'baas']) {
    const { spelers, staf } = await toon(wie);
    assert.deepEqual(van(spelers, 'kim'), [{ gsm: '+32 470 00 00 01' }, { ouder: 'Mia Kind', gsm: '+32 470 00 00 04' }], wie);
    assert.deepEqual(van(spelers, 'groot'), [{ gsm: '+32 470 00 00 02' }], 'een volwassene spreekt voor zichzelf');
    assert.deepEqual(van(spelers, 'onbekend'), [{ ouder: 'Vic Voogd', gsm: '+32 470 00 00 07' }], 'geboortedatum onbekend: minderjarig');
    assert.deepEqual(van(spelers, 'weg'), [], 'niet meer in de ploeg');
    assert.deepEqual(van(staf, 'coach'), [{ gsm: '+32 470 00 00 09' }]);
  }
});

test('een coach krijgt er geen andere gegevens bij', async () => {
  const kim = (await zetKlaar()('coach')).spelers.find((s) => s.id === 'kim');
  assert.deepEqual([kim.geboortedatum, kim.email, kim.tel_gsm], [undefined, undefined, undefined]);
});

test('niet voor een andere ploeg, een ouder of speler, een IT-beheerder, of een vorig seizoen', async () => {
  const toon = zetKlaar();
  for (const [wie, seizoen] of [['ander', 'nu'], ['mama', 'nu'], ['groot', 'nu'], ['it', 'nu'], ['ander', 'oud'], ['baas', 'oud']]) {
    const tekst = JSON.stringify(await toon(wie, seizoen));
    // De beheerder ziet het nummer van iemand uit een vorig seizoen nog op de fiche, zoals altijd.
    if (wie !== 'baas') assert.doesNotMatch(tekst, /470 00/, `${wie} ${seizoen}`);
    assert.doesNotMatch(tekst, /nummers/, `${wie} ${seizoen}`);
  }
});

test('op het scherm: bellen en WhatsApp, veilig, en niets zonder recht', () => {
  const html = belRegels([{ gsm: '+32 470 00 00 01' }, { ouder: '<img src=x>', gsm: '+32 470 00 00 04' }]);
  assert.match(html, /href="tel:\+32470000001"/);
  assert.match(html, /https:\/\/wa\.me\/32470000004/);
  assert.doesNotMatch(html, /<img/);
  assert.equal(belRegels(undefined), '');
  assert.match(belRegels([]), /geen gsm-nummer/);
});

test('de privacyverklaring zegt dat de begeleiding het nummer ziet', () => {
  const wie = verklaring({ opkuisdag: '1 augustus' }).gegevens.find((g) => g.naam === 'Wie je bent').wie;
  assert.match(wie, /gsm ook de begeleiding van je ploeg/);
  assert.match(wie, /ouder van een minderjarige speler/);
});
