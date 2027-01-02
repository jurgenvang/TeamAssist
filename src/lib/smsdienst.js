// Een sms versturen (S123, 0.108.0): de enige plaats die met een sms-dienst praat.
//
// Zonder sleutel (SMS_SLEUTEL, als Secret bij de Worker) en zonder gekozen dienst staat er nergens
// iets over sms. De app stuurt enkel codes, nooit berichten: die kosten niets per mail of melding.
//
// Naar de dienst gaan het nummer en de tekst met de code. Geen naam, en ook niet voor wie het is.

const TIJD = 8000;
export const DIENSTEN = ['', 'spryng', 'brevo'];
export const PER_DAG_STANDAARD = 50;
/** Wat een sms in België ongeveer kost, in eurocent. Enkel om te tonen vóór een groep. */
export const ONGEVEER_CENT = 7;
/** De regel in het logboek waarop geteld wordt. */
export const SMSREGEL = 'sms met een code verstuurd';

/** { dienst, account, per_dag }, of null als sms niet aan staat. */
export async function smsInstelling(db, env) {
  if (!env?.SMS_SLEUTEL) return null;
  const rijen = (await db.prepare(`SELECT sleutel, waarde FROM instellingen WHERE sleutel IN ('sms_dienst', 'sms_account', 'sms_per_dag')`).all()).results ?? [];
  const w = Object.fromEntries(rijen.map((r) => [r.sleutel, r.waarde]));
  if (!w.sms_dienst || !DIENSTEN.includes(w.sms_dienst)) return null;
  return { dienst: w.sms_dienst, account: w.sms_account ?? '', per_dag: Number(w.sms_per_dag) || PER_DAG_STANDAARD };
}
export const smsAan = async (db, env) => Boolean(await smsInstelling(db, env));

// De tekens van een gewone sms (GSM 03.38). Eén ander teken, en er passen er nog zeventig in.
const KAN = /[^A-Za-z0-9 \n@£$¥èéùìòÇØøÅåÆæßÉÄÖÑÜ§äöñüà!"#¤%&'()*+,\-./:;<=>?¡¿]/gu;
/** In hoogstens 160 gewone tekens: één sms, en dus één keer betalen. */
export function gewoneTekens(tekst) {
  return String(tekst).replace(/[’‘]/g, "'").replace(KAN, (t) => t.normalize('NFD').replace(/\p{M}/gu, '').replace(KAN, '')).slice(0, 160);
}

const naarSpryng = (sleutel, { account }, { naar, tekst, afzender }) => ['https://api.spryng.nl/v2/messages', { 'x-api-key': sleutel }, {
  accountReference: account, channel: 'SMS', from: afzender, body: { text: tekst }, recipients: [{ msisdn: naar }], characterSet: 'GSM',
}];
const naarBrevo = (sleutel, _, { naar, tekst, afzender }) => ['https://api.brevo.com/v3/transactionalSMS/send', { 'api-key': sleutel }, {
  recipient: naar.slice(1), sender: afzender, content: tekst, type: 'transactional', unicodeEnabled: false,
}];

/** Wat de dienst zelf zegt over een fout, zonder het nummer. */
function uitleg(data) {
  const f = data?.errors?.[0];
  const t = f ? [f.errorCode, f.errorMessage].filter(Boolean).join(': ') : data?.message ?? '';
  return String(t).replace(/\+?\d{8,}/g, '…').slice(0, 200);
}

/**
 * Verstuurt één sms. Gooit als de dienst ze weigert; `message` zegt dan waarom.
 * @param {{naar: string, tekst: string}} sms  `naar` als '+32470123456'
 */
export async function stuurSms(env, instelling, { naar, tekst }, doe = fetch) {
  const maak = instelling.dienst === 'brevo' ? naarBrevo : naarSpryng;
  // In België vervangt de operator de afzender meestal door een kort nummer. Daarom staat de club in de tekst.
  const [adres, koppen, body] = maak(env.SMS_SLEUTEL, instelling, { naar, tekst: gewoneTekens(tekst), afzender: 'TeamAssist' });
  const r = await doe(adres, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', ...koppen }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIJD) });
  if (r.ok) return;
  const data = await r.json().catch(() => null);
  throw Object.assign(new Error(`de sms-dienst gaf status ${r.status}${uitleg(data) ? ` (${uitleg(data)})` : ''}`), { status: r.status });
}
