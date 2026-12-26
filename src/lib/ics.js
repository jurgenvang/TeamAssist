// Een iCalendar-feed bouwen (uit officials/extern.js, 0.57.0 gedeeld).
//
// Tijden met TZID=Europe/Brussels, en een VTIMEZONE erbij: zonder leest Outlook
// de TZID niet, en stond een afspraak een of twee uur verschoven.

/** De vorm van een sleutel in de URL. */
export const SLEUTEL = /^[A-Za-z0-9_-]{16,}$/;

export const ics = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** 'jjjj-mm-dd' + 'uu:mm' als iCalendar-tijd in Brusselse lokale tijd (TZID). */
export const lokaal = (datum, uur) => `${datum.replace(/-/g, '')}T${uur.replace(':', '')}00`;

export function plusTweeUur(datum, uur) {
  const d = new Date(`${datum}T${uur}:00Z`);
  d.setUTCHours(d.getUTCHours() + 2);
  return lokaal(d.toISOString().slice(0, 10), d.toISOString().slice(11, 16));
}

/** Het moment van nu, als DTSTAMP. */
export const stempel = () => `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;

export function nieuweSleutel() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** De feed zelf. `events`: de VEVENT's, elk al als tekst. */
export function agendaAntwoord({ naam, bestand, prodid, events }) {
  const inhoud = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//TeamAssist//${prodid}//NL`,
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${ics(naam)}`,
    'X-WR-TIMEZONE:Europe/Brussels',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Brussels',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
  return new Response(inhoud, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `inline; filename="${bestand}"`,
      'cache-control': 'no-cache',
    },
  });
}
