// Wie doet de techniek? (T27, 0.75.0)
//
// Is er een IT-beheerder (rol ITADM), dan is het logboek van de taken, de mails,
// de clubbackup en de technische instellingen zijn werk, en krijgt hij de
// technische berichten. Is er geen, dan doet elke clubbeheerder het erbij: de
// splitsing mag nooit betekenen dat niemand het nog doet.
//
// Daarom telt enkel een IT-beheerder die ook echt kan aanmelden. Wordt hij
// inactief of verdwijnt zijn adres, dan komt alles vanzelf terug bij ADMIN.

const IT = `FROM rollen r JOIN personen p ON p.id = r.persoon_id
  WHERE r.rol = 'ITADM' AND p.actief = 1 AND p.is_testpersoon = 0 AND ifnull(p.email, '') <> ''`;

export async function isErItbeheerder(db) {
  return Boolean(await db.prepare(`SELECT 1 AS ja ${IT} LIMIT 1`).first());
}

/** Wie een technisch bericht krijgt: de IT-beheerders, en anders elke actieve ADMIN. */
export async function techniekbeheerders(db) {
  const it = (await db.prepare(`SELECT DISTINCT p.id ${IT}`).all()).results ?? [];
  if (it.length) return it.map((r) => r.id);
  const admins = await db
    .prepare(
      `SELECT DISTINCT p.id FROM rollen r JOIN personen p ON p.id = r.persoon_id
        WHERE r.rol = 'ADMIN' AND p.actief = 1 AND p.is_testpersoon = 0`
    )
    .all();
  return (admins.results ?? []).map((r) => r.id);
}

const ADRES = /[^\s<>:,;()"']+@[^\s<>:,;()"']+/g;
/** Een foutmelding noemt soms een adres. Wie geen personen mag zien, krijgt het niet te lezen. */
export const zonderAdressen = (tekst) => (tekst == null ? null : String(tekst).replace(ADRES, '(adres)'));
