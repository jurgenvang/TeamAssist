// Face ID of vingerafdruk, het deel op het toestel (C61, 0.98.0). De controle zit in src/lib/passkeys.js.

const naarB64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const uitB64 = (tekst) => Uint8Array.from(atob(tekst.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Kent dit toestel Face ID, een vingerafdruk of iets dergelijks, en kan deze browser eraan? */
export async function kanSleutel() {
  try {
    return Boolean(navigator.credentials?.get) && (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

/** Vraagt het toestel een sleutel te maken. Gooit als iemand annuleert of als hij er al een heeft. */
export async function maakSleutel({ uitdaging, plaats, gebruiker, algoritmes, al }) {
  const { response: r } = await navigator.credentials.create({
    publicKey: {
      rp: { id: plaats, name: 'TeamAssist' },
      user: { id: uitB64(gebruiker.id), name: gebruiker.adres, displayName: gebruiker.naam },
      challenge: uitB64(uitdaging),
      pubKeyCredParams: algoritmes.map((alg) => ({ type: 'public-key', alg })),
      excludeCredentials: al.map((id) => ({ type: 'public-key', id: uitB64(id) })),
      // Op het toestel zelf, en te vinden zonder dat je eerst je adres typt.
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
      attestation: 'none',
      timeout: 120000,
    },
  });
  return { client: naarB64(r.clientDataJSON), auth: naarB64(r.getAuthenticatorData()), sleutel: naarB64(r.getPublicKey()), alg: r.getPublicKeyAlgorithm() };
}

export async function tekenMet({ uitdaging, plaats }) {
  const { id, response: r } = await navigator.credentials.get({ publicKey: { challenge: uitB64(uitdaging), rpId: plaats, userVerification: 'required', timeout: 120000 } });
  return { id, client: naarB64(r.clientDataJSON), auth: naarB64(r.authenticatorData), handtekening: naarB64(r.signature) };
}

/** Een sleutel die hier niet meer bestaat: het toestel mag hem vergeten, als het dat kan. */
export function vergeetSleutel(id) {
  window.PublicKeyCredential?.signalUnknownCredential?.({ rpId: location.hostname, credentialId: id })?.catch(() => {});
}
