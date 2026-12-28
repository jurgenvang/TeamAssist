// Een bestand aanbieden dat de app zelf ophaalde (0.88.0). Een gewone link kan niet:
// de route vraagt een token in de header.

export function bewaarAlsBestand(inhoud, naam, soort = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([inhoud], { type: soort }));
  const link = document.createElement('a');
  link.href = url;
  link.download = naam;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
