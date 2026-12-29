// Het aanmeldscherm en de balk zonder internet, in de browser (0.95.1). Een deel van nazicht.mjs.
//
// De rest van het nazicht begint altijd aangemeld, dus dit scherm zag tot 0.95.0 niemand na. Net daar
// ging het mis: een tik zonder zichtbaar gevolg, twee mails, en een oude melding die bleef staan.
// Supabase en de mail zijn hier nagemaakt; al de rest is de echte app.

const KOPPEN = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

/** @param {{ b: object, poort: number, opties: object, uit: string, mis: (tekst: string) => void }} w */
export async function aanmelden({ b, poort, opties, uit, mis }) {
  const klopt = (naam, is, hoort) => { if (is !== hoort) mis(`aanmelden, ${naam}: ${JSON.stringify(is)}, en niet ${JSON.stringify(hoort)}`); };
  const c = await b.newContext({ ...opties, locale: 'nl-BE' });
  await c.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
  const q = await c.newPage();
  q.on('pageerror', (e) => mis(`aanmelden: ${e.message}`));
  const st = { mails: 0, binnen: false, goed: false, wacht: null };
  await q.route('**/api/sessie/vernieuw', (r) => r.fulfill(st.binnen ? { json: { access_token: 't' } } : { status: 401, json: { fout: 'aanmelden vereist' } }));
  await q.route('**/api/sessie/start', (r) => { st.binnen = true; return r.fulfill({ json: { access_token: 't' } }); });
  await q.route('**/api/config', (r) => r.fulfill({ json: { versie: 'nazicht', supabase_url: 'https://v.supabase.co', supabase_publishable_key: 'x' } }));
  await q.route('**/api/aanmeldlink', async (r) => { st.mails += 1; await st.wacht; return r.fulfill({ json: { boodschap: 'x' } }); });
  await q.route('https://v.supabase.co/auth/v1/verify', (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: KOPPEN });
    st.code = JSON.parse(r.request().postData()).token;
    return r.fulfill(st.goed ? { headers: KOPPEN, json: { access_token: 'a', refresh_token: 'r' } } : { headers: KOPPEN, status: 403, json: { msg: 'Token has expired or is invalid' } });
  });
  const foto = async (naam) => {
    if (await q.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) mis(`${naam}: breder dan het scherm`);
    await q.screenshot({ path: `${uit}/${naam}.png`, fullPage: true });
  };
  const tekst = (id) => q.$eval(id, (x) => (x.hidden ? null : x.innerText.trim()));
  const balk = (hoort) => q.waitForFunction((t) => { const x = document.getElementById('offlinebalk'); const s = x.hidden ? '' : x.innerText.trim(); return t ? s.startsWith(t) : !s; }, hoort, { timeout: 5000 }).catch(async () => mis(`balk: geen "${hoort}" maar ${JSON.stringify([await tekst('#offlinebalk'), await q.evaluate(() => navigator.onLine), await q.isVisible('#app')])}`));

  await q.goto(`http://localhost:${poort}/`); await q.waitForSelector('#aanmelden:not([hidden])');
  await q.evaluate(() => localStorage.setItem('teamassist.adressen', JSON.stringify([{ id: 'a', email: 'petra@x.be' }, { id: 'b', email: 'iemand.met.een.heel.lang.adres@sportclub-voorbeeld.be' }])));
  await q.reload(); await q.waitForSelector('#eerder:not([hidden])'); await foto('aanmelden-1-adres');
  await q.click('#eerderlijst [data-vergeet^="iemand"]'); klopt('adressen na een kruisje', await q.$$eval('#eerderlijst [data-kies]', (d) => d.length), 1);
  await q.click('#eerderlijst [data-kies]'); klopt('gekozen adres', await q.inputValue('#email'), 'petra@x.be');

  await c.setOffline(true); await balk('Geen internet.'); await foto('aanmelden-2-geen-internet');
  await c.setOffline(false); await balk('');

  let laatDoor; st.wacht = new Promise((r) => { laatDoor = r; });
  await q.evaluate(() => { const k = document.getElementById('aanmeldknop'); k.click(); k.click(); k.click(); });
  klopt('de knop terwijl het loopt', await tekst('#aanmeldknop'), 'Bezig met versturen …'); await foto('aanmelden-3-bezig'); laatDoor();
  await q.waitForSelector('#aanmeldstap2:not([hidden])'); klopt('mails na drie tikken', st.mails, 1); klopt('waar je typt', await q.evaluate(() => document.activeElement.id), 'code');
  klopt('uitleg in de app', await q.isVisible('#codeinapp'), true); await foto('aanmelden-4-code');

  await q.fill('#code', ' 123 456.'); await q.click('#codeknop'); await q.waitForSelector('#aanmeldmelding:not([hidden])');
  klopt('de code zoals ze vertrekt', st.code, '123456'); klopt('foute code', /^Die code klopt niet/.test(await tekst('#aanmeldmelding')), true); await foto('aanmelden-5-fout');
  // Een iPhone sluit de app terwijl je de mail leest.
  await q.reload(); await q.waitForSelector('#aanmeldstap2:not([hidden])'); klopt('na heropenen', JSON.stringify([await tekst('#codeadres'), await q.inputValue('#code'), await tekst('#aanmeldmelding')]), JSON.stringify(['petra@x.be', '', null]));

  st.goed = true; await q.fill('#code', '654321'); await q.press('#code', 'Enter'); await q.waitForSelector('#app:not([hidden])', { timeout: 8000 });
  klopt('wat er nog staat', await q.evaluate(() => localStorage.getItem('teamassist.aanmelden')), null);
  await c.setOffline(true); await balk('Geen internet.'); await c.setOffline(false); await balk('');
  console.log(`  aanmelden: ${st.mails} mail na drie tikken, code ${st.code}, binnen als ${await q.$eval('#topbalknaam', (x) => x.textContent)}, eerder: ${await q.evaluate(() => JSON.parse(localStorage.getItem('teamassist.adressen')).map((a) => a.email).join(', '))}`);
  await c.close();
}
