// De privacyverklaring als HTML (0.65.0): voor de publieke pagina en voor het
// ontwerp bij Configuratie.

import { veilig } from './hulp.js';

const alineas = (lijst = []) => lijst.map((t) => `<p>${veilig(t)}</p>`).join('');

export function verklaringHtml({ delen, gegevens, sinds }) {
  const rijen = gegevens.map((g) =>
    `<h3>${veilig(g.naam)}</h3><ul><li>Wat: ${veilig(g.wat)}</li><li>Waarom: ${veilig(g.waarom)}</li>` +
    `<li>Wie ziet het: ${veilig(g.wie)}</li><li>Hoelang: ${veilig(g.hoelang)}</li></ul>`).join('');
  return delen.map((d) =>
    `<h2>${veilig(d.titel)}</h2>${d.gegevens ? rijen : ''}${alineas(d.tekst)}` +
    `${d.lijst ? `<ul>${d.lijst.map((t) => `<li>${veilig(t)}</li>`).join('')}</ul>` : ''}${alineas(d.slot)}`).join('') +
    (sinds ? `<p class="klein">Geldt sinds ${veilig(new Date(`${sinds}T12:00:00Z`).toLocaleDateString('nl-BE', { dateStyle: 'long' }))}.</p>` : '');
}
