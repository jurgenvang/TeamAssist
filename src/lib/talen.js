// De vertalingen (C11, 0.88.0): Nederlands|Frans|Engels, één per regel, op alfabet.
//
// Dit is de bron, voor alle talen samen. Een toestel krijgt enkel zijn eigen taal (S125, 0.109.0):
// na een wijziging maakt `node tools/genereer-preload.mjs` public/js/talen/fr.js en en.js opnieuw.
//
// {} wordt ingevuld; staat de volgorde anders in de vertaling, schrijf dan {1}, {2}.
// Nieuwe tekst in de app? test/talen.test.mjs zegt wat hier nog ontbreekt.

export const REGELS = `
- {} ({}) — op het terrein om {}|- {} ({}) — sur le terrain à {}|- {} ({}) — on the court at {}
- {} {} {} - {} (nog {} nodig)|- {} {} {} - {} (encore {} nécessaire(s))|- {} {} {} - {} ({} more needed)
- {} tegen {}: {} — antwoord voor {}|- {} contre {} : {} — réponds avant {}|- {} v {}: {} — answer before {}
— andere plaats —|— autre lieu —|— other place —
— correctie {}|— correction {}|— correction {}
— forfait|— forfait|— forfeit
— kies —|— choisir —|— choose —
— niemand —|— personne —|— nobody —
— vrije locatie —|— lieu libre —|— other location —
, en open de app daarna via dat icoon. Pas dan kan je hier meldingen aanzetten. Dat is een regel van Apple.|, puis ouvre l'app via cette icône. Ce n'est qu'alors que tu peux activer les notifications ici. C'est une règle d'Apple.|, and then open the app from that icon. Only then can you turn on notifications here. That is an Apple rule.
, jijzelf niet meegeteld|, sans te compter|, not counting yourself
, waarvan {} verwittigd|, dont {} averti|, {} of them notified
: {}e van {}|: {}e sur {}|: place {} of {}
. De coach ziet het meteen.|. Le coach le voit tout de suite.|. The coach sees it right away.
. Je ziet er enkel wat bij jouw rol hoort.|. Tu n'y vois que ce qui correspond à ton rôle.|. You only see what belongs to your role.
. Meld je daar aan en zet de app opnieuw op je beginscherm.|. Connecte-toi là et remets l'app sur ton écran d'accueil.|. Sign in there and add the app to your home screen again.
· {} keer aangeduid|· désigné {} fois|· assigned {} time(s)
· vertrekt om {}|· départ à {}|· leaves at {}
'{}' is geen postcode: in België zijn het vier cijfers|« {} » n'est pas un code postal : en Belgique, il a quatre chiffres|'{}' is not a postcode: in Belgium it has four digits
'{}' is geen telefoonnummer: vul één nummer in, zoals +32 470 12 34 56|« {} » n'est pas un numéro de téléphone : indique un seul numéro, comme +32 470 12 34 56|'{}' is not a phone number: enter one number, such as +32 470 12 34 56
"{}" gaat niet door? {} daar bericht van.|« {} » n'a pas lieu ? {} un message.|"{}" is cancelled? {} a message about it.
(coach)|(coach)|(coach)
(je eigen ploegen)|(tes propres équipes)|(your own teams)
(je hangt aan geen ploeg: je ziet ze allemaal)|(tu n'es lié à aucune équipe : tu les vois toutes)|(you are not linked to a team: you see them all)
(jouw ploeg)|(ton équipe)|(your team)
(nog in te vullen)|(encore à remplir)|(still to be filled in)
(via je ouder of de club)|(via ton parent ou le club)|(through your parent or the club)
(was {})|(avant {})|(was {})
{} — bellen|{} — appeler|{} — call
{} — correctie {}|{} — correction {}|{} — correction {}
{} — WhatsApp|{} — WhatsApp|{} — WhatsApp
{} · {} keer niet{} · {}|{} · {} fois absent{} · {}|{} · {} times absent{} · {}
{} 'Op de hoogte' stuurt je na elke ophaling één bericht als er iets veranderde: datum, uur, zaal of een uitslag.|{} « Me tenir au courant » t'envoie après chaque récupération un seul message si quelque chose a changé : date, heure, salle ou résultat.|{} 'Keep me posted' sends you one message after each fetch if something changed: date, time, venue or a result.
{} ({} om {}) gaat niet door: er is forfait gegeven.|{} ({} à {}) n'a pas lieu : il y a eu forfait.|{} ({} at {}) is cancelled: a forfeit was declared.
{} ({})|{} ({})|{} ({})
{} (ikzelf)|{} (moi-même)|{} (myself)
{} (nog {} nodig)|{} (encore {} nécessaire(s))|{} ({} more needed)
{} (ouder)|{} (parent)|{} (parent)
{} {} bewaard.|{} {} enregistré.|{} {} saved.
{} {} in die periode ook {}. Dat zeg je hiermee niet af: tik daar op Probleem melden.|{} {} dans cette période aussi {}. Ceci ne les annule pas : touche là Signaler un problème.|{} {} in that period also {}. This does not cancel those: tap Report a problem there.
{} {} niet: {}.|{} {} non : {}.|{} {} not: {}.
{} {} om {}|{} {} à {}|{} {} at {}
{} {} verwittigd.{}|{} {} averties.{}|{} {} notified.{}
{} {} wil dat berichten van de club enkel nog naar {} zelf gaan, en niet meer ook naar de ouders.|{} {} veut que les messages du club n'aillent plus qu'à {}, et plus aux parents.|{} {} wants messages from the club to go only to {}, and no longer to the parents.
{} ↗|{} ↗|{} ↗
{} Aanduidingen van de bond tot de wedstrijd voorbij is.|{} Désignations de la fédération jusqu'à la fin du match.|{} Federation assignments until the game is over.
{} aanduidingen vervallen|{} désignations annulées|{} assignments withdrawn
{} aanduidingen wachten en vertrekken|{} présences attendent et partent|{} entries are waiting and will be sent
{} aanduidingen zijn|{} présences ne sont|{} entries were
{} afwezig zonder verwittigen|{} absent sans avertir|{} absent without notice
{} afwezig, verwittigd|{} absent, averti|{} absent, notified
{} al op afwezig en {} zo.|{} déjà absent et {} ainsi.|{} already absent and {} so.
{} beslist wat er met je gegevens in TeamAssist gebeurt en is daarvoor verantwoordelijk.|{} décide de ce qui se passe avec tes données dans TeamAssist et en est responsable.|{} decides what happens to your data in TeamAssist and is responsible for it.
{} bestaande ouderkoppeling(en) staan niet meer in het bestand — die blijven staan tenzij je ze zelf ontkoppelt op het persoonsscherm.|{} lien(s) existant(s) avec un parent ne figurent plus dans le fichier — ils restent, sauf si tu les supprimes toi-même sur la fiche de la personne.|{} existing parent link(s) are no longer in the file — they stay unless you unlink them yourself on the person's screen.
{} bij {} op {}|{} chez {} le {}|{} at {} on {}
{} Daarna blijft het zonder je naam bewaard, voor de statistieken.|{} Ensuite, conservé sans ton nom, pour les statistiques.|{} After that it is kept without your name, for statistics.
{} De berichten gingen naar het testadres, niet naar de mensen zelf.|{} Les messages sont allés à l'adresse de test, pas aux personnes elles-mêmes.|{} The messages went to the test address, not to the people themselves.
{} geen bericht{}: verwittig hen zelf.|{} pas de message{} : avertis-les toi-même.|{} no message{}: notify them yourself.
{} geen bericht{}.|{} pas de message{}.|{} no message{}.
{} gevolgde {}|{} suivis {}|{} followed {}
{} heeft geen eigen e-mailadres: de berichten gaan altijd naar de ouders.|{} n'a pas d'adresse e-mail propre : les messages vont toujours aux parents.|{} has no email address: the messages always go to the parents.
{} hier niet (meer) afgezegd worden. Laat het de coach weten.|{} plus être annulées ici. Préviens le coach.|{} no longer be cancelled here. Let the coach know.
{} Is er plaats voor allebei, dan hoef je niets te doen.|{} S'il y a de la place pour les deux, tu n'as rien à faire.|{} If there is room for both, you do not need to do anything.
{} is gesloten {}. {} daardoor niet door:|{} est fermé {}. {} donc pas lieu :|{} is closed {}. {} therefore cancelled:
{} is gesloten: {} gaat niet door|{} est fermée : {} n'a pas lieu|{} is closed: {} is cancelled
{} is toch open {}. {} gewoon door:|{} est quand même ouvert {}. {} lieu normalement :|{} is open after all {}. {} going ahead as normal:
{} is toch open: {} gaat toch door|{} reste ouverte : {} a quand même lieu|{} is open after all: {} will take place
{} is toegevoegd als ouder van {} en kreeg een bericht om zich aan te melden.|{} a été ajouté comme parent de {} et a reçu un message pour se connecter.|{} has been added as a parent of {} and got a message to sign in.
{} is toegevoegd als ouder van {}|{} a été ajouté comme parent de {}|{} has been added as a parent of {}
{} Je eigen nummer delen kan bij Mijn gegevens.|{} Tu peux partager ton propre numéro dans Mes données.|{} You can share your own number in My details.
{} Je ouder beslist hierover.|{} Ton parent décide.|{} Your parent decides about this.
{} jongens|{} garçons|{} boys
{} meisjes|{} filles|{} girls
{} minuten vooraf|{} minutes à l'avance|{} minutes beforehand
{} minuten|{} minutes|{} minutes
{} moet je fluiten:|{} tu dois siffler :|{} you are officiating:
{} naar het testadres, niet naar de mensen zelf.|{} à l'adresse de test, pas aux personnes elles-mêmes.|{} to the test address, not to the people themselves.
{} niet bewaard: {}.|{} pas enregistré : {}.|{} not saved: {}.
{} niet geselecteerd|{} pas sélectionné|{} not selected
{} niets ingevuld|{} rien rempli|{} nothing filled in
{} nieuw of bijgewerkt, {} ongewijzigd, {} handmatig gewijzigd (blijft staan), {} vakantie, {} zaalsluiting|{} nouveaux ou mis à jour, {} inchangés, {} modifiés à la main (restent), {} vacances, {} fermeture de salle|{} new or updated, {} unchanged, {} changed by hand (stay), {} holiday, {} venue closed
{} nieuwe ouderkoppelingen|{} nouveaux liens avec un parent|{} new parent links
{} nog niet. Je ziet eerst wie het zijn.|{} pas encore. Tu vois d'abord qui c'est.|{} not yet. You first see who they are.
{} nu op aanwezig, en {} dus.|{} maintenant comme présent, donc {} aussi.|{} now set to present, so {} too.
{} om {} — forfait, gaat niet door|{} à {} — forfait, n'a pas lieu|{} at {} — forfeit, cancelled
{} om {} — je staat weer als beschikbaar|{} à {} — tu es à nouveau disponible|{} at {} — you are listed as available again
{} om {}|{} à {}|{} at {}
{} ongelezen bericht{}|{1} message(s) non lu(s)|{1} unread message(s)
{} op {} gaat niet door.|{} le {} n'a pas lieu.|{} on {} is cancelled.
{} op afwezig.|{} comme absent.|{} as absent.
{} op de hoogte houden|Tenir au courant pour {}|Keep me posted on {}
{} op een antwoord{}|{} une réponse{}|{} for an answer{}
{} personen|{} personnes|{} people
{} plaatsen|{} places|{} seats
{} ploeg{}|{1} équipe(s)|{1} team(s)
{} rij(en) met een fout, worden overgeslagen:|{} ligne(s) avec une erreur, ignorées :|{} row(s) with an error, skipped:
{} rijdt niet mee|{} ne part pas avec cette voiture|{} is not riding along
{} rijdt niet meer naar {}|{} ne conduit plus à {}|{} is no longer driving to {}
{} rijdt niet meer naar de wedstrijd van {}. Je hebt dus geen plaats meer. Zoek in de app een andere auto, bij die wedstrijd in Mijn agenda.|{} ne conduit plus au match de {}. Tu n'as donc plus de place. Cherche dans l'app une autre voiture, à ce match dans Mon agenda.|{} is no longer driving to the game of {}. So you no longer have a seat. Look for another car in the app, at that game in My calendar.
{} spelers antwoordden|{} joueurs ont répondu|{} players answered
{} spelers zouden bijgewerkt worden|{} joueurs seraient mis à jour|{} players would be updated
{} spelers|{} joueurs|{} players
{} staat deze keer niet op de selectie.|{} n'est pas dans la sélection cette fois.|{} is not in the selection this time.
{} staat|{} est|{} is
{} te fluiten: kan {}? —|{} à siffler : {} peut ? —|{} to officiate: can {}? —
{} te fluiten|{} à siffler|{} to officiate
{} te laat|{} en retard|{} late
{} tegen {}|{} contre {}|{} v {}
{} thuis tegen {}: {}|{} à domicile contre {} : {}|{} at home v {}: {}
{} tonen|Afficher {}|Show {}
{} 12 uur tot {} 12 uur — {} van {} ploegen{}.|{} midi au {} midi — {} équipes sur {}{}.|{} noon to {} noon — {} of {} teams{}.
{} tot {}|{} à {}|{} to {}
{} trainingen botsen met een thuiswedstrijd|{} entraînements en conflit avec un match à domicile|{} practices clash with a home game
{} trainingen in {}|{} entraînements à {}|{} practices in {}
{} trainingen|{} entraînements|{} practices
{} uit tegen {}: {}|{} en déplacement contre {} : {}|{} away v {}: {}
{} uitgesloten|{} exclu|{} excluded
{} uur{}|{} h{}|{} h{}
{} uur|{} heure(s)|{} hour(s)
{} van {} aangevinkt.|{} sur {} cochés.|{} of {} ticked.
{} van {} tot {}: {}|{} de {} à {} : {}|{} from {} to {}: {}
{} van {} tot {}|{} de {} à {}|{} from {} to {}
{} van {} trainingen|{} entraînements sur {}|{} of {} practices
{} van {} verwittigd|{} sur {} avertis|{} of {} notified
{} van {}|{} de {}|{} of {}
{} van de bond|{} de la fédération|{} from the federation
{} vanzelf zodra je weer internet hebt.|{} automatiquement dès que tu as à nouveau internet.|{} automatically once you are back online.
{} verwittigd.|{} averti(s).|{} notified.
{} verwittigd|{} averti(s)|{} notified
{} voegde een losse training toe voor {}: {}.|{} a ajouté un entraînement isolé pour {} : {}.|{} added a one-off practice for {}: {}.
{} volgen|Suivre {}|Follow {}
{} vraagt je toestemming|{} demande ton accord|{} asks for your permission
{} vraagt om ze enkel nog naar {} te sturen. Geef je toestemming?|{} demande de ne plus les envoyer qu'à {}. Donnes-tu ton accord ?|{} asks to send them only to {}. Do you agree?
{} vraagt:|{} demande :|{} asks:
{} vrij|{} libre(s)|{} free
{} wedstrijd(en) nog te beantwoorden|{} match(s) encore à répondre|{} game(s) still to answer
{} wedstrijd(en) zonder scheidsrechter, {} tot {}|{} match(s) sans arbitre, du {} au {}|{} game(s) without a referee, {} to {}
{} wedstrijden gewijzigd|{} matchs modifiés|{} games changed
{} wedstrijden zonder scheidsrechter dit weekend|{} matchs sans arbitre ce week-end|{} games without a referee this weekend
{} wedstrijden: je staat weer als beschikbaar|{} matchs : tu es à nouveau disponible|{} games: you are listed as available again
{} weer op een antwoord.|{} à nouveau une réponse.|{} for an answer again.
{} wijzigingen bij de ploegen die je volgt|{} modifications chez les équipes que tu suis|{} changes at the teams you follow
{} wijzigingen|{} modifications|{} changes
{} wil de berichten van de club niet meer naar de ouders laten gaan|{} ne veut plus que les messages du club aillent aux parents|{} no longer wants the club's messages to go to the parents
{} zei{} al ja|{1} a (ont) déjà dit oui|{1} already said yes
{} zit dit seizoen nog in geen ploeg. Klopt dat niet, laat het de club weten.|{} n'est encore dans aucune équipe cette saison. Si c'est faux, préviens le club.|{} is not in any team yet this season. If that is wrong, let the club know.
{} zo dadelijk.|{} bientôt.|{} shortly.
{}, {} om {}|{}, {} à {}|{}, {} at {}
{}, {}: {} traint van {} tot {}, en {} speelt er om {} tegen {}.|{}, {} : {} s'entraîne de {} à {}, et {} y joue à {} contre {}.|{}, {}: {} practises from {} to {}, and {} plays there at {} vs {}.
{}: {} om {} — antwoord {}|{} : {} à {} — répondre {}|{}: {} at {} — answer {}
{}: een rugnummer is 0, 00 of 1 tot 99|{} : un numéro de maillot est 0, 00 ou 1 à 99|{}: a shirt number is 0, 00 or 1 to 99
{}: het is een andere dag, dus iedereen antwoordt opnieuw.|{} : c'est un autre jour, donc tout le monde répond à nouveau.|{}: it is a different day, so everyone answers again.
{}:|{} :|{}:
{}In de app antwoorden kan niet meer. {}Laat het de coach weten.|{}Répondre dans l'app n'est plus possible. {}Préviens le coach.|{}Answering in the app is no longer possible. {}Let the coach know.
• {}|• {}|• {}
← Alle ploegen|← Toutes les équipes|← All teams
← Programma|← Programme|← Schedule
1 aanduiding wacht en vertrekt|1 présence attend et part|1 entry is waiting and will be sent
1 persoon|1 personne|1 person
1 speler antwoordde|1 joueur a répondu|1 player answered
1 speler|1 joueur|1 player
1 training|1 entraînement|1 practice
1 uur en 15 minuten vooraf|1 heure et 15 minutes à l'avance|1 hour and 15 minutes beforehand
1 uur en 30 minuten vooraf|1 heure et 30 minutes à l'avance|1 hour and 30 minutes beforehand
1 uur vooraf|1 heure à l'avance|1 hour beforehand
1 wijziging|1 modification|1 change
120 dagen. De welkomstmail tot je vertrek.|120 jours. L'e-mail de bienvenue jusqu'à ton départ.|120 days. The welcome email until you leave.
15 minuten vooraf|15 minutes à l'avance|15 minutes beforehand
24 seconden|24 secondes|Shot clock
24seconden|24 secondes|Shot clock
30 minuten vooraf|30 minutes à l'avance|30 minutes beforehand
45 minuten vooraf|45 minutes à l'avance|45 minutes beforehand
aan.|.|.
Aan|À|To
Aanduiding vervallen: {} — {}|Désignation annulée : {} — {}|Assignment withdrawn: {} — {}
Aanduiding vervallen|Désignation annulée|Assignment withdrawn
Aanduidingen van Basketbal Vlaanderen ook in mijn agendalink en herinneringen|Aussi les désignations de Basketbal Vlaanderen dans mon lien d'agenda et mes rappels|Also include Basketbal Vlaanderen assignments in my calendar link and reminders
Aanduidingen|Désignations|Assignments
aangeduid door Basketbal Vlaanderen|désigné par Basketbal Vlaanderen|assigned by Basketbal Vlaanderen
Aangeduid: {} — {}|Désigné : {} — {}|Assigned: {} — {}
aangeduid|désigné|assigned
Aangeduid|Désigné|Assigned
Aangemaakt.|Créé.|Created.
Aangemeld met {}|Connecté avec {}|Signed in with {}
Aangetikt: {} aanwezig, {} afwezig, {} nog niet.|Cochés : {} présents, {} absents, {} pas encore.|Ticked: {} present, {} absent, {} not yet.
Aanmelden als …|Se connecter comme …|Sign in as …
Aanmelden als iemand anders|Se connecter comme quelqu'un d'autre|Sign in as someone else
Aanmelden lukte niet. Vraag een nieuwe mail en probeer het opnieuw.|La connexion a échoué. Demande un nouvel e-mail et réessaie.|Signing in failed. Ask for a new email and try again.
aanmelden vereist|connexion requise|sign-in required
Aanmelden|Se connecter|Sign in
Aanwezig op het terrein om {}.|Présent sur le terrain à {}.|Be on the court at {}.
aanwezig|présent|present
Aanwezig|Présent|Present
Aanwezigheden als bestand|Présences en fichier|Attendance as a file
Aanwezigheden, gemaakt op {}|Présences, établies le {}|Attendance, made on {}
Aanwezigheden|Présences|Attendance
Aanwezigheid — training|Présence — entraînement|Attendance — practice
Aanwezigheid — wedstrijd|Présence — match|Attendance — game
Aanwezigheid{} →|Présence{} →|Attendance{} →
Aanwezigheid|Présence|Attendance
Aanwezigheidslijst afdrukken|Imprimer la liste de présence|Print attendance list
Account bewaard{}. Laatst getest op {}.|Compte enregistré{}. Dernier test le {}.|Account saved{}. Last tested on {}.
Account van Basketbal Vlaanderen (niet verplicht)|Compte Basketbal Vlaanderen (facultatif)|Basketbal Vlaanderen account (optional)
Account van Basketbal Vlaanderen|Compte Basketbal Vlaanderen|Basketbal Vlaanderen account
achternaam|nom|last name
Achternaam|Nom|Last name
actief|actif|active
activiteit kan|activité ne peut|event can
activiteit staat|activité est|event is
Activiteit toevoegen|Ajouter une activité|Add event
activiteit wacht|activité attend|event is waiting
activiteit|activité|event
Activiteit|Activité|Event
activiteiten kunnen|activités ne peuvent|events can
activiteiten staan|activités sont|events are
activiteiten wachten|activités attendent|events are waiting
Activiteiten|Activités|Events
Af en toe handig|Pratique de temps en temps|Handy now and then
AFGELAST: {}|ANNULÉ : {}|CANCELLED: {}
Afgelast:|Annulé :|Cancelled:
afgelast|annulé|cancelled
Afgelasten of verplaatsen|Annuler ou déplacer|Cancel or move
Afgelasten|Annuler l'activité|Cancel event
Afmelden|Se déconnecter|Sign out
Afspraak bij een wedstrijd|Rendez-vous pour un match|Meeting time for a game
Afwezig van {} tot en met {}|Absent du {} au {} inclus|Absent from {} up to and including {}
afwezig, niet verwittigd|absent, non averti|absent, no notice
afwezig, verwittigd|absent, averti|absent, notified
Afwezig: {}|Absent : {}|Absent: {}
afwezig|absent|absent
Afwezig|Absent|Absent
agenda als|agenda en|calendar as
Agendalink enkel voor fluiten|Lien d'agenda uniquement pour l'arbitrage|Calendar link for officiating only
Al een tijd niet gezien|Pas vu depuis un moment|Not seen for a while
al gespeeld, geen bericht|déjà joué, pas de message|already played, no message
Alles|Tout|All
Alles aanvinken|Tout cocher|Tick all
Alles beantwoord{}.|Tout est répondu{}.|Everything answered{}.
alles bezet|complet|all full
Alles downloaden|Tout télécharger|Download everything
Alles gelezen|Tout marquer comme lu|Mark all as read
Alles van deze en volgende maand is beantwoord.|Tout est répondu pour ce mois et le suivant.|Everything for this month and next has been answered.
Alles van jezelf|Tout ce qui te concerne|Everything about you
Alles voor beheerders staat bij|Tout pour les gestionnaires se trouve sous|Everything for admins is under
Als Youth Official Admin: in het tabblad "Aanduidingen" duid je aan wie welke wedstrijd fluit.|Comme Admin Youth Official : dans l'onglet « Désignations », tu désignes qui siffle quel match.|As Youth Official Admin: in the "Assignments" tab you assign who officiates which game.
Als coach of coördinator: in het tabblad "Ploegen" zie je wie er komt, stel je de aanwezigheden vast en maak je de selectie.|Comme coach ou coordinateur : dans l'onglet « Équipes », tu vois qui vient, tu notes les présences et tu fais la sélection.|As a coach or coordinator: in the "Teams" tab you see who is coming, record attendance and make the selection.
Als coach|En tant que coach|As coach
Als coördinator|En tant que coordinateur|As coordinator
Als IT Admin: in het tabblad "Beheer" staan het logboek, de geplande taken, de mails, de backup en de technische instellingen.|Comme Admin IT : l'onglet « Gestion » contient le journal, les tâches planifiées, les e-mails, la sauvegarde et les réglages techniques.|As IT Admin: the "Admin" tab has the log, the scheduled tasks, the emails, the backup and the technical settings.
Als je dit leest, werken mails van TeamAssist.|Si tu lis ceci, les e-mails de TeamAssist fonctionnent.|If you are reading this, emails from TeamAssist work.
Als official: in het tabblad "Beschikbaarheden" zeg je bij elke wedstrijd of je kan fluiten, ook als het nee is. Ja betekent dat je beschikbaar bent. Word je aangeduid, dan krijg je daar apart bericht van. Lukt het toch niet, meld dat dan bij die wedstrijd in de app.|Comme officiel : dans l'onglet « Disponibilités », tu dis pour chaque match si tu peux siffler, même si c'est non. Oui veut dire que tu es disponible. Si tu es désigné, tu reçois un message à part. Si ça ne va finalement pas, signale-le dans l'app à ce match.|As an official: in the "Availability" tab you say for each game whether you can officiate, even if the answer is no. Yes means you are available. If you are assigned, you get a separate message. If it does not work out after all, report it at that game in the app.
Als official|En tant qu'officiel|As an official
Als ouder van een official: in het tabblad "Beschikbaarheden" kan je de beschikbaarheid van je kind invullen.|Comme parent d'un officiel : dans l'onglet « Disponibilités », tu peux remplir la disponibilité de ton enfant.|As the parent of an official: in the "Availability" tab you can fill in your child's availability.
Als ouder: in "Mijn agenda" op het Overzicht staan de trainingen en wedstrijden van je kinderen. Je kan voor hen aangeven of ze komen.|Comme parent : sous « Mon agenda » dans l'Aperçu se trouvent les entraînements et matchs de tes enfants. Tu peux indiquer pour eux s'ils viennent.|As a parent: under "My calendar" on the Overview are your children's practices and games. You can say for them whether they are coming.
Als ploegverantwoordelijke: in het tabblad "Ploegen" zie je wie er komt.|Comme responsable d'équipe : dans l'onglet « Équipes », tu vois qui vient.|As a team manager: in the "Teams" tab you see who is coming.
Als ploegverantwoordelijke|En tant que responsable d'équipe|As team manager
Als speler: in "Mijn agenda" op het Overzicht staan je trainingen en wedstrijden. Zeg bij elk of je komt, ook als het nee is.|Comme joueur : sous « Mon agenda » dans l'Aperçu se trouvent tes entraînements et matchs. Dis pour chacun si tu viens, même si c'est non.|As a player: under "My calendar" on the Overview are your practices and games. Say for each one whether you are coming, even if the answer is no.
Als Zaal Admin: in het tabblad "Beheer" staan de zalen met hun uren en sluitingen. Voegt een coach een losse training toe, dan krijg je bericht.|Comme Admin salles : l'onglet « Gestion » contient les salles avec leurs heures et fermetures. Si un coach ajoute un entraînement isolé, tu reçois un message.|As Hall Admin: the "Admin" tab has the venues with their hours and closures. If a coach adds a one-off practice, you get a message.
Ander uur: {}, {}|Autre heure : {}, {}|New time: {}, {}
Ander uur: {}|Autre heure : {}|Other time: {}
ander|autre|other
andere reden|autre raison|other reason
Andere reden|Autre raison|Other reason
Andere zaal: {}, {}|Autre salle : {}, {}|New venue: {}, {}
Andere zaal: {}|Autre salle : {}|Other venue: {}
Android: open {} in Chrome, tik op de drie puntjes en kies "App installeren" of "Toevoegen aan startscherm".|Android : ouvre {} dans Chrome, touche les trois points et choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».|Android: open {} in Chrome, tap the three dots and choose "Install app" or "Add to Home screen".
Annuleren|Annuler|Cancel
Antwoord op {}.|Réponds à {}.|Reply to {}.
antwoord vervalt|réponse expire|answer lapses
Antwoord: {}.|Réponse : {}.|Answer: {}.
Antwoorden kan niet meer: {}. Is er iets veranderd? Laat het de coach weten.|Répondre n'est plus possible : {}. Quelque chose a changé ? Préviens le coach.|Answering is no longer possible: {}. Has something changed? Let the coach know.
Antwoorden kan tot {} om {}.|Tu peux répondre jusqu'au {} à {}.|You can answer until {} at {}.
Antwoorden kan tot {}.|Tu peux répondre jusqu'à {}.|You can answer until {}.
antwoorden vervallen|réponses expirent|answers lapse
Antwoorden: {} komt, {} komt niet, {} zonder antwoord.|Réponses : {} viennent, {} ne viennent pas, {} sans réponse.|Answers: {} coming, {} not coming, {} no answer.
Antwoorden|Réponses|Answers
App installeren|Installer l'application|Install app
Assistent {} ({}): {}|Assistant {} ({}) : {}|Assistant {} ({}): {}
Assistent-coach|Coach adjoint|Assistant coach
band|lien|relation
Basketbal Vlaanderen aanvaardt die gebruikersnaam of dat wachtwoord niet|Basketbal Vlaanderen n'accepte pas ce nom d'utilisateur ou ce mot de passe|Basketbal Vlaanderen does not accept that username or password
Basketbal Vlaanderen antwoordt nu niet. Probeer het later opnieuw|Basketbal Vlaanderen ne répond pas pour l'instant. Réessaie plus tard|Basketbal Vlaanderen is not responding right now. Try again later
Basketbal Vlaanderen laat dit account nu niet toe. Meld je eerst aan op hun website en probeer het daarna opnieuw|Basketbal Vlaanderen n'autorise pas ce compte pour l'instant. Connecte-toi d'abord sur leur site, puis réessaie|Basketbal Vlaanderen does not allow this account right now. Sign in on their website first and then try again
Basketbal Vlaanderen, pdf|Basketbal Vlaanderen, pdf|Basketbal Vlaanderen, pdf
Basketbal Vlaanderen: {}|Basketbal Vlaanderen : {}|Basketbal Vlaanderen: {}
Bedankt om het te laten weten.|Merci de nous l'avoir signalé.|Thank you for letting us know.
Bedankt! {} staat nu in je agenda.|Merci ! {} est maintenant dans ton agenda.|Thanks! {} is now in your calendar.
Bedankt. Hieronder zie je wat ermee gebeurt.|Merci. Ci-dessous, tu vois ce qu'il en advient.|Thank you. Below you can see what happens with it.
bedrag|montant|amount
Begeleiding|Staff|Staff
Begeleidt één ploeg: aanwezigheden, selectie, trainingen wijzigen en berichten aan de ploeg.|Encadre une équipe : présences, sélection, modification des entraînements et messages à l'équipe.|Runs one team: attendance, selection, changing practices and messages to the team.
Begin|Début|Start
behalve jijzelf|sauf toi|except yourself
Beheer|Gestion|Admin
Youth Official Admin|Admin Youth Official|Youth Official Admin
Beheerders van de app kunnen ook via de databank en de reservekopie aan alles. Vulde je iets in voor een ander, of beheer je iets, dan staat daar bij dat jij het was. Een reservekopie die iemand bewaart, wordt niet mee opgeruimd.|Les gestionnaires de l'app ont aussi accès à tout via la base de données et la copie de sauvegarde. Si tu as rempli quelque chose pour quelqu'un d'autre ou si tu gères quelque chose, il y est noté que c'était toi. Une copie de sauvegarde que quelqu'un conserve n'est pas nettoyée.|The app's admins can also reach everything through the database and the backup. If you filled in something for someone else, or manage something, it is noted there that it was you. A backup that someone keeps is not cleaned up along with it.
Beheert de club: personen, rollen, ploegen, zalen en trainingen. Doet ook de techniek zolang er geen IT Admin is. Geef dit aan zo weinig mogelijk mensen.|Gère le club : personnes, rôles, équipes, salles et entraînements. S'occupe aussi de la technique tant qu'il n'y a pas de Admin IT. À donner au moins de personnes possible.|Runs the club: people, roles, teams, venues and practices. Also handles the technical side as long as there is no IT Admin. Give this to as few people as possible.
Beheert de officials: aanduiden, wedstrijden en vergoedingen. Geen personen of zalen.|Gère les officiels : désignations, matchs et indemnités. Pas de personnes ni de salles.|Manages the officials: assignments, games and allowances. No people or venues.
Beheert de zalen: zaaluren, sluitingen en rijtijden. Krijgt bericht als een coach een losse training toevoegt. Ziet geen personen.|Gère les salles : heures, fermetures et temps de trajet. Reçoit un message quand un coach ajoute un entraînement isolé. Ne voit pas les personnes.|Manages the venues: hours, closures and travel times. Gets a message when a coach adds a one-off practice. Does not see people.
Beide|Les deux|Both
bekeken|examiné|looked at
Bekijken|Voir|Preview
bel|tél|call
bellen|appeler|call
Bepalen wat je in de app mag.|Déterminer ce que tu peux faire dans l'app.|Determining what you may do in the app.
Bericht aan:|Message à :|Message to:
bericht ging|message est allé|message went
Bericht van de club|Message du club|Message from the club
Bericht|Message|Message
Berichten aan {} gaan enkel naar {}.|Les messages à {} ne vont qu'à {}.|Messages to {} only go to {}.
Berichten aan {} gaan ook naar de ouders.|Les messages à {} vont aussi aux parents.|Messages to {} also go to the parents.
Berichten aan ouders|Messages aux parents|Messages to parents
berichten gingen|messages sont allés|messages went
Berichten van de club gaan enkel naar jou, niet naar {}.|Les messages du club ne vont qu'à toi, pas à {}.|Messages from the club only go to you, not to {}.
Berichten van de club gaan ook naar {}.|Les messages du club vont aussi à {}.|Messages from the club also go to {}.
berichten via|messages par|messages by
Berichten|Messages|Messages
Beschikbaar|Disponible|Available
bestaat niet|n'existe pas|does not exist
Bestand met spelers en rollen|Fichier avec joueurs et rôles|File with players and roles
Bevestigen|Confirmer|Confirm
Bewaard: {}.{}|Enregistré : {}.{}|Saved: {}.{}
Bewaard: afwezig tot en met {}.|Enregistré : absent jusqu'au {} inclus.|Saved: absent up to and including {}.
Bewaard. {} op {}.|Enregistré. {} {}.|Saved. {} {}.
Bewaard. {}|Enregistré. {}|Saved. {}
Bewaard.|Enregistré.|Saved.
Bewaren|Enregistrer|Save
Bezig …|Un instant …|Working …
Bezig met laden …|Chargement …|Loading …
Bezig met uitzetten … Dit kan even duren. Hou de app open; hier komt te staan of het gelukt is.|Désactivation en cours … Cela peut prendre un moment. Garde l'app ouverte ; tu verras ici si ça a marché.|Turning off … This can take a moment. Keep the app open; you will see here whether it worked.
Bezig met versturen … Dit kan even duren.|Envoi en cours … Cela peut prendre un moment.|Sending … This can take a moment.
Bezig, stap {} van 3: {} … Dit kan een minuut duren. Hou de app open; hier komt te staan of het gelukt is.|En cours, étape {} sur 3 : {} … Cela peut prendre une minute. Garde l'app ouverte ; tu verras ici si ça a marché.|Working, step {} of 3: {} … This can take a minute. Keep the app open; you will see here whether it worked.
Bij {} vertrekt een mail later, want de daggrens is bereikt.|Pour {}, un e-mail part plus tard, car la limite du jour est atteinte.|For {} an email goes out later, because the daily limit has been reached.
Bij {} vertrekt minstens één mail later, want de daggrens is bereikt. Is het dringend, bel dan.|Pour {}, au moins un e-mail part plus tard, car la limite du jour est atteinte. Si c'est urgent, téléphone.|For {} at least one email goes out later, because the daily limit has been reached. If it is urgent, call them.
bij de bond: {}|à la fédération : {}|at the federation: {}
Bij de ploegen die je volgt in Mijn club:|Chez les équipes que tu suis dans Mon club :|At the teams you follow in My club:
Bij elke wedstrijd duid je dan aan wie meegaat. Spelers weten het pas als je publiceert.|Pour chaque match, tu indiques alors qui participe. Les joueurs ne le savent que quand tu publies.|For each game you then mark who is going. Players only find out when you publish.
bij Programma.|dans Programme.|under Schedule instead.
Bij|Sous|Under
Blijft met je naam bewaard, voor de boekhouding van de club.|Reste conservé avec ton nom, pour la comptabilité du club.|Is kept with your name, for the club's accounts.
Broncode|Code source|Source code
Bus|Boîte|Box
bv. Ploegfeest|p. ex. fête d'équipe|e.g. team party
bv. vertrek aan de sporthal|p. ex. départ à la salle|e.g. leaving from the sports hall
Categorie|Catégorie|Category
Cijfers|Chiffres|Figures
Cloudflare: de app en de databank.|Cloudflare : l'app et la base de données.|Cloudflare: the app and the database.
Club|Club|Club
Club Admin|Admin club|Club Admin
Beschikbaarheden|Disponibilités|Availability
Coach|Coach|Coach
code uit de mail|code reçu par e-mail|code from the email
Code uit de mail|Code reçu par e-mail|Code from the email
coördinator|coordinateur|coordinator
Coördinator|Coordinateur|Coordinator
correctie {}: {} × {}|correction {} : {} × {}|correction {}: {} × {}
correctie {}: {}|correction {} : {}|correction {}: {}
daar is niemand om te verwittigen|il n'y a personne à avertir|there is nobody to notify there
daarvan staan|dont sont|of which are
daarvan staat|dont est|of which is
Dag{},|Bonjour{},|Hi{},
Dag|Jour|Day
Dames senioren|Dames seniors|Women's seniors
Dan open je TeamAssist zoals elke andere app.{}|Tu ouvres alors TeamAssist comme n'importe quelle autre app.{}|You then open TeamAssist like any other app.{}
dat e-mailadres staat al bij iemand anders|cette adresse e-mail appartient déjà à quelqu'un d'autre|that email address already belongs to someone else
dat gezegd op|dit le|said on
dat is al gevraagd; de club bekijkt het|c'est déjà demandé ; le club examine|that has already been requested; the club is looking into it
dat is al je adres|c'est déjà ton adresse|that is already your address
dat is de eigen club|c'est ton propre club|that is your own club
dat is geen e-mailadres|ce n'est pas une adresse e-mail|that is not an email address
dat is je eigen adres|c'est ta propre adresse|that is your own address
dat is langer dan een jaar|c'est plus d'un an|that is longer than a year
dat is te lang|c'est trop long|that is too long
dat kan enkel als je onder je eigen naam werkt|ce n'est possible que sous ton propre nom|this is only possible under your own name
dat kan enkel voor je eigen ploeg|ce n'est possible que pour ta propre équipe|that is only possible for your own team
Dat kan pas als elke ouder toestemming geeft. Antwoorden doe je in de app, bij Mijn voorkeuren.|Ce n'est possible que si chaque parent donne son accord. Tu réponds dans l'app, sous Mes préférences.|That is only possible if every parent agrees. You answer in the app, under My preferences.
Dat lukt nu even niet. Probeer het straks opnieuw, of antwoord in de app.|Ça ne marche pas pour l'instant. Réessaie plus tard, ou réponds dans l'app.|That is not working right now. Try again later, or answer in the app.
dat lukt nu even niet|ça ne marche pas pour l'instant|that is not working right now
Dat lukte niet: {}.|Ça n'a pas marché : {}.|That did not work: {}.
Dat lukte niet: {}|Ça n'a pas marché : {}|That did not work: {}
Dat lukte niet.|Ça n'a pas marché.|That did not work.
dat mag enkel voor je minderjarig kind|ce n'est permis que pour ton enfant mineur|that is only allowed for your minor child
dat mag enkel voor jezelf of je minderjarig kind|ce n'est permis que pour toi-même ou ton enfant mineur|that is only allowed for yourself or your minor child
dat moment is al voorbij|ce moment est déjà passé|that moment has already passed
dat team bestaat niet in dit seizoen|cette équipe n'existe pas cette saison|that team does not exist this season
Dat uur valt buiten de zaaluren van de club.|Cette heure est en dehors des heures de salle du club.|That time is outside the club's venue hours.
dat waren {} pogingen vandaag. Probeer het morgen opnieuw, zodat de bond je account niet afsluit|c'étaient {} tentatives aujourd'hui. Réessaie demain, pour que la fédération ne bloque pas ton compte|that was {} attempts today. Try again tomorrow, so the federation does not lock your account
dat was de laatste poging voor vandaag; vraag de club om je adres te wijzigen|c'était la dernière tentative pour aujourd'hui ; demande au club de modifier ton adresse|that was the last attempt for today; ask the club to change your address
Dat zijn gegevens over je gezondheid. Je hoeft ze niet te geven: kies „andere reden”, en laat de toelichting leeg.|Ce sont des données sur ta santé. Tu n'es pas obligé de les donner : choisis « autre raison » et laisse la précision vide.|This is data about your health. You do not have to give it: choose 'other reason' and leave the explanation empty.
datum|date|date
Datum|Date|Date
de aanmeldpagina ziet er anders uit|la page de connexion a changé|the sign-in page looks different
De activiteit is afgelast.|L'activité est annulée.|The event has been cancelled.
De activiteit is bewaard.|L'activité est enregistrée.|The event is saved.
de afspraak moet tussen 0 en {} minuten vooraf liggen|le rendez-vous doit être entre 0 et {} minutes à l'avance|the meeting time must be between 0 and {} minutes beforehand
De andere officials en de Youth Official Admins.|Les autres officiels et les Admins Youth Official.|The other officials and the Youth Official Admins.
De app en je berichten komen in deze taal. Wat een coach of de club zelf schrijft, wordt niet vertaald. De handleiding en de schermen voor beheerders zijn er enkel in het Nederlands.|L'app et tes messages arrivent dans cette langue. Ce qu'un coach ou le club écrit lui-même n'est pas traduit. Le mode d'emploi et les écrans des gestionnaires n'existent qu'en néerlandais.|The app and your messages come in this language. What a coach or the club writes is not translated. The user guide and the admin screens are only available in Dutch.
De app is gemaakt door Jurgen van Geijstelen. © 2026.|L'app a été créée par Jurgen van Geijstelen. © 2026.|The app was made by Jurgen van Geijstelen. © 2026.
de app klaarzetten|préparer l'app|preparing the app
De app kon niet laden. Kijk je verbinding na en probeer opnieuw.|L'app n'a pas pu se charger. Vérifie ta connexion et réessaie.|The app could not load. Check your connection and try again.
De app laten werken zoals jij kiest.|Faire fonctionner l'app comme tu le choisis.|Making the app work the way you choose.
De app verbeteren en je laten weten wat ermee gebeurt.|Améliorer l'app et te dire ce qu'il en advient.|Improving the app and letting you know what happens with it.
De app zet één cookie, om je aangemeld te houden. Je keuzes, zoals de donkere modus, blijven op je toestel. Ook je agenda en, als coach, de aanwezigheden van je ploeg blijven daar hoogstens zeven dagen staan, zodat de app zonder internet werkt. Afmelden wist dat. Het e-mailadres waarmee je je aanmeldt, blijft op dat toestel als suggestie tot je het op het aanmeldscherm weghaalt. Er zijn geen cookies voor reclame of statistieken, en dus ook geen melding daarover. Het logo van de club haalt je toestel op bij Basketbal Vlaanderen.|L'app place un seul cookie, pour te garder connecté. Tes choix, comme le mode foncé, restent sur ton appareil. Ton agenda aussi et, si tu es coach, les présences de ton équipe y restent au maximum sept jours, pour que l'app fonctionne sans internet. La déconnexion les efface. L'adresse e-mail avec laquelle tu te connectes reste sur cet appareil comme suggestion, jusqu'à ce que tu l'enlèves sur l'écran de connexion. Il n'y a pas de cookies publicitaires ou statistiques, donc pas d'avertissement non plus. Ton appareil récupère le logo du club chez Basketbal Vlaanderen.|The app sets one cookie, to keep you signed in. Your choices, such as dark mode, stay on your device. Your calendar too and, if you are a coach, your team's attendance stay there for at most seven days, so the app works without internet. Signing out erases that. The email address you sign in with stays on that device as a suggestion, until you remove it on the sign-in screen. There are no cookies for advertising or statistics, so there is no notice about them either. Your device fetches the club's logo from Basketbal Vlaanderen.
De begeleiding duidde iemand anders aan.|Le staff a désigné quelqu'un d'autre.|The staff assigned someone else.
De begeleiding maakte de taak weer vrij.|Le staff a libéré la tâche.|The staff freed up the duty.
De begeleiding van alle ploegen|Le staff de toutes les équipes|The staff of all teams
De begeleiding van de ploeg en de beheerders.|Le staff de l'équipe et les gestionnaires.|The team staff and the admins.
De begeleiding van de ploeg kreeg hetzelfde bericht.|Le staff de l'équipe a reçu le même message.|The team's staff got the same message.
De begeleiding, de ploeg en de beheerders.|Le staff, l'équipe et les gestionnaires.|The staff, the team and the admins.
De begeleiding, je ploeggenoten en hun ouders, en de beheerders.|Le staff, tes coéquipiers et leurs parents, et les gestionnaires.|The staff, your teammates and their parents, and the admins.
De begeleiding; eens gepubliceerd ook de ploeg.|Le staff ; une fois publiée, aussi l'équipe.|The staff; once published also the team.
de begeleiding|le staff|the staff
De beheerder van het platform TeamAssist, dat meerdere clubs delen. Die ziet geen leden, tenzij de club dat tijdelijk toelaat om te helpen.|Le gestionnaire de la plateforme TeamAssist, partagée par plusieurs clubs. Il ne voit pas les membres, sauf si le club le permet temporairement pour aider.|The admin of the TeamAssist platform, which several clubs share. They do not see members, unless the club temporarily allows it in order to help.
De beheerders van de app kunnen ook rechtstreeks aan de databank, om problemen op te lossen.|Les gestionnaires de l'app peuvent aussi accéder directement à la base de données, pour résoudre des problèmes.|The app's admins can also access the database directly, to solve problems.
De Youth Official Admins.|Les Admins Youth Official.|The Youth Official Admins.
De beheerders zien je naam en antwoorden je zelf.|Les gestionnaires voient ton nom et te répondent eux-mêmes.|The admins see your name and reply to you themselves.
De beheerders. Een IT Admin ziet enkel technische regels, zonder je naam.|Les gestionnaires. Un Admin IT ne voit que des lignes techniques, sans ton nom.|The admins. An IT Admin only sees technical lines, without your name.
De beheerders. Van een coach ook zijn ploeg.|Les gestionnaires. Pour un coach, aussi son équipe.|The admins. For a coach also their team.
De beheerders.|Les gestionnaires.|The admins.
De berichten die de app je stuurde.|Les messages que l'app t'a envoyés.|The messages the app sent you.
de bond|la fédération|the federation
De club beheren|Gérer le club|Running the club
de club heeft dit niet voor jou aangezet|le club n'a pas activé ceci pour toi|the club has not turned this on for you
De club heeft nog geen privacyverklaring gepubliceerd.|Le club n'a pas encore publié de déclaration de confidentialité.|The club has not published a privacy statement yet.
De club kent je adres nu.|Le club connaît maintenant ton adresse.|The club now knows your address.
de club of jezelf|le club ou toi|the club or you
De club verstuurt nog geen berichten. Er is niets vertrokken.|Le club n'envoie pas encore de messages. Rien n'est parti.|The club does not send messages yet. Nothing was sent.
De club voegde {} niet toe als ouder van {}. Heb je daar vragen over, neem dan contact op met de club.|Le club n'a pas ajouté {} comme parent de {}. Si tu as des questions, contacte le club.|The club did not add {} as a parent of {}. If you have questions about this, contact the club.
De club voegde {} niet toe|Le club n'a pas ajouté {}|The club did not add {}
De club voegde je toe als ouder van {}. Je ziet nu de agenda en kan antwoorden in naam van je kind.|Le club t'a ajouté comme parent de {}. Tu vois maintenant l'agenda et tu peux répondre au nom de ton enfant.|The club added you as a parent of {}. You now see the calendar and can answer on behalf of your child.
De club volgt nog geen enkele ploeg in TeamAssist.|Le club ne suit encore aucune équipe dans TeamAssist.|The club does not follow any team in TeamAssist yet.
De club volgt nog geen enkele ploeg.|Le club ne suit encore aucune équipe.|The club does not follow any team yet.
De club weet het. Je hoort het zodra je je kan aanmelden.|Le club est au courant. Tu seras averti dès que tu pourras te connecter.|The club knows. You will hear as soon as you can sign in.
De club wijzigde je adres.|Le club a modifié ton adresse.|The club changed your address.
de club|le club|the club
De club|Le club|The club
De code klopt niet (meer): {}|Le code n'est pas (ou plus) correct : {}|The code is not (or no longer) correct: {}
De databank van deze club is nog niet gekoppeld.|La base de données de ce club n'est pas encore liée.|This club's database is not linked yet.
De Financieel Admin en de beheerders.|L'Admin finances et les gestionnaires.|The Finance Admin and the admins.
De handleiding staat onder je naam rechtsboven, en op {}/handleiding.html{}|Le mode d'emploi (en néerlandais) se trouve sous ton nom en haut à droite, et sur {}/handleiding.html{}|The user guide (in Dutch) is under your name at the top right, and at {}/handleiding.html{}
de hele club|tout le club|the whole club
De hele club|Tout le club|The whole club
De hele ploeg|Toute l'équipe|The whole team
de laatste dag ligt voor de eerste|le dernier jour est avant le premier|the last day is before the first
De link staat op je klembord. Voeg hem toe als agenda-abonnement.|Le lien est dans ton presse-papiers. Ajoute-le comme abonnement d'agenda.|The link is on your clipboard. Add it as a calendar subscription.
De losse training van {} gaat niet door: {}.|L'entraînement isolé de {} n'a pas lieu : {}.|The one-off practice of {} is cancelled: {}.
De losse training van {} gaat toch door: {}.|L'entraînement isolé de {} a quand même lieu : {}.|The one-off practice of {} is going ahead after all: {}.
De losse training van {} is verplaatst.|L'entraînement isolé de {} est déplacé.|The one-off practice of {} has been moved.
de mail kon niet vertrekken; probeer het straks opnieuw|l'e-mail n'a pas pu partir ; réessaie plus tard|the email could not be sent; try again later
de officials|les officiels|the officials
De officials|Les officiels|The officials
de opgavetermijn is verstreken|le délai de réponse est dépassé|the deadline for answering has passed
De ouders die meelezen, krijgen ze ook. In de mail staan knoppen om meteen te antwoorden. Dit kan één keer per dag.|Les parents qui lisent aussi le reçoivent également. L'e-mail contient des boutons pour répondre tout de suite. C'est possible une fois par jour.|Parents who read along get it too. The email has buttons to answer right away. This can be done once a day.
De ploeg en de zaal regelen.|Organiser l'équipe et la salle.|Organising the team and the venue.
De ploeg heeft dan al een andere training ({}–{}).|L'équipe a déjà un autre entraînement ({}–{}).|The team already has another practice then ({}–{}).
de ploeg heeft op dat uur al een training|l'équipe a déjà un entraînement à cette heure|the team already has a practice at that time
De ploeg samenstellen.|Composer l'équipe.|Putting the team together.
De ploeg speelt dan zelf: om {} tegen {}.|L'équipe joue elle-même à ce moment : à {} contre {}.|The team itself plays then: at {} vs {}.
De ploeg traint vanaf|L'équipe s'entraîne à partir du|The team practises from
De ploeg|L'équipe|The team
De privacyverklaring laden lukt nu even niet. Probeer het straks opnieuw.|La déclaration de confidentialité ne peut pas être chargée pour l'instant. Réessaie plus tard.|The privacy statement cannot be loaded right now. Try again later.
De reden en de toelichting tot {} na het seizoen. De rest: {}|La raison et la précision jusqu'au {} après la saison. Le reste : {}|The reason and explanation until {} after the season. The rest: {}
De selectie is niet meer gepubliceerd. Kijk ze na en publiceer ze opnieuw.|La sélection n'est plus publiée. Vérifie-la et publie-la à nouveau.|The selection is no longer published. Check it and publish it again.
De selectie voor de wedstrijd van {} is bekend. Je staat er deze keer niet bij.|La sélection pour le match de {} est connue. Tu n'en fais pas partie cette fois.|The selection for the game of {} has been announced. You are not in it this time.
De selectie was al gepubliceerd: publiceer opnieuw om iedereen te verwittigen.|La sélection était déjà publiée : publie à nouveau pour avertir tout le monde.|The selection was already published: publish again to notify everyone.
De taak is weer vrij.|La tâche est à nouveau libre.|The duty is free again.
de termijn moet tussen 0 en {} uur liggen|le délai doit être entre 0 et {} heures|the deadline must be between 0 and {} hours
De testpersoon krijgt geen welkomstmail.|La personne test ne reçoit pas d'e-mail de bienvenue.|The test person does not get a welcome email.
de testpersoon rijdt niet: die komt in de echte lijsten|la personne test ne conduit pas : elle apparaîtrait dans les vraies listes|the test person does not drive: they would appear in the real lists
de toestemming|l'autorisation|the permission
De training gaat toch door.|L'entraînement a lieu quand même.|The practice is going ahead after all.
De training is afgelast.|L'entraînement est annulé.|The practice has been cancelled.
De training is verplaatst.|L'entraînement est déplacé.|The practice has been moved.
De training staat erbij.|L'entraînement est ajouté.|The practice has been added.
De training van {} gaat niet door|L'entraînement de {} n'a pas lieu|The practice of {} is cancelled
De training van {} gaat toch door|L'entraînement de {} a quand même lieu|The practice of {} is going ahead after all
De training van {} is verplaatst naar {}|L'entraînement de {} est déplacé au {}|The practice of {} has been moved to {}
De training van {} is verplaatst.|L'entraînement de {} est déplacé.|The practice of {} has been moved.
De training van {} om {} is verplaatst naar {}|L'entraînement de {} à {} est déplacé : {}|The practice of {} at {} has been moved to {}
De training van {} op {} gaat niet door.{}|L'entraînement de {} du {} n'a pas lieu.{}|The practice of {} on {} is cancelled.{}
De training van {} was afgelast, maar gaat toch door: {}.{}|L'entraînement de {} était annulé, mais a quand même lieu : {}.{}|The practice of {} was cancelled, but is going ahead after all: {}.{}
de volledige naam|le nom complet|the full name
De vraag ging naar {} ouder(s). Tot iedereen ja zegt, blijft het zoals het is.|La demande est allée à {} parent(s). Tant que tout le monde n'a pas dit oui, rien ne change.|The request went to {} parent(s). Until everyone says yes, it stays as it is.
De vraag staat open in het logboek tot je ze afhandelt.|La question reste ouverte dans le journal jusqu'à ce que tu la traites.|The question stays open in the log until you handle it.
De website van de bond|Le site de la fédération|The federation's website
De website van de club kan bij de app opvragen wie welke wedstrijd fluit, met {}.|Le site du club peut demander à l'app qui siffle quel match, avec {}.|The club's website can ask the app who officiates which game, with {}.
De wedstrijd van {} om {} in {} tegen {} gaat niet door|Le match du {} à {} à {} contre {} n'a pas lieu|The game on {} at {} in {} v {} is cancelled
De wedstrijd van {} om {} tegen {} gaat niet door|Le match du {} à {} contre {} n'a pas lieu|The game on {} at {} v {} is cancelled
de wedstrijd van {} om {}|le match de {} à {}|the game of {} at {}
De wedstrijd van {} van {} om {} in {} tegen {} gaat niet door.|Le match de {} du {} à {} à {} contre {} n'a pas lieu.|The game of {} on {} at {} in {} v {} is cancelled.
De wedstrijd van {} van {} om {} tegen {} gaat niet door.|Le match de {} du {} à {} contre {} n'a pas lieu.|The game of {} on {} at {} v {} is cancelled.
de wedstrijd|le match|the game
De wedstrijden, uitslagen en rangschikkingen komen van Basketbal Vlaanderen en blijven van hen. De gegevens van de leden zijn van de club, en geen deel van de app.|Les matchs, résultats et classements viennent de Basketbal Vlaanderen et leur appartiennent. Les données des membres appartiennent au club et ne font pas partie de l'app.|The games, results and standings come from Basketbal Vlaanderen and remain theirs. The members' details belong to the club and are not part of the app.
Alle {} terreinen zijn bezet: {}.|Les {} terrains sont tous occupés : {}.|All {} courts are taken: {}.
De zaal is bezet: {} traint er van {} tot {}.|La salle est occupée : {} s'y entraîne de {} à {}.|The venue is taken: {} practises there from {} to {}.
De zaal is bezet: wedstrijd van {} om {}.|La salle est occupée : match de {} à {}.|The venue is taken: game of {} at {}.
De zaal is dan gesloten: {}.|La salle est alors fermée : {}.|The venue is closed then: {}.
De zaal is dan gesloten.|La salle est alors fermée.|The venue is closed then.
De zaal is dan gesloten{}.|La salle est alors fermée{}.|The venue is closed then{}.
Deel van de ploeg|Partie de l'équipe|Part of the team
Deze aanduidingen zijn ingetrokken:|Ces désignations ont été retirées :|These assignments have been withdrawn:
Deze afwezigheid schrappen? Wat er nog moet komen, wacht dan weer op een antwoord.|Supprimer cette absence ? Ce qui doit encore venir attend alors à nouveau une réponse.|Delete this absence? What is still to come will then be waiting for an answer again.
deze agendalink is niet (meer) geldig|ce lien d'agenda n'est pas (ou plus) valable|this calendar link is not (or no longer) valid
Deze bedrijven verwerken gegevens in onze opdracht:|Ces entreprises traitent des données pour notre compte :|These companies process data on our behalf:
Deze browser kan geen meldingen ontvangen. Je krijgt alles per mail.|Ce navigateur ne peut pas recevoir de notifications. Tu reçois tout par e-mail.|This browser cannot receive notifications. You get everything by email.
Deze en volgende maand staat er niets gepland.|Rien n'est prévu ce mois-ci ni le mois prochain.|Nothing is planned this month or next.
Deze link werkt niet meer. Een link werkt één keer, en een uur lang. Vraag een nieuwe mail.|Ce lien ne fonctionne plus. Un lien fonctionne une seule fois, pendant une heure. Demande un nouvel e-mail.|This link no longer works. A link works once, for one hour. Ask for a new email.
Nog bezig. Is je internet traag, dan kan dit even duren.|Encore en cours. Si ta connexion est lente, cela peut prendre un moment.|Still working. If your internet is slow, this can take a while.
Deze link werkt niet meer. Antwoord in de app.|Ce lien ne fonctionne plus. Réponds dans l'app.|This link no longer works. Answer in the app.
Deze periode verwijderen?|Supprimer cette période ?|Delete this period?
deze persoon speelt in geen enkele ploeg|cette personne ne joue dans aucune équipe|this person does not play in any team
deze persoon speelt niet in deze ploeg|cette personne ne joue pas dans cette équipe|this person does not play in this team
deze persoon speelt niet in dit team|cette personne ne joue pas dans cette équipe|this person does not play in this team
deze persoon staat op inactief|cette personne est inactive|this person is inactive
Deze ploeg heeft geen spelers.|Cette équipe n'a pas de joueurs.|This team has no players.
Deze reeks stoppen? Bestaande trainingen blijven staan.|Arrêter cette série ? Les entraînements existants restent.|Stop this series? Existing practices stay.
Deze selectie publiceren? Elke speler krijgt bericht of hij erbij is.|Publier cette sélection ? Chaque joueur reçoit un message disant s'il en fait partie.|Publish this selection? Every player gets a message saying whether they are in it.
Deze taak teruggeven? Dan kan iemand anders ze nemen.|Rendre cette tâche ? Quelqu'un d'autre pourra alors la prendre.|Give this duty back? Someone else can then take it.
Deze training gaat|Cet entraînement n'a|This practice is
Deze trainingen gaan|Ces entraînements n'ont|These practices are
deze wedstrijd gaat niet door: er is forfait gegeven|ce match n'a pas lieu : il y a eu forfait|this game is cancelled: a forfeit was declared
deze wedstrijd gaat niet door|ce match n'a pas lieu|this game is cancelled
deze wedstrijd is al begonnen of voorbij|ce match a déjà commencé ou est passé|this game has already started or is over
deze wedstrijd is al voorbij|ce match est déjà passé|this game is already over
Deze wedstrijd is gewijzigd.|Ce match a été modifié.|This game has changed.
deze wedstrijd staat niet in jouw lijst|ce match n'est pas dans ta liste|this game is not in your list
deze wedstrijd|ce match|this game
Deze wedstrijden fluit je. Lukt het niet, meld dat dan.|Tu siffles ces matchs. Si ça ne va pas, signale-le.|You officiate these games. If you can't, report it.
Deze wedstrijden zijn gewijzigd.|Ces matchs ont été modifiés.|These games have changed.
deze wedstrijden|ces matchs|these games
die activiteit bestaat niet meer|cette activité n'existe plus|that event no longer exists
die activiteit bestaat niet|cette activité n'existe pas|that event does not exist
die activiteit is al afgelast|cette activité est déjà annulée|that event has already been cancelled
die activiteit kan je niet wijzigen|tu ne peux pas modifier cette activité|you cannot change that event
die afwezigheid bestaat niet (meer)|cette absence n'existe pas (ou plus)|that absence does not (or no longer) exist
die auto is intussen vol of rijdt niet meer|cette voiture est entre-temps complète ou ne part plus|that car is full by now or no longer going
die code is niet meer geldig|ce code n'est plus valable|that code is no longer valid
Die code klopt niet (meer).|Ce code n'est pas (ou plus) correct.|That code is not (or no longer) correct.
Die dag is een feestdag ({}), en de zaal is dan gewoonlijk dicht.|Ce jour est férié ({}), et la salle est alors généralement fermée.|That day is a public holiday ({}), and the venue is usually closed then.
die dag valt buiten het seizoen|ce jour est en dehors de la saison|that day is outside the season
die geboortedatum bestaat niet|cette date de naissance n'existe pas|that date of birth does not exist
die geboortedatum kan niet|cette date de naissance n'est pas possible|that date of birth is not possible
die periode is al voorbij|cette période est déjà passée|that period is already over
die persoon bestaat niet|cette personne n'existe pas|that person does not exist
die ploeg bestaat niet in dit seizoen|cette équipe n'existe pas cette saison|that team does not exist this season
die speelt niet in deze ploeg|cette personne ne joue pas dans cette équipe|that person does not play in this team
die taak bestaat niet|cette tâche n'existe pas|that duty does not exist
die training bestaat niet|cet entraînement n'existe pas|that practice does not exist
die training is al afgelast|cet entraînement est déjà annulé|that practice has already been cancelled
die training is al begonnen of voorbij|cet entraînement a déjà commencé ou est passé|that practice has already started or is over
die training is niet afgelast|cet entraînement n'est pas annulé|that practice has not been cancelled
die wedstrijd bestaat niet|ce match n'existe pas|that game does not exist
die zaal bestaat niet|cette salle n'existe pas|that venue does not exist
dinsdag|mardi|Tuesday
Dit bericht is voor {}.|Ce message est pour {}.|This message is for {}.
Dit doen we niet.|Nous ne le ferons pas.|We will not do this.
Dit duurt langer dan gewoonlijk. Is je verbinding traag, wacht dan nog even.|C'est plus long que d'habitude. Si ta connexion est lente, patiente encore un peu.|This is taking longer than usual. If your connection is slow, wait a little longer.
dit gaat niet door|ceci n'a pas lieu|this has been cancelled
dit is al begonnen|ceci a déjà commencé|this has already started
Dit is dringend|C'est urgent|This is urgent
Dit is een test: een beheerder was aangemeld als jou. Je hoeft niets te doen.|Ceci est un test : un gestionnaire était connecté à ta place. Tu n'as rien à faire.|This is a test: an admin was signed in as you. You do not need to do anything.
Dit is een testmail. Je antwoord wordt niet bewaard.|Ceci est un e-mail de test. Ta réponse n'est pas enregistrée.|This is a test email. Your answer is not saved.
dit is niet jouw taak|ce n'est pas ta tâche|this is not your duty
Dit is op deze installatie nog niet ingesteld.|Ce n'est pas encore configuré sur cette installation.|This is not set up on this installation yet.
dit is op deze installatie nog niet ingesteld|ce n'est pas encore configuré sur cette installation|this is not set up on this installation yet
Dit is opgelost.|C'est résolu.|This is solved.
Dit is ter info.|À titre d'information.|This is for your information.
Dit is wat er {} stond.|Voici ce qu'il y avait {}.|This is what was there {}.
dit kan enkel een ouder van een speler van deze ploeg|seul un parent d'un joueur de cette équipe peut le faire|only a parent of a player in this team can do this
dit moet nog komen|ceci doit encore avoir lieu|this is still to come
dit onderdeel staat uit|cette partie est désactivée|this part is turned off
Dit seizoen afgesloten:|Clôturé cette saison :|Closed this season:
dit seizoen nog niet|pas encore cette saison|not yet this season
Dit staat op de planning.|C'est planifié.|This is planned.
Documenten|Documents|Documents
Documentenbibliotheek|Bibliothèque de documents|Document library
Doe dit op je telefoon.|Fais-le sur ton téléphone.|Do this on your phone.
doen we niet|nous ne le ferons pas|we will not do this
donderdag|jeudi|Thursday
donker|foncé|dark
Donker|Foncé|Dark
Door Basketbal Vlaanderen. Lukt het niet, laat het dan aan de bond weten.|Par Basketbal Vlaanderen. Si ça ne va pas, préviens la fédération.|By Basketbal Vlaanderen. If you can't, let the federation know.
door de bond|par la fédération|by the federation
door de club toegevoegd|ajouté par le club|added by the club
door de club|par le club|by the club
Download het sjabloon voor deze ploeg — de gegevens die de bond al levert staan er vooraf in. Vul de ontbrekende kolommen aan en laad het bestand opnieuw in.|Télécharge le modèle pour cette équipe — les données que la fédération fournit déjà y figurent. Complète les colonnes manquantes et recharge le fichier.|Download the template for this team — the details the federation already supplies are filled in. Complete the missing columns and upload the file again.
Downloaden lukte niet ({}).|Le téléchargement a échoué ({}).|Downloading failed ({}).
dubbel forfait|double forfait|double forfeit
DWF/aantekenaar|Marqueur (DWF)|Scorer (DWF)
E-mailadres wijzigen|Modifier l'adresse e-mail|Change email address
E-mailadres|Adresse e-mail|Email address
Een aanduiding is|Une présence n'est|One entry was
een achternaam is verplicht|un nom est obligatoire|a last name is required
Een andere ouder toevoegen|Ajouter un autre parent|Add another parent
Een bericht sturen|Envoyer un message|Send a message
Eén bericht, om 19 uur op de avond voor de dag waarop het antwoorden sluit.|Un seul message, à 19 h la veille du jour où les réponses se ferment.|One message, at 7 pm on the evening before the day answering closes.
Een deel van deze bedrijven is Amerikaans. Gaan er gegevens buiten de Europese Unie, dan enkel met de waarborgen die de wet vraagt.|Une partie de ces entreprises est américaine. Si des données quittent l'Union européenne, c'est uniquement avec les garanties exigées par la loi.|Some of these companies are American. If data leaves the European Union, then only with the safeguards the law requires.
Een eerder antwoord telt niet meer. Zeg in de app opnieuw of je komt.|Une réponse précédente ne compte plus. Dis à nouveau dans l'app si tu viens.|An earlier answer no longer counts. Say again in the app whether you are coming.
Een eerder antwoord telt niet meer. Zeg opnieuw of je komt: {}|Une réponse précédente ne compte plus. Dis à nouveau si tu viens : {}|An earlier answer no longer counts. Say again whether you are coming: {}
Een fout, of iets wat je niet vindt.|Une erreur, ou quelque chose que tu ne trouves pas.|An error, or something you cannot find.
Een herinnering aan:|Un rappel à :|A reminder to:
Een jaar. Wat nog opvolging vraagt, tot het afgehandeld is.|Un an. Ce qui demande encore un suivi, jusqu'à ce que ce soit réglé.|One year. Anything that still needs follow-up, until it is dealt with.
Een link waarmee Google Agenda, Apple Kalender of Outlook alles uit Mijn agenda toont: van jezelf, je kinderen en de ploegen die je begeleidt. Je agenda-app ververst zo'n abonnement pas na enkele uren, nooit meteen. Een afgelasting lees je dus eerst in je berichten.|Un lien avec lequel Google Agenda, Calendrier Apple ou Outlook affiche tout Mon agenda : de toi, de tes enfants et des équipes que tu encadres. Ton app d'agenda n'actualise un tel abonnement qu'après quelques heures, jamais tout de suite. Une annulation, tu la lis donc d'abord dans tes messages.|A link that lets Google Calendar, Apple Calendar or Outlook show everything in My calendar: yours, your children's and that of the teams you coach. Your calendar app only refreshes such a subscription after a few hours, never right away. So you will read about a cancellation in your messages first.
een meerderjarige beslist dit zelf|une personne majeure décide elle-même|an adult decides this for themselves
Een nieuwe link maken? De oude stopt dan te werken, ook in je agenda-app.|Créer un nouveau lien ? L'ancien cesse alors de fonctionner, aussi dans ton app d'agenda.|Create a new link? The old one then stops working, also in your calendar app.
een nog onbekende zaal|une salle encore inconnue|a venue not known yet
Een nummer is 0, 00 of 1 tot 99. Laat leeg wie er geen heeft.|Un numéro est 0, 00 ou 1 à 99. Laisse vide pour ceux qui n'en ont pas.|A number is 0, 00 or 1 to 99. Leave empty for those who have none.
Een nummer staat er enkel bij wie dat zelf koos.|Un numéro n'apparaît que pour ceux qui l'ont choisi.|A number is only shown for those who chose to share it.
Eén of meer ploegen|Une ou plusieurs équipes|One or more teams
een ouder zet dit niet uit; het kind vraagt het, en elke ouder beantwoordt de vraag|un parent ne désactive pas ceci ; l'enfant le demande, et chaque parent répond à la demande|a parent does not turn this off; the child asks, and every parent answers the request
een reden is verplicht bij uitsluiten|une raison est obligatoire pour exclure|a reason is required to exclude someone
Een vast bedrag: {} Wat uitbetaald werd, blijft met je naam bewaard, voor de boekhouding van de club.|Un montant fixe : {} Ce qui a été payé reste conservé avec ton nom, pour la comptabilité du club.|A fixed amount: {} What was paid out is kept with your name, for the club's accounts.
een voornaam is verplicht|un prénom est obligatoire|a first name is required
Einde|Fin|End
Elke nacht maakt de app een versleutelde reservekopie, bij Cloudflare. Enkel de club kan ze openen. Na dertig dagen wordt ze gewist.|Chaque nuit, l'app fait une copie de sauvegarde chiffrée, chez Cloudflare. Seul le club peut l'ouvrir. Elle est effacée après trente jours.|Every night the app makes an encrypted backup, at Cloudflare. Only the club can open it. It is erased after thirty days.
Elke ouder gaf toestemming. Berichten van de club gaan voortaan enkel nog naar {}.|Chaque parent a donné son accord. Les messages du club ne vont désormais plus qu'à {}.|Every parent agreed. From now on messages from the club only go to {}.
en {}|et {}|and {}
en met {}|jusqu'au {} inclus|through {}
en selectie|et sélection|and selection
en verwittigen|et avertir|and notify
En voor een wedstrijd?|Et pour un match ?|And for a game?
Enkel als je dit aanzet, zien de spelers, ouders en begeleiding van je ploeg (of die van je kind) je nummer. Handig om samen te rijden. De begeleiding zag het al.|Ce n'est que si tu actives ceci que les joueurs, parents et staff de ton équipe (ou de celle de ton enfant) voient ton numéro. Pratique pour le covoiturage. Le staff le voyait déjà.|Only if you turn this on will the players, parents and staff of your team (or your child's) see your number. Handy for sharing rides. The staff could already see it.
Enkel de begeleiding|Seulement le staff|Staff only
enkel de initialen|seulement les initiales|only the initials
Enkel de spelers|Seulement les joueurs|Players only
enkel of je de rondleiding al zag|seulement si tu as déjà vu la visite guidée|only whether you have seen the tour
enkel voor beheerders|seulement pour les gestionnaires|for admins only
Enkel voor je kind zelf: er is afgesproken dat je zijn berichten niet meeleest.|Seulement pour ton enfant : il est convenu que tu ne lis pas ses messages.|Only for your child: it was agreed that you do not read their messages.
er ging iets mis|quelque chose s'est mal passé|something went wrong
er is al een afwezigheid opgegeven van {} tot {}. Wijzig of schrap die eerst|une absence est déjà indiquée du {} au {}. Modifie-la ou supprime-la d'abord|there is already an absence from {} to {}. Change or delete that one first
Er is een mail met een code onderweg naar {}. Typ de code hierboven; de link in die mail gebruik je nu niet.|Un e-mail avec un code est en route vers {}. Tape le code ci-dessus ; n'utilise pas le lien de cet e-mail maintenant.|An email with a code is on its way to {}. Type the code above; do not use the link in that email now.
Er is een probleem gemeld bij {} voor de wedstrijd van {} om {}: {}|Un problème est signalé pour {} au match de {} à {} : {}|A problem was reported with {} for the game on {} at {}: {}
er is geen account bewaard|aucun compte n'est enregistré|no account is stored
er is geen actief seizoen ingesteld|aucune saison active n'est définie|no active season is set
Er is geen lidkaart: dit seizoen speel je bij geen ploeg.|Pas de carte de membre : tu ne joues dans aucune équipe cette saison.|There is no membership card: you do not play for a team this season.
er is geen ouder gekoppeld|aucun parent n'est lié|no parent is linked
Er is nog geen bedrag ingesteld.|Aucun montant n'est encore fixé.|No amount has been set yet.
Er is nog niets gekozen.|Rien n'est encore choisi.|Nothing has been chosen yet.
Er kan maar een aantal mails per dag weg. Een dringend bericht gaat voor. Gaat een training niet door, gebruik dan|Un nombre limité d'e-mails peut partir par jour. Un message urgent passe en priorité. Si un entraînement n'a pas lieu, utilise plutôt|Only a limited number of emails can go out per day. An urgent message goes first. If a practice is cancelled, use
Er komt een training bij voor {}: {}.{}|Un entraînement s'ajoute pour {} : {}.{}|A practice has been added for {}: {}.{}
Er kunnen vandaag niet genoeg mails meer weg: een deel vertrekt later. In de app staat het bericht meteen.{}|Il n'est plus possible d'envoyer assez d'e-mails aujourd'hui : une partie part plus tard. Dans l'app, le message est là tout de suite.{}|Not enough emails can go out today: some are sent later. In the app the message is there right away.{}
Er kunnen vandaag niet genoeg mails meer weg: een deel vertrekt later. In de app staat het bericht meteen.|Il n'est plus possible d'envoyer assez d'e-mails aujourd'hui : une partie part plus tard. Dans l'app, le message est là tout de suite.|Not enough emails can go out today: some are sent later. In the app the message is there right away.
Er rijdt nog niemand.|Personne ne conduit encore.|Nobody is driving yet.
Er staan momenteel geen wedstrijden klaar. Zodra er iets is, verschijnt het hier.|Il n'y a pas de matchs pour le moment. Dès qu'il y a quelque chose, cela apparaît ici.|There are no games right now. As soon as there is something, it will appear here.
Er staan telefoonnummers op: laat de lijst niet rondslingeren.|Elle contient des numéros de téléphone : ne la laisse pas traîner.|It contains phone numbers: do not leave the list lying around.
Er staat deze maand niets gepland.|Rien n'est prévu ce mois-ci.|Nothing is planned this month.
er staat geen vraag voor je open|aucune demande ne t'attend|there is no request waiting for you
Er staat in die periode nog niets te antwoorden. Wat er later bijkomt, komt vanzelf op afwezig.|Il n'y a encore rien à répondre dans cette période. Ce qui s'ajoute plus tard passe automatiquement à absent.|There is nothing to answer in that period yet. What is added later is set to absent automatically.
Er staat niets gepland.|Rien n'est prévu.|Nothing is planned.
Er staat voorlopig niets gepland.|Rien n'est prévu pour l'instant.|Nothing is planned for now.
Er stond nog niets om af te zeggen.|Il n'y avait encore rien à annuler.|There was nothing to cancel yet.
er valt niets te kiezen|il n'y a rien à choisir|there is nothing to choose
er valt niets te wijzigen|il n'y a rien à modifier|there is nothing to change
er verandert niets aan die training|rien ne change à cet entraînement|nothing changes about that practice
Er vertrekt geen bericht. De activiteit staat wel in ieders agenda.|Aucun message ne part. L'activité figure bien dans l'agenda de chacun.|No message is sent. The event does appear in everyone's calendar.
er vertrok net al een mail; wacht een minuut|un e-mail vient de partir ; attends une minute|an email just went out; wait a minute
Er vertrok niets: de club heeft berichten nog uitgezet.|Rien n'est parti : le club n'a pas encore activé les messages.|Nothing was sent: the club still has messages turned off.
er vertrok vandaag al een herinnering. Probeer het morgen opnieuw|un rappel est déjà parti aujourd'hui. Réessaie demain|a reminder already went out today. Try again tomorrow
Er was niets gewijzigd.|Rien n'a été modifié.|Nothing was changed.
Er werkt iets niet|Quelque chose ne marche pas|Something is not working
Er zijn nog geen berichten. Wat de app je stuurt, komt hier.|Il n'y a pas encore de messages. Ce que l'app t'envoie arrive ici.|There are no messages yet. What the app sends you appears here.
Er zijn nog geen vaste trainingsuren.|Il n'y a pas encore d'heures d'entraînement fixes.|There are no regular practice times yet.
er zijn vandaag al te veel vragen; spreek de club rechtstreeks aan|il y a déjà trop de demandes aujourd'hui ; adresse-toi directement au club|there are already too many requests today; contact the club directly
er zitten al {} mensen in je auto|il y a déjà {} personnes dans ta voiture|there are already {} people in your car
Erg: ik kan niet verder|Grave : je suis bloqué|Serious: I am stuck
Extra training op {}|Entraînement supplémentaire le {}|Extra practice on {}
Extra training: {}, {}|Entraînement supplémentaire : {}, {}|Extra practice: {}, {}
Familie|Famille|Family
Financieel Admin|Admin finances|Finance Admin
Fluit ook wedstrijden vanaf U14.|Siffle aussi les matchs à partir des U14.|Also officiates games from U14.
Fluit wedstrijden van de club tot en met U12.|Siffle les matchs du club jusqu'aux U12 compris.|Officiates the club's games up to and including U12.
Fluiten en de tafel|Arbitrage et table|Officiating and the table
Fluiten en taken|Arbitrage et tâches|Officiating and duties
Fluiten voor de bond|Arbitrage pour la fédération|Officiating for the federation
Fluiten: {}|Arbitrage : {}|Officiating: {}
Fluiten: aangeduid|Arbitrage : désigné|Officiating: assigned
Fluiten: beschikbaar|Arbitrage : disponible|Officiating: available
Fluiten|Arbitrage|Officiating
forfait bezoekers|forfait visiteurs|forfeit visitors
forfait thuisploeg|forfait équipe locale|forfeit home team
FORFAIT: {}|FORFAIT : {}|FORFEIT: {}
Foto's mogen.|Les photos sont permises.|Photos are fine.
Foto's op de site, op sociale media en in het clubblad|Photos sur le site, les réseaux sociaux et dans le journal du club|Photos on the website, on social media and in the club magazine
Foto's|Photos|Photos
fout {}|erreur {}|error {}
Fout {}|Erreur {}|Error {}
Fouten en misbruik kunnen nagaan.|Pouvoir rechercher les erreurs et les abus.|Being able to trace errors and abuse.
functie bij {}|fonction chez {}|position at {}
Ga naar {} en vul dit e-mailadres in: {}|Va sur {} et indique cette adresse e-mail : {}|Go to {} and enter this email address: {}
Gaat niet door — {}|N'a pas lieu — {}|Cancelled — {}
Gaat niet door (forfait): {}|N'a pas lieu (forfait) : {}|Cancelled (forfeit): {}
Gaat niet door: {}.|N'a pas lieu : {}.|Cancelled: {}.
Gaat niet door: {}|N'a pas lieu : {}|Cancelled: {}
gaat niet door|n'a pas lieu|cancelled
Gaat toch door:|A lieu quand même :|Going ahead after all:
gaat toch door|a quand même lieu|going ahead after all
Geboortedatum (via je ouder of de club)|Date de naissance (via ton parent ou le club)|Date of birth (through your parent or the club)
geboortedatum komt van|date de naissance fournie par|date of birth comes from
geboortedatum moet jjjj-mm-dd zijn|la date de naissance doit être au format aaaa-mm-jj|the date of birth must be yyyy-mm-dd
geboortedatum|date de naissance|date of birth
Geboortedatum|Date de naissance|Date of birth
Gebruikersnaam bij Basketbal Vlaanderen|Nom d'utilisateur chez Basketbal Vlaanderen|Username at Basketbal Vlaanderen
geef de activiteit een naam|donne un nom à l'activité|give the event a name
geef een aantal plaatsen van 1 tot {}|indique un nombre de places de 1 à {}|enter a number of seats from 1 to {}
geef een begin en een einde op|indique un début et une fin|enter a start and an end
geef een begin op, zoals 19:30|indique un début, comme 19:30|enter a start, such as 19:30
Geef je ze wel, dan zien enkel de begeleiding van je ploeg en de beheerders ze. We wissen ze op {} na het seizoen. Wil je ze vroeger weg, vraag het ons.|Si tu les donnes, seuls le staff de ton équipe et les gestionnaires les voient. Nous les effaçons le {} après la saison. Si tu veux les supprimer plus tôt, demande-le-nous.|If you do, only your team's staff and the admins see it. We erase it on {} after the season. If you want it gone earlier, ask us.
geen adres|pas d'adresse|no address
Geen antwoord ({})|Pas de réponse ({})|No answer ({})
Geen antwoord gekregen. Kijk je verbinding na en probeer het nog eens.|Pas de réponse reçue. Vérifie ta connexion et réessaie.|No answer received. Check your connection and try again.
geen antwoord. Kijk je verbinding na|pas de réponse. Vérifie ta connexion|no answer. Check your connection
geen antwoord|pas de réponse|no answer
Geen antwoord|Pas de réponse|No answer
Geen diploma|Pas de diplôme|No diploma
geen e-mailadres|pas d'adresse e-mail|no email address
Geen foto's van:|Pas de photos de :|No photos of:
Geen foto's.|Pas de photos.|No photos.
geen gsm-nummer|pas de numéro de GSM|no mobile number
Geen internet.{}|Pas d'internet.{}|No internet.{}
geen internet|pas d'internet|no internet
Geen mail gekregen, of raak je niet binnen?|Pas reçu d'e-mail, ou tu n'arrives pas à te connecter ?|No email, or can't get in?
geen recht om iemand uit te sluiten op deze ploeg|pas le droit d'exclure quelqu'un de cette équipe|no permission to exclude someone in this team
geen recht op deze actie|pas le droit de faire cette action|no permission for this action
geen recht op deze activiteit|pas de droit sur cette activité|no permission for this event
geen recht op deze ploeg|pas de droit sur cette équipe|no permission for this team
geen rol|aucun rôle|no role
geen scheidsrechter aangeduid|aucun arbitre désigné|no referee assigned
Geen trainingen in de laatste {} weken.|Pas d'entraînements ces {} dernières semaines.|No practices in the last {} weeks.
geen uitleg|aucune explication|no explanation
geen uur tonen|ne pas afficher d'heure|do not show a time
geen verbinding|pas de connexion|no connection
Geen vervoer meer: {}|Plus de transport : {}|No ride any more: {}
Geen wedstrijden van je ploegen in deze periode.|Pas de matchs de tes équipes dans cette période.|No games of your teams in this period.
geen Youth Official|pas un Youth Official|not a Youth Official
GEEN ZAAL: {}|PAS DE SALLE : {}|NO VENUE: {}
GEEN ZAAL:|PAS DE SALLE :|NO VENUE:
Gegevens van|Données de|Details of
geheim: wie de sleutel heeft, leest de agenda|secret : qui a la clé lit l'agenda|secret: whoever has the key can read the calendar
Gekozen op {}. Je kan dit altijd wijzigen.|Choisi le {}. Tu peux toujours changer.|Chosen on {}. You can always change this.
gekwetst|blessé|injured
Gekwetst|Blessé|Injured
Geldt sinds {}.|En vigueur depuis le {}.|In force since {}.
gelijk|égalité|tie
Gelukt: de meldingen staan aan op dit toestel. Stuur een testbericht om het na te gaan.|C'est fait : les notifications sont activées sur cet appareil. Envoie un message de test pour vérifier.|Done: notifications are on for this device. Send a test message to check.
Gelukt: de meldingen staan uit op dit toestel.|C'est fait : les notifications sont désactivées sur cet appareil.|Done: notifications are off for this device.
Gemeente|Commune|City
gemeente|commune|town
Gemeld bij de beheerders.|Signalé aux gestionnaires.|Reported to the admins.
gemeld probleem|problème signalé|reported problem
Gemeld.|Signalé.|Reported.
gepland|planifié|planned
Gepubliceerd: elke speler kreeg bericht en ziet het in Mijn agenda. Wijzig je nog iets, publiceer dan opnieuw.|Publié : chaque joueur a reçu un message et le voit dans Mon agenda. Si tu modifies encore quelque chose, publie à nouveau.|Published: every player got a message and sees it in My calendar. If you change anything, publish again.
Gepubliceerd. Elke speler krijgt bericht.|Publié. Chaque joueur reçoit un message.|Published. Every player gets a message.
Geschrapt. {}|Supprimé. {}|Deleted. {}
Geselecteerd|Sélectionné|Selected
gespeeld|joués|played
gevraagd als ouder|demandé en tant que parent|requested as parent
gevraagd, de club bekijkt het|demandé, le club examine|requested, the club is looking into it
Gewijzigd: {}|Modifié : {}|Changed: {}
gewijzigd|modifié|changed
Gewist.|Effacé.|Deleted.
gewonnen|gagnés|won
Gsm (niet verplicht)|GSM (facultatif)|Mobile (optional)
gsm|gsm|mobile
Gsm|GSM|Mobile
Hallo {},|Bonjour {},|Hello {},
Hallo,|Bonjour,|Hello,
Handleiding|Mode d'emploi|User guide
Heel nuttig|Très utile|Very useful
Heren senioren|Messieurs seniors|Men's seniors
Herinner wie nog niet antwoordde|Rappeler à ceux qui n'ont pas encore répondu|Remind those who have not answered yet
Herinnering de avond voor ik fluit|Rappel la veille au soir quand je siffle|Reminder the evening before I officiate
Herinnering de ochtend zelf|Rappel le matin même|Reminder on the morning itself
Herinnering: {} wedstrijden|Rappel : {} matchs|Reminder: {} games
Herinnering: {}|Rappel : {}|Reminder: {}
Het aanmelden bij Basketbal Vlaanderen is gelukt, en je account is versleuteld bewaard in TeamAssist. Je kan het altijd wissen: open Mijn gegevens onder je naam.|La connexion à Basketbal Vlaanderen a réussi et ton compte est conservé chiffré dans TeamAssist. Tu peux toujours l'effacer : ouvre Mes données sous ton nom.|Signing in to Basketbal Vlaanderen worked, and your account is stored encrypted in TeamAssist. You can always delete it: open My details under your name.
Het aanmelden bij Basketbal Vlaanderen is gelukt. Je account is versleuteld bewaard, en je krijgt hiervan ook een bericht.{}|La connexion à Basketbal Vlaanderen a réussi. Ton compte est conservé chiffré, et tu en reçois aussi un message.{}|Signing in to Basketbal Vlaanderen worked. Your account is stored encrypted, and you also get a message about this.{}
het aanmelden bij Basketbal Vlaanderen werkt nu niet zoals verwacht. De beheerder kan het zien in het logboek|la connexion à Basketbal Vlaanderen ne fonctionne pas comme prévu pour l'instant. Le gestionnaire peut le voir dans le journal|signing in to Basketbal Vlaanderen is not working as expected right now. The admin can see it in the log
Het aanmeldsysteem is even niet bereikbaar. Je blijft aangemeld; probeer het straks opnieuw.|Le système de connexion est momentanément inaccessible. Tu restes connecté ; réessaie plus tard.|The sign-in system is temporarily unavailable. You stay signed in; try again later.
het aanmeldsysteem is even niet bereikbaar|le système de connexion est momentanément inaccessible|the sign-in system is temporarily unavailable
het aanmeldsysteem is niet ingesteld|le système de connexion n'est pas configuré|the sign-in system is not set up
Het aanmeldsysteem is nog niet ingesteld op deze installatie.|Le système de connexion n'est pas encore configuré sur cette installation.|The sign-in system is not set up on this installation yet.
Het account werkt nog.|Le compte fonctionne encore.|The account still works.
Het antwoorden voor een wedstrijd staat nu op 2 dagen ervoor, zodat je op tijd weet wie kan. Pas het aan als je dat anders wil, en bewaar.|Les réponses pour un match se ferment maintenant 2 jours avant, pour que tu saches à temps qui peut venir. Adapte si tu préfères autrement, et enregistre.|Answering for a game now closes 2 days before, so you know in time who can come. Change it if you prefer otherwise, and save.
Het bericht ging naar het testadres, niet naar de mensen zelf.|Le message est allé à l'adresse de test, pas aux personnes elles-mêmes.|The message went to the test address, not to the people themselves.
het bewaarde account is niet meer te lezen. Vul het opnieuw in|le compte enregistré n'est plus lisible. Remplis-le à nouveau|the stored account can no longer be read. Enter it again
het bewaren|l'enregistrement|saving
het einde ligt voor het begin|la fin est avant le début|the end is before the start
het einde moet na het begin liggen|la fin doit être après le début|the end must be after the start
het inschrijven bij Apple of Google|l'inscription chez Apple ou Google|registering with Apple or Google
Het is ons nog niet gelukt om genoeg scheidsrechters te vinden voor {}:|Nous n'avons pas encore réussi à trouver assez d'arbitres pour {} :|We have not managed to find enough referees yet for {}:
het klaarzetten van de app|la préparation de l'app|preparing the app
het nummer van een minderjarige komt niet op de contactlijst|le numéro d'un mineur ne figure pas sur la liste de contacts|a minor's number is not put on the contact list
Het soort toestel en het adres waar meldingen heen gaan.|Le type d'appareil et l'adresse où vont les notifications.|The type of device and the address notifications go to.
Het testbericht lukte niet.|Le message de test a échoué.|The test message failed.
het toestel houdt de inschrijving vast|l'appareil garde l'inscription|the device is holding on to the registration
het vertrekuur klopt niet|l'heure de départ n'est pas correcte|the departure time is not valid
Hier staan geen telefoonnummers.|Il n'y a pas de numéros de téléphone ici.|There are no phone numbers here.
Hier vind je de trainingen, wedstrijden en berichten{}. We tonen je kort waar alles staat.|Ici tu trouves les entraînements, matchs et messages{}. Nous te montrons brièvement où tout se trouve.|Here you find the practices, games and messages{}. We briefly show you where everything is.
Hoe doe je het nu?|Comment fais-tu maintenant ?|How do you do it now?
Hoe erg is het?|Est-ce grave ?|How serious is it?
Hoe je aanmeldt, en wat je in de app doet.|Comment te connecter, et ce que tu fais dans l'app.|How to sign in, and what you do in the app.
Hoe je de app en je berichten wil.|Comment tu veux l'app et tes messages.|How you want the app and your messages.
Hoe je verwittigd wil worden|Comment tu veux être averti|How you want to be notified
Hoe nuttig zou het zijn?|À quel point serait-ce utile ?|How useful would it be?
Hoe vaak iemand dit seizoen al kwam. Wat de begeleiding aantikte, telt; staat er niets, dan het antwoord van de speler of ouder.|Combien de fois quelqu'un est déjà venu cette saison. Ce que le staff a coché compte ; sinon, la réponse du joueur ou du parent.|How often someone has come this season. What the staff ticked counts; if there is nothing, the answer from the player or parent.
Hoelang vooraf is de ploeg ter plaatse?|Combien de temps à l'avance l'équipe est-elle sur place ?|How long beforehand is the team there?
Hoelang: {}|Combien de temps : {}|How long: {}
Hoeveel op de honderd trainingen iemand kwam. Hoe voller de kleur, hoe vaker. Een punt: niets ingevuld.|Sur cent entraînements, combien quelqu'un est venu. Plus la couleur est forte, plus il est venu. Un point : rien rempli.|How many practices out of a hundred someone came to. The stronger the colour, the more often. A dot: nothing filled in.
Hoofdcoach {} ({}): {}|Coach principal {} ({}) : {}|Head coach {} ({}): {}
Hoofdcoach|Coach principal|Head coach
Hoofdmenu|Menu principal|Main menu
hoogstens {} in één keer|au maximum {} à la fois|at most {} at a time
hoogstens {} tekens per veld|au maximum {} caractères par champ|at most {} characters per field
hoogstens {} tekens|au maximum {} caractères|at most {} characters
hoogstens 100 tekens per veld|au maximum 100 caractères par champ|at most 100 characters per field
hoogstens 1000 tekens|au maximum 1000 caractères|at most 1000 characters
hoogstens 1500 tekens|1500 caractères au maximum|at most 1500 characters
hou het bij duizend tekens|limite-toi à mille caractères|keep it under a thousand characters
houd de reden korter dan {} tekens|la raison doit faire moins de {} caractères|keep the reason shorter than {} characters
houd de uitleg korter dan {} tekens|l'explication doit faire moins de {} caractères|keep the details shorter than {} characters
houd het bericht korter dan {} tekens|le message doit faire moins de {} caractères|keep the message shorter than {} characters
houd het onderwerp korter dan {} tekens|l'objet doit faire moins de {} caractères|keep the subject shorter than {} characters
Hulp vragen|Demander de l'aide|Ask for help
Iedereen aanwezig|Tout le monde présent|Everyone present
iedereen antwoordde al|tout le monde a déjà répondu|everyone has already answered
Iedereen die komt, heeft vervoer.|Tous ceux qui viennent ont un transport.|Everyone who is coming has a ride.
Iedereen was al aangetikt.|Tout le monde était déjà coché.|Everyone was already ticked.
Iedereen zegt ja.|Tout le monde dit oui.|Everyone says yes.
Iedereen|Tout le monde|Everyone
iemand anders was net voor|quelqu'un d'autre t'a devancé|someone else got there first
iemand anders|quelqu'un d'autre|someone else
Iemand kan niet verder in de app:|Quelqu'un est bloqué dans l'app :|Someone is stuck in the app:
Iets laten verbeteren of wissen|Faire corriger ou effacer quelque chose|Have something corrected or erased
Iets wat beter of anders kan.|Quelque chose qui peut être mieux ou différent.|Something that could be better or different.
Ik heb een idee|J'ai une idée|I have an idea
Ik heb een vraag|J'ai une question|I have a question
Ik kan rijden|Je peux conduire|I can drive
Ik rijd niet mee|Je ne pars pas avec cette voiture|I'm not riding along
Ik rijd niet meer|Je ne conduis plus|I'm no longer driving
in {}|à {}|in {}
In de app zie je bij „Mijn gegevens” alles wat we over je bewaren, en kan je het downloaden.|Dans l'app, « Mes données » montre tout ce que nous conservons sur toi, et tu peux le télécharger.|In the app, under 'My details', you see everything we keep about you, and you can download it.
In de app, onder je naam bij „Mijn gegevens”: aanpassen, alles zien, downloaden, of vragen om iets te verbeteren of te wissen.|Dans l'app, sous ton nom, dans « Mes données » : modifier, tout voir, télécharger, ou demander de corriger ou d'effacer quelque chose.|In the app, under your name at 'My details': change, view everything, download, or ask to correct or erase something.
In een herinnering per mail staan knoppen om te antwoorden zonder aan te melden. Wie die mail heeft, kan ze gebruiken tot de antwoordtermijn voorbij is.|Un rappel par e-mail contient des boutons pour répondre sans se connecter. Qui a cet e-mail peut les utiliser jusqu'à la fin du délai de réponse.|A reminder by email has buttons to answer without signing in. Whoever has that email can use them until the answering deadline has passed.
In hetzelfde menu staat ook de|Le même menu contient aussi le|The same menu also has the
In jouw naam opvragen wat de bond aan jou toont.|Demander en ton nom ce que la fédération te montre.|Requesting on your behalf what the federation shows you.
In welke ploeg je speelt, per seizoen.|Dans quelle équipe tu joues, par saison.|Which team you play for, per season.
Ingevuld. Tik nu enkel aan wie er niet is of te laat komt.|Rempli. Coche maintenant seulement ceux qui ne sont pas là ou sont en retard.|Filled in. Now only tap those who are not there or are late.
inhoud|contenu|content
Inlezen|Importer|Import
inschrijven bij Apple of Google|inscrire chez Apple ou Google|registering with Apple or Google
Instellingen|Réglages|Settings
intern nummer|numéro interne|internal number
interne sleutel van de bond|clé interne de la fédération|internal key from the federation
intussen al beantwoord|déjà répondu entre-temps|already answered in the meantime
Invullen voor|Remplir pour|Fill in for
iPhone of iPad: open {} in Safari, tik op het deelicoon (het vierkantje met de pijl omhoog) en kies "Zet op beginscherm".|iPhone ou iPad : ouvre {} dans Safari, touche l'icône de partage (le carré avec la flèche vers le haut) et choisis « Sur l'écran d'accueil ».|iPhone or iPad: open {} in Safari, tap the share icon (the square with the arrow pointing up) and choose "Add to Home Screen".
Is dat adres bij ons bekend, dan is er een link onderweg. Ze blijft een uur geldig.|Si nous connaissons cette adresse, un lien est en route. Il reste valable une heure.|If we know that address, a link is on its way. It stays valid for an hour.
Is er iets veranderd?|Quelque chose a changé ?|Has something changed?
IT Admin|Admin IT|IT Admin
Ja, foto's mogen|Oui, les photos sont permises|Yes, photos are fine
ja|oui|yes
Ja|Oui|Yes
Je aanduiding is daarom vervallen. Je hoeft niets te doen.|Ta désignation est donc annulée. Tu n'as rien à faire.|Your assignment has therefore lapsed. You do not need to do anything.
Je aanduiding voor {} is ingetrokken.|Ta désignation pour {} a été retirée.|Your assignment to {} has been withdrawn.
Je aanmelding is verlopen. Meld je opnieuw aan.|Ta connexion a expiré. Connecte-toi à nouveau.|Your sign-in has expired. Sign in again.
Je account daar wissen we apart, met de hand.|Nous y effaçons ton compte séparément, à la main.|We erase your account there separately, by hand.
Je account van Basketbal Vlaanderen is getest en bewaard.|Ton compte Basketbal Vlaanderen est testé et enregistré.|Your Basketbal Vlaanderen account has been tested and saved.
Je account van Basketbal Vlaanderen is ingesteld|Ton compte Basketbal Vlaanderen est configuré|Your Basketbal Vlaanderen account is set up
Je account van Basketbal Vlaanderen uit TeamAssist wissen?|Effacer ton compte Basketbal Vlaanderen de TeamAssist ?|Delete your Basketbal Vlaanderen account from TeamAssist?
Je antwoord blijft staan. Kan je niet meer, pas het dan aan in de app.|Ta réponse reste valable. Si tu ne peux plus, modifie-la dans l'app.|Your answer stands. If you can no longer come, change it in the app.
Je antwoord|Ta réponse|Your answer
Je begeleidt dit seizoen geen enkele ploeg.|Tu n'encadres aucune équipe cette saison.|You are not on the staff of any team this season.
Je bent aangeduid als official. Lukt dat niet meer, meld het in de app.|Tu es désigné comme officiel. Si ça ne va plus, signale-le dans l'app.|You are assigned as an official. If you can no longer do it, report it in the app.
Je bent aangeduid voor {} bij {}.|Tu es désigné pour {} à {}.|You are assigned as {} at {}.
Je bent aangeduid voor {} bij de wedstrijd van {} om {} tegen {}.|Tu es désigné(e) comme {} pour le match du {} à {} contre {}.|You are assigned as {} for the game on {} at {} v {}.
je bent aangeduid voor deze wedstrijd; meld een probleem als het niet lukt|tu es désigné pour ce match ; signale un problème si ça ne va pas|you are assigned to this game; report a problem if you can't
Je bent aangeduid voor:|Tu es désigné pour :|You are assigned to:
Je bent aangeduid|Tu es désigné|You are assigned
Je bent aangemeld, maar de app antwoordde met {}: {}.|Tu es connecté, mais l'app a répondu {} : {}.|You are signed in, but the app answered {}: {}.
Je bent aangemeld, maar dit adres is nog niet gekoppeld aan iemand in TeamAssist. Vraag hieronder hulp aan de club.|Tu es connecté, mais cette adresse n'est encore liée à personne dans TeamAssist. Demande de l'aide au club ci-dessous.|You are signed in, but this address is not linked to anyone in TeamAssist yet. Ask the club for help below.
Je bent aangemeld, maar er is nog geen actief seizoen ingesteld. Zolang dat ontbreekt, kan de app niets tonen.|Tu es connecté, mais aucune saison active n'est encore définie. Sans cela, l'app ne peut rien afficher.|You are signed in, but no active season is set yet. Without it the app cannot show anything.
Je bent aangemeld, maar je hangt nog aan geen ploeg, kind of rol. Vraag de club om je te koppelen; tot dan zie je enkel Mijn club.|Tu es connecté, mais tu n'es encore lié à aucune équipe, aucun enfant ni aucun rôle. Demande au club de te lier ; en attendant, tu ne vois que Mon club.|You are signed in, but you are not linked to a team, child or role yet. Ask the club to link you; until then you only see My club.
je bent door de coach uitgesloten: {}|le coach t'a exclu : {}|the coach excluded you: {}
je bent door de coach uitgesloten|le coach t'a exclu|the coach excluded you
Je bent erbij.|Tu en fais partie.|You are in.
je bent geen ouder van deze persoon|tu n'es pas un parent de cette personne|you are not a parent of this person
je bent niet aangeduid voor deze wedstrijd|tu n'es pas désigné pour ce match|you are not assigned to this game
je bent niet meer aangemeld|tu n'es plus connecté|you are no longer signed in
Je bent toegevoegd als ouder van {}|Tu as été ajouté comme parent de {}|You have been added as a parent of {}
Je berichten gaan nog altijd ook naar je ouders|Tes messages vont toujours aussi à tes parents|Your messages still also go to your parents
Je berichten gaan nu enkel nog naar jou|Tes messages ne vont plus qu'à toi|Your messages now only go to you
Je doet {} niet meer bij {}. {}|Tu ne fais plus {} à {}. {}|You are no longer doing {} at {}. {}
Je e-mailadres is gewijzigd|Ton adresse e-mail a été modifiée|Your email address has been changed
Je eigen keuze.|Ton propre choix.|Your own choice.
Je eigen kind telt mee in de plaatsen.|Ton propre enfant compte dans les places.|Your own child counts towards the seats.
Je fluit {} om {} {}|Tu arbitres {} à {} {}|You are refereeing {} at {} {}
Je gaf door: {}|Tu as signalé : {}|You reported: {}
je gaf vandaag al tien dingen door; morgen kan het weer|tu as déjà signalé dix choses aujourd'hui ; réessaie demain|you already reported ten things today; try again tomorrow
je geboortedatum laat je door je ouder of de club aanpassen|demande à ton parent ou au club de modifier ta date de naissance|ask your parent or the club to change your date of birth
Je gebruikersnaam en wachtwoord bij de bond, versleuteld. Enkel als je ze zelf invult.|Ton nom d'utilisateur et ton mot de passe à la fédération, chiffrés. Seulement si tu les remplis toi-même.|Your username and password at the federation, encrypted. Only if you enter them yourself.
je hebt al een taak bij deze wedstrijd|tu as déjà une tâche à ce match|you already have a duty at this game
Je hebt een taak bij deze wedstrijd. Lukt dat niet meer, meld het in de app.|Tu as une tâche à ce match. Si ça ne va plus, signale-le dans l'app.|You have a duty at this game. If you can no longer do it, report it in the app.
Je hebt geantwoord|Tu as répondu|You answered
Je hebt geen rol in de club. Een speler of ouder heeft die ook niet nodig.|Tu n'as pas de rôle dans le club. Un joueur ou un parent n'en a pas besoin.|You have no role in the club. A player or parent does not need one.
Je hebt meldingen voor deze site geblokkeerd. Zet ze terug aan in de instellingen van je browser, en kom dan hier terug.|Tu as bloqué les notifications de ce site. Réactive-les dans les réglages de ton navigateur, puis reviens ici.|You blocked notifications for this site. Turn them back on in your browser settings and then come back here.
Je hebt zelf geen trainingen, wedstrijden of taken. Wat je beheert, vind je in de andere tabbladen.|Tu n'as toi-même ni entraînements, ni matchs, ni tâches. Ce que tu gères se trouve dans les autres onglets.|You have no practices, games or duties yourself. What you manage is in the other tabs.
Je hoeft dit niet in te vullen.|Tu n'es pas obligé de remplir ceci.|You do not have to fill this in.
Je hun kalender tonen.|Te montrer leur calendrier.|Showing you their schedule.
Je idee, in één zin|Ton idée, en une phrase|Your idea, in one sentence
Je kan dit nog wijzigen zolang je niet aangeduid bent.|Tu peux encore modifier tant que tu n'es pas désigné.|You can still change this as long as you are not assigned.
je kan enkel een plaats nemen voor jezelf of je kind|tu ne peux prendre une place que pour toi ou ton enfant|you can only take a seat for yourself or your child
Je kan je nu aanmelden|Tu peux maintenant te connecter|You can now sign in
Je kan voortaan terecht in TeamAssist, de app van {} voor trainingen, wedstrijden en officials.|Tu peux désormais utiliser TeamAssist, l'app de {} pour les entraînements, les matchs et les officiels.|You can now use TeamAssist, the app of {} for practices, games and officials.
je kijkt mee: dat kan je niet openen of wijzigen|tu regardes seulement : tu ne peux pas ouvrir ou modifier ceci|you are viewing only: you cannot open or change this
Je koos nog niet. Zolang je niets zegt, geldt dat niet als ja.|Tu n'as pas encore choisi. Tant que tu ne dis rien, ça ne vaut pas un oui.|You have not chosen yet. As long as you say nothing, it does not count as a yes.
Je krijgt een mail met een code. Typ ze in de app. Een wachtwoord is er niet.|Tu reçois un e-mail avec un code. Tape-le dans l'app. Il n'y a pas de mot de passe.|You will get an email with a code. Type it in the app. There is no password.
Je mag de code gebruiken, aanpassen en doorgeven, onder de voorwaarden van de Europese licentie EUPL-1.2.|Tu peux utiliser, adapter et transmettre le code, aux conditions de la licence européenne EUPL-1.2.|You may use, adapt and share the code, under the terms of the European licence EUPL-1.2.
Je mag je gegevens inkijken, verbeteren, laten wissen en meenemen. Je mag ook vragen om ze minder te gebruiken, je verzetten tegen het gebruik, en een toestemming weer intrekken.|Tu peux consulter, corriger, faire effacer et emporter tes données. Tu peux aussi demander de les utiliser moins, t'opposer à leur utilisation et retirer une autorisation.|You may view, correct, have erased and take along your data. You may also ask us to use it less, object to its use, and withdraw a permission.
je mag niet namens deze persoon handelen|tu ne peux pas agir au nom de cette personne|you may not act on behalf of this person
je mag niet namens deze persoon invullen|tu ne peux pas répondre au nom de cette personne|you may not answer on behalf of this person
Je meldt je voortaan aan met {}.|Tu te connectes désormais avec {}.|From now on you sign in with {}.
Je op de hoogte houden, en ze later kunnen nalezen.|Te tenir au courant, et pouvoir les relire plus tard.|Keeping you informed, and being able to read them again later.
Je ouder of kind, en de beheerders.|Ton parent ou ton enfant, et les gestionnaires.|Your parent or child, and the admins.
je ploeg|ton équipe|your team
Je ploeg|Ton équipe|Your team
Je rechten|Tes droits|Your rights
Je rijdt niet meer? Wie bij jou meereed, krijgt daar bericht van.|Tu ne conduis plus ? Tes passagers en sont avertis.|No longer driving? Those riding with you will be notified.
Je staat er weer als beschikbaar.|Tu y es à nouveau noté comme disponible.|You are listed as available for them again.
Je staat nu bij {}|Tu es maintenant lié à {}|You are now linked to {}
Je staat op de selectie voor de wedstrijd van {}.{}|Tu es dans la sélection pour le match de {}.{}|You are in the selection for the game of {}.{}
Je staat weer als beschikbaar voor deze wedstrijd.|Tu es à nouveau noté comme disponible pour ce match.|You are listed as available for this game again.
Je staat weer als beschikbaar|Tu es à nouveau disponible|You are listed as available again
Je staat|Tu es|You are
je stelde vandaag al drie vragen; de club antwoordt je|tu as déjà posé trois questions aujourd'hui ; le club te répondra|you already asked three questions today; the club will answer you
je stelde vandaag al vijf vragen; de club antwoordt je|tu as déjà posé cinq questions aujourd'hui ; le club te répondra|you already asked five questions today; the club will reply
Je toont geen enkele ploeg. Kies ploegen met de knop hierboven.|Tu n'affiches aucune équipe. Choisis des équipes avec le bouton ci-dessus.|You are not showing any team. Choose teams with the button above.
Je trainingen en wedstrijden in één keer afzeggen.|Annuler tes entraînements et matchs en une fois.|Cancelling your practices and games in one go.
Je uitbetalen en de boekhouding.|Te payer, et la comptabilité.|Paying you, and the accounts.
Je veilig laten aanmelden zonder wachtwoord.|Te laisser te connecter en sécurité, sans mot de passe.|Letting you sign in safely without a password.
Je vergoeding als coach voor {}:|Ton indemnité de coach pour {} :|Your coaching allowance for {}:
Je vergoeding als coach voor {}|Ton indemnité de coach pour {}|Your coaching allowance for {}
Je vergoeding voor {}|Ton indemnité pour {}|Your allowance for {}
Je vindt dit ook terug in de app bij Mijn vergoeding.|Tu retrouves ceci aussi dans l'app sous Mon indemnité.|You can also find this in the app under My allowance.
Je voornaam en naam|Ton prénom et ton nom|Your first and last name
Je vraag|Ta question|Your question
je vroeg er vandaag al genoeg; probeer het morgen opnieuw|tu en as déjà demandé assez aujourd'hui ; réessaie demain|you already asked enough today; try again tomorrow
Je vroeg om ze uit te zetten: {}.|Tu as demandé de les désactiver : {}.|You asked to turn them off: {}.
je wachtwoord klopt, maar Basketbal Vlaanderen vraagt nog iets, zoals nieuwe voorwaarden. Meld je eerst aan op hun website en probeer het daarna opnieuw|ton mot de passe est correct, mais Basketbal Vlaanderen demande encore quelque chose, comme de nouvelles conditions. Connecte-toi d'abord sur leur site, puis réessaie|your password is right, but Basketbal Vlaanderen is asking for something else, such as new terms. Sign in on their website first and then try again
Je wachtwoord wordt meteen getest bij Basketbal Vlaanderen en daarna versleuteld bewaard. Niemand krijgt het in de app te zien, en je kan het altijd wissen. Gebruik een wachtwoord dat je nergens anders gebruikt. Meld je je daar aan met Google, Apple, Facebook of Microsoft, dan kan dit niet.|Ton mot de passe est testé tout de suite auprès de Basketbal Vlaanderen, puis conservé chiffré. Personne ne le voit dans l'app et tu peux l'effacer à tout moment. Utilise un mot de passe que tu n'utilises nulle part ailleurs. Si tu te connectes là-bas avec Google, Apple, Facebook ou Microsoft, ce n'est pas possible.|Your password is tested with Basketbal Vlaanderen right away and then stored encrypted. Nobody gets to see it in the app, and you can delete it at any time. Use a password you do not use anywhere else. If you sign in there with Google, Apple, Facebook or Microsoft, this is not possible.
Je zei nog niet of je komt:|Tu n'as pas encore dit si tu viens :|You have not said yet whether you are coming:
Je zei nog niet of je komt. Antwoorden kan meteen hier, zonder aan te melden:|Tu n'as pas encore dit si tu viens. Tu peux répondre directement ici, sans te connecter :|You have not said yet whether you are coming. You can answer right here, without signing in:
Je ziet eerst wie bericht krijgt. Er vertrekt nog niets.|Tu vois d'abord qui reçoit un message. Rien ne part encore.|You first see who gets a message. Nothing is sent yet.
Je ziet eerst wie het krijgt. Er vertrekt nog niets.|Tu vois d'abord qui le reçoit. Rien ne part encore.|You first see who gets it. Nothing is sent yet.
Je|Tu|You
Jij doet {} bij deze wedstrijd? De ploeg ziet dan je naam.|Tu fais {} à ce match ? L'équipe verra ton nom.|Will you do {} at this game? The team will see your name.
Jij en de beheerders. Je naam, lidnummer en gsm ook de begeleiding van je ploeg; ben je ouder van een minderjarige speler, dan ziet zijn begeleiding je naam en gsm. Je naam ook je ploeggenoten en hun ouders.|Toi et les gestionnaires. Ton nom, ton numéro de membre et ton GSM : aussi le staff de ton équipe ; si tu es parent d'un joueur mineur, son staff voit ton nom et ton GSM. Ton nom : aussi tes coéquipiers et leurs parents.|You and the admins. Your name, member number and mobile also the staff of your team; if you are the parent of a player who is a minor, their staff sees your name and mobile. Your name also your teammates and their parents.
Jij en de beheerders.|Toi et les gestionnaires.|You and the admins.
Jij en je ouders. De begeleiding van de ploeg en de beheerders zien ze bij elke training en wedstrijd.|Toi et tes parents. Le staff de l'équipe et les gestionnaires les voient à chaque entraînement et match.|You and your parents. The team staff and the admins see them with every practice and game.
Jij rijdt|Tu conduis|You are driving
Jij ziet je gebruikersnaam. Het wachtwoord toont de app aan niemand.|Toi, tu vois ton nom d'utilisateur. L'app ne montre le mot de passe à personne.|You see your username. The app shows the password to nobody.
Jij, en je ouders als zij meelezen.|Toi, et tes parents s'ils lisent aussi.|You, and your parents if they read along.
jij|toi|you
jijzelf of je ouder|toi-même ou ton parent|you or your parent
Jouw rollen|Tes rôles|Your roles
jouw@adres.be|ton@adresse.be|you@address.com
Kan het niet wachten, ga dan terug en vink|Si ça ne peut pas attendre, reviens en arrière et coche|If it can't wait, go back and tick
Kan iemand van de ploeg inspringen — een ouder, of een speler met een scheidsrechterscursus? Laat het dan weten aan {}.|Quelqu'un de l'équipe peut-il dépanner — un parent, ou un joueur qui a suivi un cours d'arbitre ? Préviens alors {}.|Can someone from the team step in — a parent, or a player with a referee course? Then let {} know.
Kan iemand van de ploeg inspringen — een ouder, of een speler met een scheidsrechterscursus?|Quelqu'un de l'équipe peut-il dépanner — un parent, ou un joueur avec une formation d'arbitre ?|Can someone from the team step in — a parent, or a player with referee training?
Kan je niet, meld dat dan in de app bij deze wedstrijd — niet door gewoon niet te komen opdagen.|Si tu ne peux pas, signale-le dans l'app à ce match — ne te contente pas de ne pas venir.|If you can't, report it at this game in the app — do not simply fail to show up.
kanaal|canal|channel
kies een begin en een einde|choisis un début et une fin|choose a start and an end
kies een zaal of vul een plaats in|choisis une salle ou indique un lieu|choose a venue or enter a place
Kies eerst een bestand.|Choisis d'abord un fichier.|Choose a file first.
Kies eerst een dag.|Choisis d'abord un jour.|Choose a day first.
kies eerst waarover het gaat|choisis d'abord de quoi il s'agit|first choose what it is about
kies hoe erg het is|choisis si c'est grave|choose how serious it is
kies hoe nuttig het is|choisis à quel point c'est utile|choose how useful it is
Kies je enkel meldingen, zet ze dan hieronder ook aan op je toestel. Komt er op geen enkel toestel een melding aan, dan krijg je het bericht toch per mail.|Si tu choisis seulement les notifications, active-les aussi ci-dessous sur ton appareil. Si aucune notification n'arrive sur aucun appareil, tu reçois quand même le message par e-mail.|If you choose notifications only, also turn them on below on your device. If a notification does not reach any device, you still get the message by email.
kies je of je berichten per mail of als melding krijgt.|tu choisis de recevoir tes messages par e-mail ou en notification.|you choose whether to get your messages by email or as a notification.
kies minstens een ploeg|choisis au moins une équipe|choose at least one team
kies opnieuw als wie je wil werken|choisis à nouveau en tant que qui tu veux travailler|choose again who you want to work as
Kies|Choisis|Choose
Kijk eerst bij je ongewenste mail. Staat er niets, dan kent de club|Regarde d'abord dans tes courriers indésirables. S'il n'y a rien, le club ne connaît peut-être pas|Check your spam folder first. If there is nothing there, the club may not know
Kijken als …|Voir comme …|View as …
Kijkt mee bij één ploeg, regelt haar instellingen en stuurt berichten. Geen selectie en geen aanwezigheden vaststellen.|Suit une équipe, gère ses réglages et envoie des messages. Pas de sélection ni de présences.|Follows one team, manages its settings and sends messages. No selection and no recording of attendance.
kind|enfant|child
Kinderen|Enfants|Children
Klaar.|C'est fait.|Done.
Klaar|Terminé|Done
Klad: enkel de begeleiding ziet dit tot je publiceert.|Brouillon : seul le staff voit ceci jusqu'à la publication.|Draft: only the staff sees this until you publish.
Klein: het stoort|Léger : c'est gênant|Minor: it is annoying
Kom je, {}?|Tu viens, {} ?|Are you coming, {}?
Kom je? {} keer nog geen antwoord|Tu viens ? {} fois pas encore de réponse|Are you coming? {} still unanswered
Kom je? {}, {} om {}|Tu viens ? {}, {} à {}|Are you coming? {}, {} at {}
Kom je? {}, {}|Tu viens ? {}, {}|Are you coming? {}, {}
Kom je?|Tu viens ?|Are you coming?
Komt {}?|{} vient ?|Is {} coming?
Komt er een andere zaal of een ander uur, dan hoor je dat.|S'il y a une autre salle ou une autre heure, tu en seras averti.|If there is another venue or time, you will hear.
Komt erbij:|S'ajoute :|Added:
komt niet{}|ne vient pas{}|not coming{}
Komt niet|Ne vient pas|Not coming
komt van|vient de|comes from
Komt|Vient|Coming
Kopiëren lukte niet vanzelf. De link is geselecteerd: kopieer hem zelf.|La copie automatique a échoué. Le lien est sélectionné : copie-le toi-même.|Copying automatically failed. The link is selected: copy it yourself.
Kort|En bref|In short
krap bij {}, de komende twee weekends.|en manque chez {}, ces deux prochains week-ends.|short at {}, the next two weekends.
krap bij de {} de komende twee weekends.|en manque chez les {} ces deux prochains week-ends.|short at the {} the next two weekends.
Krijgt geen mail, want er is geen adres: {}.|Ne reçoit pas d'e-mail, faute d'adresse : {}.|Gets no email, because there is no address: {}.
Kwam er niets aan, kijk dan na of het adres juist is. Misschien staat het al bij iemand anders in de club.|Si rien n'arrive, vérifie l'adresse. Elle appartient peut-être déjà à quelqu'un d'autre au club.|If nothing arrives, check that the address is right. It may already belong to someone else in the club.
Laat het dan weten aan {}.|Fais-le alors savoir à {}.|Then let {} know.
Laat het dan weten aan de club.|Fais-le alors savoir au club.|Then let the club know.
Laat weten of je komt|Dis si tu viens|Say whether you are coming
laatst op {}|dernière fois le {}|last on {}
Laatste dag (als het langer duurt)|Dernier jour (si ça dure plus longtemps)|Last day (if it lasts longer)
Laden lukte niet ({}).|Le chargement a échoué ({}).|Loading failed ({}).
Laden lukte niet: {}|Le chargement a échoué : {}|Loading failed: {}
Laden…|Chargement…|Loading…
Langer weg? Dat geef je in één keer op bij|Absent plus longtemps ? Indique-le en une fois sous|Away for longer? Enter it in one go under
Langer weg? Geef een periode op|Absent plus longtemps ? Indique une période|Away for longer? Enter a period
Langere afwezigheden|Absences prolongées|Longer absences
Langere afwezigheid opgeven|Signaler une absence prolongée|Enter a longer absence
Langere afwezigheid sluiten|Fermer l'absence prolongée|Close longer absence
Langere afwezigheid|Absence prolongée|Longer absence
Lastig: het lukt met een omweg|Embêtant : ça marche avec un détour|Awkward: it works with a detour
lees meer|lire plus|read more
Let op: {}|Attention : {}|Note: {}
Let op: dit account heeft bij de bond een ander lidnummer dan jij in TeamAssist. Is het wel van jou?|Attention : ce compte a à la fédération un autre numéro de membre que toi dans TeamAssist. Est-ce bien le tien ?|Note: at the federation this account has a different member number than you have in TeamAssist. Is it really yours?
Let op: dit is verplaatst. Hierboven staat het nieuwe moment.|Attention : ceci a été déplacé. Le nouveau moment figure ci-dessus.|Note: this has been moved. The new time is shown above.
Let op:|Attention :|Note:
Licht of donker|Clair ou foncé|Light or dark
licht|clair|light
Licht|Clair|Light
lidnr. {}|n° de membre {}|member no. {}
Lidnummer bij Basketbal Vlaanderen: {}|Numéro de membre chez Basketbal Vlaanderen : {}|Member number at Basketbal Vlaanderen: {}
lidnummer|numéro de membre|member number
Lidnummer|Numéro de membre|Member number
Liever de code intypen dan op de link klikken?|Tu préfères taper le code plutôt que cliquer sur le lien ?|Rather type the code than click the link?
Liever in de app? {}|Plutôt dans l'app ? {}|Rather in the app? {}
Lijst verversen|Actualiser la liste|Refresh list
lijst|liste|list
Lijst|Liste|List
Link kopiëren|Copier le lien|Copy link
Link tonen|Afficher le lien|Show link
locatie volgt nog|lieu encore à préciser|location to follow
locatie volgt|lieu à confirmer|venue to follow
Locatie|Lieu|Location
Logboek|Journal|Log
Losse training {}: {}, {}|Entraînement isolé {} : {}, {}|One-off practice {}: {}, {}
Maand|Mois|Month
maandag|lundi|Monday
Mag voor één ploeg hetzelfde als een coach.|Peut faire la même chose qu'un coach pour une équipe.|Can do the same as a coach for one team.
mail die nog vertrekt|e-mail encore à envoyer|email still to be sent
Mail: mislukt. De reden staat in het logboek van de beheerder.|E-mail : échec. La raison figure dans le journal du gestionnaire.|Email: failed. The reason is in the admin's log.
Mail: niet verstuurd, want de club heeft geen e-mailadres van je.|E-mail : pas envoyé, car le club n'a pas d'adresse e-mail de toi.|Email: not sent, because the club has no email address for you.
Mail: niet verstuurd, want je vroeg er al te veel. Probeer het over een uur opnieuw.|E-mail : pas envoyé, car tu en as déjà demandé trop. Réessaie dans une heure.|Email: not sent, because you already asked for too many. Try again in an hour.
Mail: verstuurd, maar naar het testadres van de club. Berichten worden nog omgeleid.|E-mail : envoyé, mais à l'adresse de test du club. Les messages sont encore redirigés.|Email: sent, but to the club's test address. Messages are still being redirected.
Mail: verstuurd. Kijk ook bij je ongewenste mail.|E-mail : envoyé. Regarde aussi dans tes courriers indésirables.|Email: sent. Also check your spam folder.
Mail: vertrekt later. Er zijn vandaag al bijna zoveel mails verstuurd als er kunnen.|E-mail : part plus tard. Presque tous les e-mails possibles aujourd'hui ont déjà été envoyés.|Email: goes out later. Almost as many emails as possible have already been sent today.
Mail|E-mail|Email
Meer info|Plus d'infos|More info
Meer lezen|Lire plus|Read more
MEER UITLEG|PLUS D'EXPLICATIONS|MORE HELP
Meld je aan met {}:|Connecte-toi avec {} :|Sign in with {}:
Melding op het toestel|Notification sur l'appareil|Notification on the device
Melding: geen enkel toestel bereikbaar. Zet meldingen uit en opnieuw aan.|Notification : aucun appareil joignable. Désactive puis réactive les notifications.|Notification: no device could be reached. Turn notifications off and on again.
Melding: geen enkel toestel ingeschreven. Tik eerst op Meldingen aanzetten.|Notification : aucun appareil inscrit. Touche d'abord Activer les notifications.|Notification: no device registered. First tap Turn on notifications.
Melding: geweigerd door Apple of Google. De reden staat in het logboek van de beheerder.|Notification : refusée par Apple ou Google. La raison figure dans le journal du gestionnaire.|Notification: refused by Apple or Google. The reason is in the admin's log.
Melding: verstuurd naar {} toestel{}.|Notification : envoyée à {1} appareil(s).|Notification: sent to {1} device(s).
meldingen aanzetten mislukt|l'activation des notifications a échoué|turning on notifications failed
Meldingen aanzetten|Activer les notifications|Turn on notifications
Meldingen op dit toestel|Notifications sur cet appareil|Notifications on this device
Meldingen op je telefoon zet je aan bij "Mijn voorkeuren", onder je naam rechtsboven.|Tu actives les notifications sur ton téléphone dans « Mes préférences », sous ton nom en haut à droite.|You turn on notifications on your phone in "My preferences", under your name at the top right.
Meldingen over de app|Signalements sur l'app|Reports about the app
Meldingen staan aan op dit toestel.|Les notifications sont activées sur cet appareil.|Notifications are on for this device.
Meldingen staan uit op dit toestel.|Les notifications sont désactivées sur cet appareil.|Notifications are off for this device.
Meldingen sturen, als je dat aanzet.|Envoyer des notifications, si tu les actives.|Sending notifications, if you turn them on.
Meldingen zijn op deze installatie nog niet ingesteld. Je krijgt alles per mail.|Les notifications ne sont pas encore configurées sur cette installation. Tu reçois tout par e-mail.|Notifications are not set up on this installation yet. You get everything by email.
Meldt iemand zich aan met een e-mailadres dat we niet kennen, of vraagt iemand hulp bij het aanmelden, dan bewaren we dat adres, en de naam als die ingevuld is, tot {} dagen na de laatste poging. Van scheidsrechters die geen lid zijn, bewaren we enkel de naam bij hun wedstrijd, zoals de bond die doorgeeft.|Si quelqu'un se connecte avec une adresse e-mail que nous ne connaissons pas, ou demande de l'aide pour se connecter, nous conservons cette adresse, et le nom s'il est rempli, jusqu'à {} jours après la dernière tentative. Des arbitres qui ne sont pas membres, nous ne conservons que le nom lors de leur match, tel que la fédération le transmet.|If someone signs in with an email address we do not know, or asks for help signing in, we keep that address, and the name if entered, until {} days after the last attempt. For referees who are not members, we only keep the name with their game, as passed on by the federation.
Met dit adres meld je je aan. We sturen eerst een code naar het nieuwe adres; pas als je die intypt, verandert er iets.|Tu te connectes avec cette adresse. Nous envoyons d'abord un code à la nouvelle adresse ; rien ne change tant que tu ne l'as pas tapé.|You sign in with this address. We first send a code to the new address; nothing changes until you type it in.
mezelf|moi-même|myself
Mijn agenda in je eigen agenda-app|Mon agenda dans ta propre app d'agenda|My calendar in your own calendar app
Mijn agenda|Mon agenda|My calendar
Mijn auto aanpassen|Modifier ma voiture|Change my car
Mijn berichten|Mes messages|My messages
Mijn club — {}|Mon club — {}|My club — {}
Mijn club|Mon club|My club
Mijn gegevens|Mes données|My details
Mijn gsm-nummer op de contactlijst van de ploeg|Mon numéro de GSM sur la liste de contacts de l'équipe|My mobile number on the team contact list
Mijn gsm-nummer tonen aan wie samen met mij fluit|Montrer mon numéro de GSM à la personne qui siffle avec moi|Show my mobile number to the person officiating with me
Mijn lidkaart|Ma carte de membre|My membership card
Mijn naam bij de bond|Mon nom à la fédération|My name at the federation
Mijn ploegen|Mes équipes|My teams
Mijn vergoeding|Mon indemnité|My allowance
Mijn voorkeuren|Mes préférences|My preferences
Mislukt|Échec|Failed
misschien niet. Vul je naam in, dan kijkt een beheerder het na. Je naam en adres verdwijnen na een maand uit die lijst.|. Indique ton nom et un gestionnaire vérifiera. Ton nom et ton adresse disparaissent de cette liste après un mois.|. Enter your name and an admin will look into it. Your name and address are removed from that list after a month.
Moeten we iets herstellen, dan gebruiken we een reservekopie. Wie intussen gewist is, zetten we daarbij niet terug. Daarvoor houden we enkel een intern nummer bij, zonder naam. In een oude reservekopie zelf kunnen nog gegevens staan die in de app al weg zijn.|Si nous devons restaurer quelque chose, nous utilisons une copie de sauvegarde. Nous ne remettons pas les personnes effacées entre-temps. Pour cela, nous ne gardons qu'un numéro interne, sans nom. Une ancienne copie de sauvegarde peut encore contenir des données déjà supprimées de l'app.|If we need to restore something, we use a backup. Anyone erased in the meantime is not put back. For that we only keep an internal number, without a name. An old backup itself may still contain data that is already gone from the app.
morgen voor {}|demain avant {}|tomorrow before {}
Morgen|Demain|Tomorrow
Na het aanmelden kiezen als wie ik werk|Choisir après la connexion en tant que qui je travaille|Choose who I work as after signing in
naam komt van|nom fourni par|name comes from
Naam, geboortedatum, lidnummer, e-mailadres, telefoon, adres en taal, of we foto's mogen gebruiken, en van een coach het trainersdiploma.|Nom, date de naissance, numéro de membre, adresse e-mail, téléphone, adresse et langue, si nous pouvons utiliser des photos, et pour un coach son diplôme d'entraîneur.|Name, date of birth, member number, email address, phone, address and language, whether we may use photos, and for a coach the coaching diploma.
Naam, van en tot zijn verplicht.|Le nom, le début et la fin sont obligatoires.|Name, start and end are required.
naam|nom|name
Naam|Nom|Name
naar Beschikbaarheden|vers Disponibilités|go to Availability
Naar de app|Vers l'app|To the app
Naar de inhoud|Aller au contenu|Skip to content
naar deze ploeg vertrokken vandaag al {} berichten. Probeer het morgen opnieuw|{} messages sont déjà partis à cette équipe aujourd'hui. Réessaie demain|{} messages already went to this team today. Try again tomorrow
naar het testadres|à l'adresse de test|to the test address
Namen|Noms|Names
Nee, geen foto's|Non, pas de photos|No, no photos
nee|non|no
Nee|Non|No
Neemt en herstelt een backup met alle persoonsgegevens. Kan enkel bij wie ook beheerder is.|Fait et restaure une sauvegarde avec toutes les données personnelles. Seulement pour qui est aussi gestionnaire.|Makes and restores a backup with all personal data. Only for someone who is also an admin.
Niemand anders.|Personne d'autre.|Nobody else.
Niemand. Iedereen kwam de laatste weken minstens één keer.|Personne. Tout le monde est venu au moins une fois ces dernières semaines.|Nobody. Everyone came at least once in the last few weeks.
Niemand.|Personne.|Nobody.
niet aangemeld|pas connecté|not signed in
Niet beschikbaar|Pas disponible|Not available
Niet bewaard: {}|Non enregistré : {}|Not saved: {}
niet elke opgegeven speler speelt in deze ploeg: {}|tous les joueurs indiqués ne jouent pas dans cette équipe : {}|not every player given plays in this team: {}
Niet elke ouder gaf toestemming. Berichten van de club gaan dus nog altijd ook naar je ouders.|Tous les parents n'ont pas donné leur accord. Les messages du club vont donc toujours aussi à tes parents.|Not every parent agreed. So messages from the club still also go to your parents.
niet gekregen|pas reçu|not received
Niet gelukt: de meldingen staan nog aan. {}. Probeer het nog eens.|Échec : les notifications sont toujours activées. {}. Réessaie.|Failed: notifications are still on. {}. Try again.
niet geselecteerd|pas sélectionné|not selected
niet gevonden in een ploeg van deze persoon|introuvable dans une équipe de cette personne|not found in a team of this person
Niet gewijzigd: {}|Pas modifié : {}|Not changed: {}
niet meer bij de bond|plus à la fédération|no longer at the federation
niet meer gevolgd|plus suivie|no longer followed
Niet opgeroepen|Pas convoqué|Not called up
Niet tevreden met ons antwoord? Dan kan je een klacht indienen bij de Gegevensbeschermingsautoriteit, Drukpersstraat 35, 1000 Brussel, gegevensbeschermingsautoriteit.be.|Pas satisfait de notre réponse ? Tu peux introduire une plainte auprès de l'Autorité de protection des données, rue de la Presse 35, 1000 Bruxelles, autoriteprotectiondonnees.be.|Not satisfied with our answer? You can file a complaint with the Belgian Data Protection Authority, Drukpersstraat 35, 1000 Brussels, dataprotectionauthority.be.
Niet verstuurd: {}|Pas envoyé : {}|Not sent: {}
niet vragen|ne pas demander|do not ask
Niet|Non|Not
Niets aanvinken|Tout décocher|Untick all
Niets bewaard.|Rien n'est conservé.|Nothing stored.
Niets gewijzigd.|Rien n'a été modifié.|Nothing changed.
niets ingevuld|rien rempli|nothing filled in
niets om te bewaren|rien à enregistrer|nothing to save
nieuw|nouveau|new
nieuw e-mailadres|nouvelle adresse e-mail|new email address
Nieuw e-mailadres|Nouvelle adresse e-mail|New email address
Nieuw: {}|Nouveau : {}|New: {}
Nieuw|Nouveau|New
Nieuwe link maken|Créer un nouveau lien|Create new link
Nodig als de app op je beginscherm staat: de link opent dan in Safari, niet in de app zelf. Typ de zescijferige code uit de mail hier in.|Nécessaire si l'app est sur ton écran d'accueil : le lien s'ouvre alors dans Safari, pas dans l'app. Tape ici le code à six chiffres reçu par e-mail.|Needed if the app is on your home screen: the link then opens in Safari, not in the app itself. Type the six-digit code from the email here.
nog {} scheidsrechter{} nodig|encore {1} arbitre(s) nécessaire(s)|{1} more referee(s) needed
nog {} vrij|encore {} libre(s)|{} left
Nog een bericht|Encore un message|Another message
Nog geen aanwezigheden op training dit seizoen.|Pas encore de présences aux entraînements cette saison.|No practice attendance yet this season.
nog geen gsm-nummer|pas encore de numéro de GSM|no mobile number yet
Nog geen lidnummer bij Basketbal Vlaanderen.|Pas encore de numéro de membre chez Basketbal Vlaanderen.|No member number at Basketbal Vlaanderen yet.
Nog geen scheidsrechters voor {} wedstrijd(en)|Pas encore d'arbitres pour {} match(s)|No referees yet for {} game(s)
Nog geen scheidsrechters voor {} wedstrijden|Pas encore d'arbitres pour {} matchs|No referees yet for {} games
Nog geen scheidsrechters: {} {}|Pas encore d'arbitres : {} {}|No referees yet: {} {}
nog geen toegang|pas encore d'accès|no access yet
Nog geen vervoer:|Encore sans transport :|No ride yet:
nog geen|pas encore de|no
nog gezocht|encore recherché|still needed
Kan jij een taak doen? Tik erop.|Tu peux t'en charger ? Appuie dessus.|Can you do one of these? Tap it.
nog maar één scheidsrechter aangeduid{}|un seul arbitre désigné pour l'instant{}|only one referee assigned so far{}
Nog niemand koos of foto's mogen. Dat kan bij Mijn gegevens.|Personne n'a encore choisi si les photos sont permises. C'est possible dans Mes données.|Nobody has chosen yet whether photos are fine. That can be done in My details.
Nog niemand.|Encore personne.|Nobody yet.
nog niemand|encore personne|nobody yet
nog niet afgesloten — kan nog wijzigen|pas encore clôturé — peut encore changer|not closed yet — can still change
nog niet afgesloten|pas encore clôturé|not closed yet
nog niet gekend|pas encore connu|not known yet
nog niet gekozen|pas encore choisi|not chosen yet
nog niet genoeg scheidsrechters:|pas encore assez d'arbitres :|not enough referees yet:
Nog niets gefloten dit seizoen.|Encore rien sifflé cette saison.|Nothing officiated yet this season.
Nog niets gekozen: {}. Vraag het eerst.|Rien choisi encore : {}. Demande d'abord.|Nothing chosen yet: {}. Ask first.
Nog niets gekozen: je ziet je eigen ploegen, of alle als je aan geen enkele hangt.|Rien n'est encore choisi : tu vois tes propres équipes, ou toutes si tu n'es lié à aucune.|Nothing chosen yet: you see your own teams, or all of them if you are not linked to any.
Nog te beantwoorden: weekend van {}|Encore à répondre : week-end du {}|Still to answer: weekend of {}
nog te beantwoorden{}.|encore à répondre{}.|still to answer{}.
Nog te beantwoorden|Encore à répondre|Still to answer
nooit een echte persoon|jamais une vraie personne|never a real person
nota|note|note
Nr.|N°|No.
nu {} (was {}), nu in {} (was {})|maintenant {} (avant {}), maintenant à {} (avant {})|now {} (was {}), now in {} (was {})
nu {} (was {})|maintenant {} (avant {})|now {} (was {})
nu {} om {} (was {} om {})|maintenant {} à {} (avant {} à {})|now {} at {} (was {} at {})
nu in {}|maintenant à {}|now in {}
Nu op het beginscherm zetten|Mettre maintenant sur l'écran d'accueil|Add to home screen now
Nu staat er:|Réponse actuelle :|Current answer:
nummer {} staat bij {} en bij {}|le numéro {} est chez {} et chez {}|number {} is with {} and with {}
nummer|numéro|number
Nummer|Numéro|Number
of een vrije locatie|ou un lieu libre|or another location
Of je komt, de reden als je niet komt, en of je er was.|Si tu viens, la raison si tu ne viens pas, et si tu étais là.|Whether you are coming, the reason if not, and whether you were there.
Of je naar een activiteit van de club of je ploeg komt.|Si tu viens à une activité du club ou de ton équipe.|Whether you come to an event of the club or your team.
Of je naar een uitwedstrijd rijdt, met hoeveel plaatsen, en wie er meerijdt.|Si tu conduis à un match en déplacement, avec combien de places, et qui part avec toi.|Whether you drive to an away game, with how many seats, and who rides along.
Of je tijdopnemer, 24 seconden, aantekenaar of ploegafgevaardigde bent. Je ploeg ziet je naam.|Si tu es chronométreur, opérateur des 24 secondes, marqueur ou délégué d'équipe. Ton équipe voit ton nom.|Whether you are timekeeper, shot clock operator, scorer or team delegate. Your team sees your name.
Of ouders de berichten van hun kind meelezen, hangt af van zijn leeftijd en van wat jullie samen in de app kiezen.|Que les parents lisent les messages de leur enfant dépend de son âge et de ce que vous choisissez ensemble dans l'app.|Whether parents read their child's messages depends on the child's age and on what you choose together in the app.
of|ou|or
Officiële regelwijzigingen, in het Engels, pdf|Modifications officielles des règles, en anglais, pdf|Official rule changes, in English, pdf
Oké|OK|OK
Om {}: {} {}|À {} : {} {}|At {}: {} {}
om aan te duiden wie er is. Valt het internet weg, dan werkt dat verder.|pour indiquer qui est là. Si internet est coupé, ça continue de fonctionner.|there to mark who is there. If the internet drops, that keeps working.
Om af te gelasten hoef je de dag, het uur en de zaal niet te wijzigen.|Pour annuler, tu n'as pas à modifier le jour, l'heure ou la salle.|To cancel, you do not need to change the day, time or venue.
Om na te kijken wat een official, coach of ouder ziet. Berichten gaan dan enkel naar de gekozen persoon, met [TEST] in het onderwerp.|Pour vérifier ce que voit un officiel, un coach ou un parent. Les messages vont alors uniquement à la personne choisie, avec [TEST] dans l'objet.|To check what an official, coach or parent sees. Messages then only go to the chosen person, with [TEST] in the subject.
Omdat de club er een gerechtvaardigd belang bij heeft: het logboek, de beveiliging en de planning van scheidsrechters.|Parce que le club y a un intérêt légitime : le journal, la sécurité et la planification des arbitres.|Because the club has a legitimate interest: the log, security and scheduling referees.
Omdat de wet het vraagt: de boekhouding van de vergoedingen.|Parce que la loi le demande : la comptabilité des indemnités.|Because the law requires it: the accounts of the allowances.
Omdat je het zelf kiest: meldingen op je toestel, en laten weten dat je ziek of gekwetst bent.|Parce que tu le choisis toi-même : les notifications sur ton appareil, et dire que tu es malade ou blessé.|Because you choose it yourself: notifications on your device, and letting us know that you are ill or injured.
Omdat je lid bent, of voor de club werkt: zonder je naam, ploeg en aanwezigheid kunnen we geen training of wedstrijd regelen.|Parce que tu es membre ou que tu travailles pour le club : sans ton nom, ton équipe et ta présence, nous ne pouvons organiser ni entraînement ni match.|Because you are a member, or work for the club: without your name, team and attendance we cannot organise a practice or game.
onbekende fout|erreur inconnue|unknown error
onbekende mededeling|annonce inconnue|unknown announcement
onbekende of niet gevolgde ploeg: {}|équipe inconnue ou non suivie : {}|unknown team or team not followed: {}
onbekende route|adresse inconnue|unknown address
onbekende wedstrijd|match inconnu|unknown game
Onderwerp|Objet|Subject
onderwerp|sujet|subject
ongelezen|non lu|unread
Ook je berichten komen dan in die taal. Wat een coach of de club zelf schrijft, blijft zoals het is.|Tes messages arrivent alors aussi dans cette langue. Ce qu'un coach ou le club écrit reste tel quel.|Your messages will then also come in that language. What a coach or the club writes stays as it is.
Ook naar mijn ouders sturen|Envoyer aussi à mes parents|Also send to my parents
op {} duidde iemand anders intussen al iets aan|quelqu'un d'autre a déjà indiqué quelque chose pour {} entre-temps|someone else already marked something for {} in the meantime
op {}|le {}|on {}
op de contactlijst van de ploeg|dans la liste de contacts de l'équipe|on the team's contact list
Op de hoogte|Me tenir au courant|Keep me posted
Op dit adres staat geen club.|Il n'y a pas de club à cette adresse.|There is no club at this address.
Op een iPhone kan dat enkel als TeamAssist op je beginscherm staat.|Sur un iPhone, ce n'est possible que si TeamAssist est sur ton écran d'accueil.|On an iPhone this only works if TeamAssist is on your home screen.
Op een iPhone krijg je ook enkel zo meldingen.|Sur un iPhone, c'est aussi la seule façon de recevoir des notifications.|On an iPhone this is also the only way to get notifications.
op het terrein om {}|sur le terrain à {}|on the court at {}
Op je beginscherm zetten|Mettre sur ton écran d'accueil|Add to your home screen
Open de app via dat icoon en meld je één keer aan, met de code uit je mail.|Ouvre l'app via cette icône et connecte-toi une fois, avec le code reçu par e-mail.|Open the app from that icon and sign in once, with the code from your email.
Open de app voortaan via dat icoon.|Ouvre désormais l'app via cette icône.|From now on, open the app from that icon.
Open het menu van je browser: de drie puntjes.|Ouvre le menu de ton navigateur : les trois points.|Open your browser menu: the three dots.
Open je de app daarna via het icoon, meld je dan aan met de code uit de mail. Op een iPhone werkt de link daar niet.|Si tu ouvres ensuite l'app via l'icône, connecte-toi avec le code reçu par e-mail. Sur un iPhone, le lien n'y fonctionne pas.|If you then open the app from the icon, sign in with the code from the email. On an iPhone the link does not work there.
Open TeamAssist in Safari, tik op het deelicoon (het vierkantje met de pijl omhoog), kies|Ouvre TeamAssist dans Safari, touche l'icône de partage (le carré avec la flèche vers le haut), choisis|Open TeamAssist in Safari, tap the share icon (the square with the arrow pointing up), choose
Open TeamAssist in Safari.|Ouvre TeamAssist dans Safari.|Open TeamAssist in Safari.
Opgehaald bij Basketbal Vlaanderen: {}.|Récupéré chez Basketbal Vlaanderen : {}.|Fetched from Basketbal Vlaanderen: {}.
opgelost|résolu|solved
Ophalen bij de bond|Récupérer à la fédération|Fetch from the federation
Ophalen lukte niet: {}|Le chargement a échoué : {}|Fetching failed: {}
Ophalen…|Chargement…|Fetching…
Opkomst per maand|Présences par mois|Attendance per month
Opkomst van al je ploegen|Présences de toutes tes équipes|Attendance of all your teams
opnieuw aanmelden|connecte-toi à nouveau|sign in again
Opnieuw proberen|Réessayer|Try again
Opnieuw testen|Tester à nouveau|Test again
ouder die meeleest|parent qui lit aussi|parent who reads along
Ouder of voogd|Parent ou tuteur|Parent or guardian
ouder|parent|parent
ouders die meelezen|parents qui lisent aussi|parents who read along
Ouders in de app|Parents dans l'app|Parents in the app
Ouders kunnen in hun agenda zelf een vrije taak opnemen. Jij kan ook iemand aanduiden of een taak weer vrijmaken; die persoon krijgt bericht.|Les parents peuvent prendre eux-mêmes une tâche libre dans leur agenda. Tu peux aussi désigner quelqu'un ou libérer une tâche ; cette personne reçoit un message.|Parents can take an open duty themselves in their calendar. You can also assign someone or free up a duty; that person gets a message.
Ouders laten antwoorden voor hun kind en berichten laten meelezen.|Laisser les parents répondre pour leur enfant et lire ses messages.|Letting parents answer for their child and read along with messages.
Ouders of voogden kunnen de gegevens van hun minderjarig kind bekijken en aanpassen, en antwoorden in zijn plaats.|Les parents ou tuteurs peuvent consulter et modifier les données de leur enfant mineur, et répondre à sa place.|Parents or guardians can view and change the details of their minor child, and answer on their behalf.
Ouders samen laten rijden.|Permettre aux parents de faire du covoiturage.|Letting parents share rides.
Over de app|À propos de l'app|About the app
Over de club|À propos du club|About the club
Over een training, je ploeg of het lidgeld. Gaat naar de beheerders van je club.|Sur un entraînement, ton équipe ou la cotisation. Va aux gestionnaires de ton club.|About a practice, your team or the membership fee. Goes to your club admins.
over foto's beslist je ouder|ton parent décide pour les photos|your parent decides about photos
Over je melding|À propos de ton signalement|About your report
Over TeamAssist|À propos de TeamAssist|About TeamAssist
Overslaan|Passer|Skip
Overzicht van je vergoeding voor {}:|Aperçu de ton indemnité pour {} :|Overview of your allowance for {}:
Overzicht|Aperçu|Overview
Per mail: {}. Je krijgt binnen een maand antwoord.|Par e-mail : {}. Tu reçois une réponse dans le mois.|By email: {}. You get an answer within a month.
Periode|Période|Period
personen kregen|personnes ont reçu|people got
personen krijgen|personnes reçoivent|people get
personen zijn|personnes sont|people are
Personen|Personnes|People
persoon is|personne est|person is
persoon kreeg|personne a reçu|person got
persoon krijgt|personne reçoit|person gets
Plaats (niet verplicht)|Lieu (facultatif)|Place (optional)
Plaats voor {}|Une place pour {}|A seat for {}
Plaats voor mij|Une place pour moi|A seat for me
Plaats|Lieu|Place
Plaatsen voor spelers|Places pour joueurs|Seats for players
plaatsen|places|seats
Platformbeheer|Gestion de la plateforme|Platform admin
ploeg|équipe|team
Ploeg|Équipe|Team
Ploegafgevaardigde|Délégué d'équipe|Team delegate
Ploegen kiezen|Choisir les équipes|Choose teams
Ploegen ophalen bij de bond|Récupérer les équipes à la fédération|Fetch teams from the federation
Ploegen|Équipes|Teams
ploegverantwoordelijke|responsable d'équipe|team manager
Ploegverantwoordelijke|Responsable d'équipe|Team manager
postcode|code postal|postcode
Postcode|Code postal|Postcode
Privacyverklaring|Déclaration de confidentialité|Privacy statement
Probleem gemeld — {}|Problème signalé — {}|Problem reported — {}
Probleem gemeld bij de begeleiding.|Problème signalé au staff.|Problem reported to the staff.
probleem gemeld|problème signalé|problem reported
Probleem melden|Signaler un problème|Report a problem
Probleem met de app gemeld|Problème signalé avec l'app|Problem with the app reported
Probleem met de app: {}|Problème avec l'app : {}|Problem with the app: {}
Programma|Programme|Schedule
Ptn|Pts|Pts
Publiceren|Publier|Publish
punten in de rangschikking|points au classement|points in the standings
Rangschikking|Classement|Standings
Recht|Droit|Permission
Rechten|Droits|Permissions
Reden (niet verplicht)|Raison (facultatif)|Reason (optional)
Reden voor uitsluiting (verplicht). De speler ziet ze.|Raison de l'exclusion (obligatoire). Le joueur la voit.|Reason for exclusion (required). The player sees it.
Reden: {}|Raison : {}|Reason: {}
reden|raison|reason
Reden|Raison|Reason
Reeks aangemaakt.|Série créée.|Series created.
Reeks aanmaken|Créer la série|Create series
regel {}: {}|ligne {} : {}|row {}: {}
Regio|Région|Region
Reglementen, formulieren en richtlijnen van de bond|Règlements, formulaires et directives de la fédération|Regulations, forms and guidelines from the federation
Resend: het versturen van mails.|Resend : l'envoi des e-mails.|Resend: sending emails.
rest van het seizoen|reste de la saison|rest of the season
Rijdt mee: {}|Passagers : {}|Riding along: {}
rijdt|conduit|is driving
rol|rôle|role
Rollen|Rôles|Roles
Rondleiding opnieuw bekijken|Revoir la visite guidée|View the tour again
rugnummer|numéro de maillot|shirt number
Rugnummers bewaard.|Numéros de maillot enregistrés.|Shirt numbers saved.
Rugnummers|Numéros de maillot|Shirt numbers
samen beantwoorden|répondre ensemble|answer together
Scheidsrechters aanduiden.|Désigner des arbitres.|Assigning referees.
Scheidsrechters gezocht voor {} wedstrijd(en)|Arbitres recherchés pour {} match(s)|Referees needed for {} game(s)
Scheidsrechters gezocht voor {} wedstrijden|Arbitres recherchés pour {} matchs|Referees needed for {} games
Scheidsrechters gezocht: {} {}|Arbitres recherchés : {} {}|Referees needed: {} {}
Scheidsrechters vinden.|Trouver des arbitres.|Finding referees.
Scherm:|Écran :|Screen:
Schermen|Écrans|Screens
Schrappen|Supprimer|Delete
schrijf een bericht|écris un message|write a message
schrijf eerst je vraag|écris d'abord ta question|write your question first
schrijf eerst wat je wil laten verbeteren of wissen|écris d'abord ce que tu veux faire corriger ou effacer|first write what you want corrected or erased
Schrijf geen namen of gegevens van anderen. Je scherm, je toestel, je rol en de versie van de app gaan vanzelf mee. Wie de melding leest, ziet je naam niet.|N'écris pas de noms ni de données d'autres personnes. Ton écran, ton appareil, ton rôle et la version de l'app sont joints automatiquement. Celui qui lit le signalement ne voit pas ton nom.|Do not write names or details of other people. Your screen, your device, your role and the app version are added automatically. Whoever reads the report does not see your name.
schrijf kort waarom het niet lukt|écris brièvement pourquoi ça ne va pas|write briefly why it does not work out
Seizoen {}|Saison {}|Season {}
seizoen|saison|season
Seizoen|Saison|Season
Selectie bekend — {}|Sélection connue — {}|Selection announced — {}
Selectie|Sélection|Selection
Selecties|Sélections|Selections
Sjabloon downloaden|Télécharger le modèle|Download template
Sjabloon: e-mail, telefoon en adres|Modèle : e-mail, téléphone et adresse|Template: email, phone and address
Sluiten|Fermer|Close
Soort|Type|Type
Soort activiteit|Type d'activité|Type of event
speler|joueur|player
Spelers en staf ophalen|Récupérer joueurs et staff|Fetch players and staff
Spelers|Joueurs|Players
Spelerslijst afdrukken|Imprimer la liste des joueurs|Print player list
Spelerslijst van {}. {}|Liste des joueurs de {}. {}|Player list of {}. {}
Spelregels minibasketbal|Règles du jeu mini-basket (en néerlandais)|Mini-basketball rules (in Dutch)
Spelregels U10|Règles du jeu U10|Rules U10
Spelregels U12|Règles du jeu U12|Rules U12
Spelregels U14|Règles du jeu U14|Rules U14
staan je spelers en al hun trainingen en wedstrijden. Tik daar op|se trouvent tes joueurs et tous leurs entraînements et matchs. Touche là|are your players and all their practices and games. Tap
staat bij Aanmelden|se trouve sous Connexion|listed under Signing in
Staat bij elke wedstrijd. Op verplaatsing komt het uur van vertrek erbij, als de club de rijtijd kent.|Affiché à chaque match. En déplacement, l'heure de départ s'ajoute si le club connaît le temps de trajet.|Shown with every game. For away games the departure time is added, if the club knows the travel time.
staat bij Voorkeuren|se trouve sous Préférences|listed under Preferences
staat je agenda, ook die van je kinderen. Tik bij elke training of wedstrijd op|se trouve ton agenda, et celui de tes enfants. À chaque entraînement ou match, touche|is your calendar, and your children's. For every practice or game, tap
status|statut|status
Stoppen of iemand anders|Arrêter ou quelqu'un d'autre|Stop or someone else
Stoppen|Arrêter|Stop
straat|rue|street
Straat|Rue|Street
Stuur deze mail niet door: wie de links heeft, kan in jouw plaats antwoorden.|Ne transfère pas cet e-mail : qui a les liens peut répondre à ta place.|Do not forward this email: whoever has the links can answer for you.
Stuur een code|Envoyer un code|Send a code
Stuur me een link en een code|Envoie-moi un lien et un code|Send me a link and a code
Stuurt een testbericht naar jezelf: per mail, en naar elk toestel waarop je meldingen aanzette.|Envoie un message de test à toi-même : par e-mail et sur chaque appareil où tu as activé les notifications.|Sends a test message to yourself: by email, and to every device where you turned on notifications.
Supabase: het aanmelden. Het kent je e-mailadres en wanneer je je aanmeldde, niet je naam. {}|Supabase : la connexion. Il connaît ton adresse e-mail et quand tu t'es connecté, pas ton nom. {}|Supabase: signing in. It knows your email address and when you signed in, not your name. {}
taak bij een wedstrijd|tâche lors d'un match|duty at a game
Taak toegewezen — {}|Tâche attribuée — {}|Duty assigned — {}
Taak vervallen — {}|Tâche annulée — {}|Duty withdrawn — {}
Taak|Tâche|Duty
TAAK|TÂCHE|DUTY
taak|tâche|task
Taal, uiterlijk en tabbladen|Langue, apparence et onglets|Language, appearance and tabs
taal|langue|language
Taal|Langue|Language
Tabbladen|Onglets|Tabs
Taken bij de wedstrijd|Tâches du match|Duties at the game
taken bij een wedstrijd|tâches lors d'un match|duties at a game
Taken bij een wedstrijd|Tâches lors d'un match|Duties at a game
tarief voor {} met {}|tarif pour {} avec {}|rate for {} with {}
Te laat|En retard|Late
te veel spelers in één keer|trop de joueurs à la fois|too many players at once
te veel|trop|too many
TeamAssist — testbericht|TeamAssist — message de test|TeamAssist — test message
TeamAssist heeft een nieuw adres:|TeamAssist a une nouvelle adresse :|TeamAssist has a new address:
TeamAssist houdt voor je club de trainingen, wedstrijden, aanwezigheden en officials bij.|TeamAssist gère pour ton club les entraînements, les matchs, les présences et les officiels.|TeamAssist keeps track of practices, games, attendance and officials for your club.
TeamAssist werkt ook zonder.|TeamAssist fonctionne aussi sans.|TeamAssist works without it too.
tegen {}|contre {}|vs {}
Tekst van de licentie|Texte de la licence|Licence text
Telefoon|Téléphone|Phone
Ter plaatse om {}.{}|Sur place à {}.{}|Be there at {}.{}
Terug naar mijn eigen rollen|Retour à mes propres rôles|Back to my own roles
Terug|Retour|Back
teruggeven kan niet meer. Meld een probleem, dan weet de begeleiding het|rendre n'est plus possible. Signale un problème, pour que le staff le sache|giving it back is no longer possible. Report a problem, so the staff knows
Teruggeven|Rendre|Give back
Testbericht sturen|Envoyer un message de test|Send test message
Testen en bewaren|Tester et enregistrer|Test and save
Testen en vervangen|Tester et remplacer|Test and replace
Testmail: dit werkt, maar er is niets bewaard.|E-mail de test : ça marche, mais rien n'a été enregistré.|Test email: this works, but nothing was saved.
thuis|domicile|home
Tijdopnemer|Chronométreur|Timekeeper
tijdstip|moment|time
Tik in de app bij Mijn agenda op Aanwezig of Afwezig:|Dans l'app, sous Mon agenda, touche Présent ou Absent :|In the app, under My calendar, tap Present or Absent:
Tik op een dag met een stip.|Touche un jour avec un point.|Tap a day with a dot.
Tik op het deelicoon: het vierkantje met de pijl omhoog.|Touche l'icône de partage : le carré avec la flèche vers le haut.|Tap the share icon: the square with the arrow pointing up.
Tik rechtsboven op je naam. Daar staan je berichten en je gegevens. Bij|Touche ton nom en haut à droite. Tu y trouves tes messages et tes données. Sous|Tap your name at the top right. Your messages and details are there. Under
Toch anders? Kies hierboven opnieuw, tot {}.|Tu changes d'avis ? Choisis à nouveau ci-dessus, jusqu'à {}.|Changed your mind? Choose again above, until {}.
Toch laten doorgaan|Maintenir quand même|Go ahead after all
toegevoegd|ajouté|added
toegewezen|attribué|assigned
Toelichting (bij een andere reden, niet verplicht)|Précision (pour une autre raison, facultatif)|Explanation (for another reason, optional)
toelichting (bij een andere reden)|précision (pour une autre raison)|explanation (for another reason)
Toelichting (niet verplicht)|Précision (facultatif)|Explanation (optional)
Toestellen voor meldingen|Appareils pour les notifications|Devices for notifications
toestemming gevraagd op|autorisation demandée le|permission asked on
toestemming voor foto's|autorisation pour les photos|permission for photos
Toestemmingen|Autorisations|Permissions
Toevoegen aan startscherm|Ajouter à l'écran d'accueil|Add to Home screen
Toevoegen en verwittigen|Ajouter et avertir|Add and notify
Tonen|Afficher|Show
Toon enkel deze en volgende maand|Afficher seulement ce mois et le suivant|Show only this month and next
Toon ook wat later komt ({})|Afficher aussi la suite ({})|Also show what comes later ({})
Tot (niet verplicht)|Jusqu'à (facultatif)|Until (optional)
Tot {} na het seizoen.|Jusqu'au {} après la saison.|Until {} after the season.
tot {} uur ervoor|jusqu'à {} heures avant|until {} hours before
tot {}|jusqu'à {}|until {}
tot 1 dag ervoor|jusqu'à 1 jour avant|until 1 day before
tot 1 uur ervoor|jusqu'à 1 heure avant|until 1 hour before
tot 12 uur ervoor|jusqu'à 12 heures avant|until 12 hours before
Tot 180 dagen nadat de club je als vertrokken aanduidt.|Jusqu'à 180 jours après que le club t'a indiqué comme parti.|Until 180 days after the club marks you as having left.
tot 2 dagen ervoor|jusqu'à 2 jours avant|until 2 days before
tot 2 uur ervoor|jusqu'à 2 heures avant|until 2 hours before
tot 3 dagen ervoor|jusqu'à 3 jours avant|until 3 days before
tot 6 uur ervoor|jusqu'à 6 heures avant|until 6 hours before
Tot dan.|À bientôt.|See you then.
Tot een jaar nadat ze afgesloten is, of tot je vertrek. Daarna blijft ze zonder je naam bewaard.|Jusqu'à un an après la clôture, ou jusqu'à ton départ. Ensuite, conservé sans ton nom.|Until a year after it is closed, or until you leave. After that it is kept without your name.
tot en met {}|jusqu'au {} inclus|up to and including {}
Tot en met|Jusqu'au … inclus|Up to and including
tot het begint|jusqu'au début|until it starts
Tot je de meldingen uitzet of het toestel ze weigert.|Jusqu'à ce que tu désactives les notifications ou que l'appareil les refuse.|Until you turn notifications off or the device refuses them.
Tot je het wist. Ben je geen lid meer, dan verdwijnt het binnen een dag.|Jusqu'à ce que tu l'effaces. Si tu n'es plus membre, il disparaît dans la journée.|Until you delete it. If you are no longer a member, it disappears within a day.
Tot wanneer kan iemand antwoorden voor een training?|Jusqu'à quand peut-on répondre pour un entraînement ?|Until when can people answer for a practice?
Tot|À|To
Totaal: {}|Total : {}|Total: {}
Training {}|Entraînement {}|Practice {}
Training afgelast: {}, {}|Entraînement annulé : {}, {}|Practice cancelled: {}, {}
Training en wedstrijd op hetzelfde uur: {}|Entraînement et match à la même heure : {}|Practice and game at the same time: {}
Training gaat niet door: {}|L'entraînement n'a pas lieu : {}|Practice cancelled: {}
Training gaat toch door: {}, {}|L'entraînement a quand même lieu : {}, {}|Practice going ahead after all: {}, {}
Training gaat toch door: {}|L'entraînement a quand même lieu : {}|Practice going ahead after all: {}
Training toevoegen|Ajouter un entraînement|Add practice
Training verplaatst: {}, nu {}|Entraînement déplacé : {}, maintenant {}|Practice moved: {}, now {}
training|entraînement|practice
Training|Entraînement|Practice
Trainingen en wedstrijden regelen.|Organiser les entraînements et les matchs.|Organising practices and games.
Trainingen genereren|Générer les entraînements|Generate practices
Trainingen van de laatste {} weken. Wie niets invulde, telt niet mee.|Entraînements des {} dernières semaines. Ceux qui n'ont rien rempli ne comptent pas.|Practices of the last {} weeks. Those who filled in nothing do not count.
Trainingen|Entraînements|Practices
uit|déplacement|away
Uiterlijk en tabbladen|Apparence et onglets|Appearance and tabs
uitgesloten{}|exclu{}|excluded{}
Uitleg (niet verplicht)|Explication (facultatif)|Details (optional)
Uitleg staat in de|Tu trouves des explications dans le|You can find help in the
Uitproberen|Essayer|Try it out
Uitsluiten|Exclure|Exclude
Uitsluiting terugdraaien|Annuler l'exclusion|Undo exclusion
Uitvoeren en verwittigen|Exécuter et avertir|Apply and notify
Uitvoeren|Exécuter|Apply
Uitzetten kan pas als elke ouder toestemming geeft.|La désactivation n'est possible que si chaque parent donne son accord.|Turning this off is only possible if every parent agrees.
Uitzetten op dit toestel|Désactiver sur cet appareil|Turn off on this device
Uitzetten|Désactiver|Turn off
uitzicht|apparence|appearance
uur|heure|time
Uur|Heure|Time
Vaak nuttig|Souvent utile|Often useful
Past moeilijk samen met {}. Laat de club weten als het niet lukt.|Difficile à combiner avec {}. Préviens le club si ça ne va pas.|Hard to combine with {}. Let the club know if it does not work out.
van {} tot en met {}|du {} au {} inclus|from {} up to and including {}
van {}|de {}|from {}
Van Basketbal Vlaanderen: je naam, lidnummer, geboortedatum, ploeg, en de wedstrijden die je speelt of fluit.|De Basketbal Vlaanderen : ton nom, numéro de membre, date de naissance, équipe, et les matchs que tu joues ou siffles.|From Basketbal Vlaanderen: your name, member number, date of birth, team, and the games you play or officiate.
Van de club, bij je inschrijving.|Du club, lors de ton inscription.|From the club, when you registered.
van je club|de ton club|of your club
Van jezelf, of van je ouder of voogd.|De toi-même, ou de ton parent ou tuteur.|From you, or from your parent or guardian.
Van wanneer tot wanneer je er niet bent, met de reden.|De quand à quand tu n'es pas là, avec la raison.|From when to when you are away, with the reason.
Van wie is wat|Qui possède quoi|What belongs to whom
Van wie|De qui|Whose
Van|De|From
Vandaag|Aujourd'hui|Today
Vast bedrag|Montant fixe|Fixed amount
Vaste telefoon|Téléphone fixe|Landline
Vaste trainingen|Entraînements fixes|Regular practices
Vastgesteld: {}|Constaté : {}|Recorded: {}
Vergoeding als coach|Indemnité de coach|Coaching allowance
Vergoedingen|Indemnités|Allowances
verloren|perdus|lost
Verplaats of schrap de training bij je ploeg.|Déplace ou supprime l'entraînement dans ton équipe.|Move or cancel the practice at your team.
Verplaatsen|Déplacer|Move
Verplaatst van {}.|Déplacé de {}.|Moved from {}.
verplaatst|déplacé|moved
verschil tussen gemaakte en gekregen punten|différence entre points marqués et encaissés|difference between points scored and conceded
Versie|Version|Version
Versturen lukte niet: {}|L'envoi a échoué : {}|Sending failed: {}
versturen mislukt|l'envoi a échoué|sending failed
Versturen|Envoyer|Send
Verstuurd met TeamAssist aan {}. Antwoorden op een mail van TeamAssist komt niet aan.|Envoyé avec TeamAssist à {}. Une réponse à un e-mail de TeamAssist n'arrive pas.|Sent with TeamAssist to {}. Replies to an email from TeamAssist do not arrive.
Verstuurd naar de beheerders van de club.|Envoyé aux gestionnaires du club.|Sent to the club admins.
Verstuurd naar de club. Je krijgt bericht zodra iemand beslist.|Envoyé au club. Tu reçois un message dès que quelqu'un décide.|Sent to the club. You get a message as soon as someone decides.
Verstuurd om {}. Als je dit ziet, werken meldingen op dit toestel.|Envoyé à {}. Si tu vois ceci, les notifications fonctionnent sur cet appareil.|Sent at {}. If you see this, notifications work on this device.
Verstuurd: {}|Envoyé : {}|Sent: {}
Vertrek (niet verplicht)|Départ (facultatif)|Departure (optional)
vertrek|départ|departure
Vertrekken om {} (ongeveer {} rijden).|Départ à {} (environ {} de route).|Leave at {} (about {} drive).
vervoer is er enkel bij een uitwedstrijd|le transport n'existe que pour un match en déplacement|rides are only available for an away game
Vervoer: {}|Transport : {}|Rides: {}
Vervoer|Transport|Rides
Verwijderen lukte niet.|La suppression a échoué.|Deleting failed.
Verwijderen|Supprimer|Delete
verzonden|envoyé|sent
Vink aan welke ploegen TeamAssist beheert. Een nieuwe ploeg staat standaard uit.|Coche les équipes que TeamAssist gère. Une nouvelle équipe est désactivée par défaut.|Tick the teams that TeamAssist manages. A new team is off by default.
Voeg deze link toe als abonnement in Google Agenda, Apple Kalender of Outlook. Je agenda toont dan de wedstrijden die je fluit. Een agenda-app ververst zo'n abonnement pas na enkele uren, nooit meteen.|Ajoute ce lien comme abonnement dans Google Agenda, Calendrier Apple ou Outlook. Ton agenda affiche alors les matchs que tu siffles. Une app d'agenda n'actualise un tel abonnement qu'après quelques heures, jamais tout de suite.|Add this link as a subscription in Google Calendar, Apple Calendar or Outlook. Your calendar then shows the games you officiate. A calendar app only refreshes such a subscription after a few hours, never right away.
Volgen|Suivre|Follow
Volgende|Suivant|Next
volgens de API — de lijst van de bond volgt woensdag|selon l'API — la liste de la fédération suit mercredi|according to the API — the federation's list follows on Wednesday
volgens de lijst van de bond|selon la liste de la fédération|according to the federation's list
Volgt de techniek op: geplande taken, mails, de backup zonder persoonsgegevens en technische instellingen. Ziet geen personen en geeft geen rollen.|Suit la technique : tâches planifiées, e-mails, sauvegarde sans données personnelles et réglages techniques. Ne voit pas les personnes et ne donne pas de rôles.|Looks after the technical side: scheduled tasks, emails, the backup without personal data and technical settings. Does not see people and does not give roles.
Volgt het toestel|Suit l'appareil|Follows the device
Volledige backup|Sauvegarde complète|Full backup
voor {} is er intussen een nieuwer antwoord|pour {}, il y a entre-temps une réponse plus récente|there is a newer answer for {} by now
voor {} om {}|avant {} à {}|before {} at {}
Voor {} van het komende weekend zijn er|Pour {} du week-end prochain, il n'y a|For {} this coming weekend there are
Voor {}: {}|Pour {} : {}|For {}: {}
Voor {}|Pour {}|For {}
Voor de zalen krijgt ook bericht: {}.|Pour les salles, reçoit aussi un message : {}.|For the venues, also gets a message: {}.
voor deze activiteit hoef je niet te antwoorden|pour cette activité, tu ne dois pas répondre|you do not need to answer for this event
Voor deze wedstrijd van het komende weekend zijn er nog niet genoeg scheidsrechters:|Il n'y a pas encore assez d'arbitres pour ce match du week-end prochain :|There are not enough referees yet for this game next weekend:
Voor deze wedstrijden van het komende weekend zijn er nog niet genoeg scheidsrechters:|Il n'y a pas encore assez d'arbitres pour ces matchs du week-end prochain :|There are not enough referees yet for these games next weekend:
Voor een vakantie of blessure. Alle trainingen en wedstrijden in die periode komen op afwezig, ook wat er later nog bijkomt.|Pour des vacances ou une blessure. Tous les entraînements et matchs de cette période passent à absent, y compris ce qui s'ajoute plus tard.|For a holiday or injury. All practices and games in that period are set to absent, including anything added later.
Voor het weekend van {} tot {} heb je nog niet aangegeven of je kan fluiten bij:|Pour le week-end du {} au {}, tu n'as pas encore indiqué si tu peux siffler pour :|For the weekend of {} to {}, you have not said yet whether you can officiate:
Voor het weekend van {} tot {} heeft Basketbal Vlaanderen nog geen twee scheidsrechters aangeduid bij:|Pour le week-end du {} au {}, Basketbal Vlaanderen n'a pas encore désigné deux arbitres pour :|For the weekend of {} to {}, Basketbal Vlaanderen has not assigned two referees yet for:
Voor wat je hier niet zelf kan aanpassen. Je vraag gaat naar de beheerders van de club; je krijgt binnen een maand antwoord.|Pour ce que tu ne peux pas modifier ici toi-même. Ta question va aux gestionnaires du club ; tu reçois une réponse dans le mois.|For what you cannot change here yourself. Your question goes to the club admins; you get an answer within a month.
Voor welke wedstrijden je geselecteerd bent.|Pour quels matchs tu es sélectionné.|Which games you are selected for.
Voor wie|Pour qui|For whom
voor|pour|for
vooraf opgeven staat uit voor deze ploeg|répondre à l'avance est désactivé pour cette équipe|answering in advance is turned off for this team
Voorbij|Passé|Past
Voorkeuren|Préférences|Preferences
voornaam en naam|prénom et nom|first and last name
voornaam|prénom|first name
Voornaam|Prénom|First name
Vorige|Précédent|Previous
Vraag intrekken|Retirer la demande|Withdraw request
Vraag van {}|Question de {}|Question from {}
Vraag, probleem of idee|Question, problème ou idée|Question, problem or idea
Vragen om uit te zetten|Demander la désactivation|Ask to turn off
Vragen wie er komt|Demander qui vient|Ask who is coming
Vragen? Mail naar {}.|Des questions ? Écris à {}.|Questions? Email {}.
Vragen? Neem contact op met {}.|Des questions ? Contacte {}.|Questions? Contact {}.
vrij|libre|free
vrijdag|vendredi|Friday
Vrije locatie|Lieu libre|Other location
Vroeg jij dit niet? Laat het meteen weten aan de club.|Tu n'as pas demandé cela ? Préviens tout de suite le club.|Did you not ask for this? Tell the club straight away.
vul de eerste twee velden in|remplis les deux premiers champs|fill in the first two fields
vul de voornaam, de achternaam en het e-mailadres in|indique le prénom, le nom et l'adresse e-mail|enter the first name, last name and email address
vul in waarover het gaat|indique de quoi il s'agit|enter what it is about
Vul je e-mailadres in. Je krijgt een link én een cijfercode; een wachtwoord is er niet.|Indique ton adresse e-mail. Tu reçois un lien et un code ; il n'y a pas de mot de passe.|Enter your email address. You will get a link and a code; there is no password.
vul je gebruikersnaam en je wachtwoord in|indique ton nom d'utilisateur et ton mot de passe|enter your username and password
vul je naam in|indique ton nom|enter your name
wa|WA|WA
Waar we je gegevens halen|D'où viennent tes données|Where we get your data
Waar: {}|Où : {}|Where: {}
Waar|Où|Where
Waarom we dat mogen|Pourquoi nous pouvons le faire|Why we are allowed to
Waarom: {}|Pourquoi : {}|Why: {}
wacht nog op {}|attend encore {}|still waiting for {}
Wachtwoord bij Basketbal Vlaanderen|Mot de passe chez Basketbal Vlaanderen|Password at Basketbal Vlaanderen
Wanneer je kan fluiten.|Quand tu peux siffler.|When you can officiate.
Wanneer: {}|Quand : {}|When: {}
Was jij dit niet? Laat het meteen weten aan de club.|Ce n'était pas toi ? Préviens tout de suite le club.|Was this not you? Let the club know right away.
Was jij dit niet? Wijzig dan je wachtwoord bij Basketbal Vlaanderen en laat het weten aan de club.|Ce n'était pas toi ? Change ton mot de passe chez Basketbal Vlaanderen et préviens le club.|Was this not you? Change your password at Basketbal Vlaanderen and let the club know.
Was: {}|Avant : {}|Was: {}
Wat bewaren we?|Que conservons-nous ?|What do we keep?
Wat de app je stuurde. Tik een bericht aan om het als gelezen te markeren en, waar dat kan, de volledige tekst te zien.|Ce que l'app t'a envoyé. Touche un message pour le marquer comme lu et, si possible, voir le texte complet.|What the app sent you. Tap a message to mark it as read and, where possible, see the full text.
Wat gebeurde er?|Que s'est-il passé ?|What happened?
Wat is er aan de hand? De begeleiding krijgt dit te zien.|Que se passe-t-il ? Le staff verra ceci.|What is going on? The staff will see this.
Wat is er aan de hand? De beheerders krijgen dit te zien.|Que se passe-t-il ? Les gestionnaires verront ceci.|What is going on? The admins will see this.
Wat je als coach krijgt, volgens je functie en je diploma.|Ce que tu reçois comme coach, selon ta fonction et ton diplôme.|What you receive as a coach, according to your position and diploma.
Wat je als scheidsrechter kreeg.|Ce que tu as reçu comme arbitre.|What you received as a referee.
WAT JE ER DOET|CE QUE TU Y FAIS|WHAT YOU DO THERE
Wat je in de app wijzigde, en wanneer.|Ce que tu as modifié dans l'app, et quand.|What you changed in the app, and when.
Wat je in de club doet, zoals coach of beheerder. Ben je een aanspreekpunt van de club, dan ook hoe leden je bereiken.|Ce que tu fais au club, comme coach ou gestionnaire. Si tu es une personne de contact du club, aussi comment les membres peuvent te joindre.|What you do in the club, such as coach or admin. If you are a contact person for the club, also how members can reach you.
Wat je kiest, wordt meteen bewaard, behalve waar een knop Bewaren staat.|Ce que tu choisis est enregistré tout de suite, sauf là où il y a un bouton Enregistrer.|What you choose is saved right away, except where there is a Save button.
Wat je over de app doorgaf|Ce que tu as signalé sur l'app|What you reported about the app
Wat je uitvinkt, verdwijnt uit je tabbalk. Je mag er wel nog bij; Overzicht blijft altijd staan.|Ce que tu décoches disparaît de ta barre d'onglets. Tu y as toujours accès ; Aperçu reste toujours affiché.|What you untick disappears from your tab bar. You can still access it; Overview always stays.
Wat niet werkt of beter kan volgens jou, met het scherm, je toestel en je rol.|Ce qui ne marche pas ou peut être mieux selon toi, avec l'écran, ton appareil et ton rôle.|What does not work or could be better according to you, with the screen, your device and your role.
Wat we bewaren, waarom, wie het ziet en hoelang|Ce que nous conservons, pourquoi, qui le voit et combien de temps|What we keep, why, who sees it and for how long
Wat we met je gegevens doen, lees je op {}/privacy.html|Ce que nous faisons de tes données, tu le lis sur {}/privacy.html|What we do with your data is explained at {}/privacy.html
Wat werkt er niet? In één zin|Qu'est-ce qui ne marche pas ? En une phrase|What is not working? In one sentence
Wat wil je zien?|Que veux-tu voir ?|What do you want to see?
Wat wilde je doen?|Que voulais-tu faire ?|What did you want to do?
Wat zou je dan kunnen doen?|Que pourrais-tu faire alors ?|What could you do then?
Wat: {}|Quoi : {}|What: {}
wat|quoi|what
We bekijken dit.|Nous examinons cela.|We are looking into this.
We gebruiken je gegevens enkel om de club te laten werken: trainingen, wedstrijden en scheidsrechters.|Nous utilisons tes données uniquement pour faire fonctionner le club : entraînements, matchs et arbitres.|We only use your data to run the club: practices, games and referees.
We verkopen niets, tonen geen reclame en volgen je niet op andere websites.|Nous ne vendons rien, ne montrons pas de publicité et ne te suivons pas sur d'autres sites.|We sell nothing, show no advertising and do not track you on other websites.
We zoeken een oplossing bij onze Youth Officials. Je hoeft nu niets te doen. Is het tegen donderdagavond nog niet gelukt, dan laten we het je weten.|Nous cherchons une solution auprès de nos Youth Officials. Tu n'as rien à faire pour l'instant. Si ce n'est pas réglé jeudi soir, nous te le dirons.|We are looking for a solution among our Youth Officials. You do not need to do anything now. If it has not worked out by Thursday evening, we will let you know.
Wedstrijd gewijzigd: {}, {}|Match modifié : {}, {}|Game changed: {}, {}
Wedstrijd verplaatst: {}, nu {}|Match déplacé : {}, maintenant {}|Game moved: {}, now {}
wedstrijd|match|game
Wedstrijd|Match|Game
wedstrijdblad ↗|feuille de match ↗|game sheet ↗
Wedstrijden ({})|Matchs ({})|Games ({})
Wedstrijden laten doorgaan.|Permettre aux matchs d'avoir lieu.|Making games possible.
Wedstrijden van deze ploeg|Matchs de cette équipe|Games of this team
Wedstrijden|Matchs|Games
Week|Semaine|Week
Weekdag|Jour de la semaine|Day of the week
Weer ook naar de ouders sturen|Envoyer à nouveau aussi aux parents|Send to the parents again too
Weergave|Affichage|View
Wegklikken|Masquer|Dismiss
Welke andere ploegen je volgt.|Quelles autres équipes tu suis.|Which other teams you follow.
Welke ploegen|Quelles équipes|Which teams
Welke wedstrijden je fluit.|Quels matchs tu siffles.|Which games you officiate.
Welkom bij TeamAssist|Bienvenue dans TeamAssist|Welcome to TeamAssist
Weten voor hoeveel mensen we iets organiseren.|Savoir pour combien de personnes nous organisons quelque chose.|Knowing how many people we are organising something for.
Weten wie lid is en je kunnen bereiken.|Savoir qui est membre et pouvoir te joindre.|Knowing who is a member and being able to reach you.
Wie afwezig meldde, komt op afwezig. Wat je al aantikte, blijft staan.|Ceux qui se sont excusés sont mis absents. Ce que tu as déjà coché reste.|Those who said they can't come are set to absent. What you already ticked stays.
Wie de activiteit maakte, de begeleiding van je ploeg en de beheerders.|La personne qui a créé l'activité, le staff de ton équipe et les gestionnaires.|Whoever created the event, your team's staff and the admins.
Wie de techniek van de app opvolgt, zonder je naam.|La personne qui suit la technique de l'app, sans ton nom.|Whoever looks after the technical side of the app, without your name.
Wie deze link heeft, ziet waar en wanneer jullie trainen en spelen. Geef hem niet door. Is dat toch gebeurd, maak dan een nieuwe.|Quiconque a ce lien voit où et quand vous vous entraînez et jouez. Ne le transmets pas. Si c'est arrivé quand même, crée un nouveau lien.|Anyone with this link sees where and when you practise and play. Do not pass it on. If that did happen, create a new one.
Wie is verantwoordelijk|Qui est responsable|Who is responsible
Wie je bent|Qui tu es|Who you are
Wie je toevoegt, ziet de agenda van je kind en kan in zijn naam antwoorden. De club kijkt het eerst na.|La personne que tu ajoutes voit l'agenda de ton enfant et peut répondre en son nom. Le club vérifie d'abord.|The person you add sees your child's calendar and can answer on their behalf. The club checks it first.
Wie komt er?|Qui vient ?|Who is coming?
Wie ons helpt|Qui nous aide|Who helps us
Wie ouder is van wie, en de toestemming om mee te lezen.|Qui est parent de qui, et l'autorisation de lire aussi les messages.|Who is whose parent, and the permission to read along.
Wie ziet het: {}|Qui le voit : {}|Who sees it: {}
Wie|Qui|Who
Wij werken met een selectie voor wedstrijden|Nous travaillons avec une sélection pour les matchs|We work with a selection for games
Wijzigen|Modifier|Change
Wijzigingen reglement 2026|Modifications du règlement 2026|Rule changes 2026
Wissen we je in de app, dan wist ze ook dat account.|Si nous t'effaçons dans l'app, elle efface aussi ce compte.|If we erase you in the app, it also erases that account.
Wissen|Effacer|Delete
woensdag|mercredi|Wednesday
Wordt:|Devient :|Becomes:
Youth Official Plus|Youth Official Plus|Youth Official Plus
Youth Official|Youth Official|Youth Official
zaal niet beschikbaar|salle non disponible|venue not available
zaal|salle|venue
Zaal|Salle|Venue
Zaalbeheer|Gestion des salles|Venue admin
Zaal Admin|Admin salles|Hall Admin
zaterdag|samedi|Saturday
Zeg in de app of je komt.|Dis dans l'app si tu viens.|Say in the app whether you are coming.
Zeg in de app, bij Mijn agenda, of je komt.|Dis dans l'app, sous Mon agenda, si tu viens.|Say in the app, under My calendar, whether you are coming.
zeg je bij welke wedstrijden je kan helpen. Ben je aangeduid, dan staat het in je agenda en krijg je bericht.|tu dis pour quels matchs tu peux aider. Si tu es désigné, c'est dans ton agenda et tu reçois un message.|you say which games you can help with. If you are assigned, it is in your calendar and you get a message.
zelf toegevoegd|ajouté soi-même|added by yourself
Zet de app op je beginscherm|Mets l'app sur ton écran d'accueil|Put the app on your home screen
ZET DE APP OP JE TELEFOON|METS L'APP SUR TON TÉLÉPHONE|PUT THE APP ON YOUR PHONE
Zet je beschikbaar in de app als je kan.|Indique dans l'app que tu es disponible si tu peux.|Mark yourself as available in the app if you can.
Zet je beschikbaarheid in de app, ook als het nee is — dan weet de beheerder waar hij aan toe is.|Indique ta disponibilité dans l'app, même si c'est non — le gestionnaire sait alors à quoi s'en tenir.|Enter your availability in the app, even if the answer is no — then the admin knows where they stand.
Zet je meldingen aan, dan gaan die via de maker van je toestel of browser, zoals Apple, Google of Mozilla. De inhoud is versleuteld.|Si tu actives les notifications, elles passent par le fabricant de ton appareil ou navigateur, comme Apple, Google ou Mozilla. Le contenu est chiffré.|If you turn on notifications, they go through the maker of your device or browser, such as Apple, Google or Mozilla. The content is encrypted.
Zet op beginscherm|Sur l'écran d'accueil|Add to Home Screen
ziek|malade|ill
Ziek|Malade|Ill
Ziek of gekwetst|Malade ou blessé|Ill or injured
Zo herkent de app je bij wedstrijden die de bond je geeft. Laat leeg als je naam klopt. Een andere naam werkt pas na de volgende nacht.|Ainsi l'app te reconnaît aux matchs que la fédération te donne. Laisse vide si ton nom est correct. Un autre nom ne fonctionne qu'après la nuit suivante.|This is how the app recognises you at games the federation gives you. Leave empty if your name is right. A different name only works after the next night.
zondag|dimanche|Sunday
zonder eigen e-mailadres gaan de berichten altijd naar de ouders|sans adresse e-mail propre, les messages vont toujours aux parents|without an email address of their own, the messages always go to the parents
Zonder toestemming kunnen er geen meldingen komen.|Sans autorisation, aucune notification ne peut arriver.|Without permission no notifications can come through.
Dit scherm kon niet laden. Kijk je verbinding na en tik er opnieuw op.|Cet écran n'a pas pu se charger. Vérifie ta connexion et touche-le à nouveau.|This screen could not load. Check your connection and tap it again.
Ouder|Parent|Parent
Lid|Membre|Member
dat bestand is te groot|ce fichier est trop volumineux|that file is too large
Melden|Signaler|Report
Gaat niet door|Annuler|Cancel it
Ik doe het|Je m'en charge|I'll do it
Nieuwe link|Nouveau lien|New link
Tonen:|Afficher :|Show:
zonder antwoord —|sans réponse —|without an answer —
zonder antwoord|sans réponse|without an answer
te fluiten: kan je? —|à siffler : tu peux ? —|to officiate: can you? —
te fluiten: kan {}? —|à siffler : {} peut ? —|to officiate: can {}? —
Wat je aan je ploeg schreef|Ce que tu as écrit à ton équipe|What you wrote to your team
Ploeg van volgend seizoen|Équipe de la saison prochaine|Next season's team
De beheerders en de coördinatoren. Eens bekendgemaakt ook jij en je ouders.|Les administrateurs et les coordinateurs. Une fois annoncée, toi et tes parents aussi.|The administrators and coordinators. Once announced, you and your parents too.
De begeleiding van de ploeg. Een nota ook de spelers en hun ouders.|L'encadrement de l'équipe. Une note, aussi les joueurs et leurs parents.|The team staff. A note, also the players and their parents.
Tot {} na dat seizoen.|Jusqu'au {} après cette saison.|Until {} after that season.
Berichten en nota's die je als begeleider schreef.|Les messages et notes que tu as écrits comme encadrant.|Messages and notes you wrote as team staff.
Ze nalezen en opnieuw gebruiken.|Les relire et les réutiliser.|Rereading and reusing them.
In welke ploeg je volgend seizoen zou spelen.|Dans quelle équipe tu jouerais la saison prochaine.|Which team you would play in next season.
Het nieuwe seizoen voorbereiden.|Préparer la nouvelle saison.|Preparing the new season.
Dit staat niet meer in je agenda.|Ceci n'est plus dans votre agenda.|This is no longer in your calendar.
Nota:|Note :|Note:
Nota wijzigen|Modifier la note|Edit note
Nota toevoegen|Ajouter une note|Add note
Toon in mijn agenda|Voir dans mon agenda|Show in my calendar
Wie op de mail antwoordt, schrijft naar jou: {}. De ploeg ziet dat adres dus.|Une réponse à l'e-mail vous parvient à {}. L'équipe voit donc cette adresse.|Replies to the email go to you at {}. The team will therefore see that address.
Verstuurd dit seizoen|Envoyés cette saison|Sent this season
Opnieuw gebruiken|Réutiliser|Use again
Verstuurd met TeamAssist aan {}. Een antwoord op deze mail gaat naar {}.|Envoyé avec TeamAssist à {}. Une réponse à cet e-mail parvient à {}.|Sent with TeamAssist to {}. A reply to this email goes to {}.
Wie is er wanneer weg?|Qui est absent et quand ?|Who is away and when?
Er|Là|Here
Laat|Tard|Late
Tegelijk met|En même temps que|At the same time as
Alle wedstrijden van dit seizoen|Tous les matchs de cette saison|All games of this season
Er zijn nog geen wedstrijden bekend.|Aucun match n'est encore connu.|No games are known yet.
Al enkele keren niet gezien, zonder bericht:|Pas vu depuis plusieurs fois, sans nouvelles :|Not seen for several sessions, without word:
{}. Vraag eens hoe het gaat.|{}. Demandez comment ça va.|{}. Ask how things are going.
{} ({} keer na elkaar)|{} ({} fois de suite)|{} ({} times in a row)
Niemand meldde zich af voor de komende weken.|Personne ne s'est désinscrit pour les prochaines semaines.|Nobody has reported an absence for the coming weeks.
Volzet|Complet|Full
Nog {} van {} plaatsen vrij|Encore {} places libres sur {}|{} of {} places left
Inschrijven kan tot en met {}|Inscription possible jusqu'au {} inclus|Sign-up is open until {}
Inschrijven kan niet meer|Les inscriptions sont closes|Sign-up is closed
Prijs: {}|Prix : {}|Price: {}
Prijs:|Prix :|Price:
Wachtlijst, nummer {}|Liste d'attente, numéro {}|Waiting list, number {}
Ingeschreven|Inscrit|Signed up
Uitschrijven|Se désinscrire|Cancel sign-up
Inschrijven|S'inscrire|Sign up
Wachtlijst|Liste d'attente|Waiting list
Ik kom niet|Je ne viens pas|I'm not coming
Van de wachtlijst voor {} gaan?|Quitter la liste d'attente pour {} ?|Leave the waiting list for {}?
Uitschrijven voor {}? Je plaats gaat naar de volgende op de wachtlijst.|Se désinscrire de {} ? Ta place ira au suivant sur la liste d'attente.|Cancel your sign-up for {}? Your place goes to the next person on the waiting list.
Je schrijft je in voor {}. Prijs: {}. Betalen gebeurt niet in de app.|Tu t'inscris à {}. Prix : {}. Le paiement ne se fait pas dans l'app.|You are signing up for {}. Price: {}. Payment does not happen in the app.
Je schrijft {} in voor {}. Prijs: {}. Betalen gebeurt niet in de app.|Tu inscris {} à {}. Prix : {}. Le paiement ne se fait pas dans l'app.|You are signing up {} for {}. Price: {}. Payment does not happen in the app.
Je bent uitgeschreven.|Tu es désinscrit.|Your sign-up is cancelled.
Je bent ingeschreven.|Tu es inscrit.|You are signed up.
Alle plaatsen zijn weg. Je staat op de wachtlijst, nummer {}. Komt er een plaats vrij, dan krijg je een bericht.|Toutes les places sont prises. Tu es sur la liste d'attente, numéro {}. Si une place se libère, tu recevras un message.|All places are taken. You are number {} on the waiting list. If a place opens up, you will get a message.
Dat lukte niet: geen verbinding.|Ça n'a pas marché : pas de connexion.|That didn't work: no connection.
inschrijven kan niet meer|les inscriptions sont closes|sign-up is closed
inschrijven doe je apart|l'inscription se fait séparément|sign up for this separately
Je hebt een plaats: {}, {}|Tu as une place : {}, {}|You have a place: {}, {}
Je staat op de wachtlijst: {}, {}|Tu es sur la liste d'attente : {}, {}|You are on the waiting list: {}, {}
Je hebt een plaats: {}, {} om {}|Tu as une place : {}, {} à {}|You have a place: {}, {} at {}
Je staat op de wachtlijst: {}, {} om {}|Tu es sur la liste d'attente : {}, {} à {}|You are on the waiting list: {}, {} at {}
Er is een plaats vrijgekomen voor {} op {}. Je staat niet meer op de wachtlijst.|Une place s'est libérée pour {} le {}. Tu n'es plus sur la liste d'attente.|A place has opened up for {} on {}. You are no longer on the waiting list.
Kan je niet meer? Zeg het dan in de app, bij Mijn agenda. Dan gaat de plaats naar de volgende.|Tu ne peux plus ? Dis-le dans l'app, sous Mon agenda. La place ira alors au suivant.|Can't make it any more? Say so in the app, under My calendar. The place then goes to the next person.
Voor {} op {} zijn er minder plaatsen dan eerst. Je staat nu op de wachtlijst. Komt er een plaats vrij, dan krijg je een bericht.|Pour {} le {}, il y a moins de places qu'avant. Tu es maintenant sur la liste d'attente. Si une place se libère, tu recevras un message.|There are fewer places than before for {} on {}. You are now on the waiting list. If a place opens up, you will get a message.
Plaatsen: {}|Places : {}|Places: {}
Inschrijven: tot en met {}|Inscription : jusqu'au {} inclus|Sign-up: until {}
Prijs: {} (betalen gebeurt niet in de app)|Prix : {} (le paiement ne se fait pas dans l'app)|Price: {} (payment does not happen in the app)
Inschrijven doe je in de app, bij Mijn agenda.|L'inscription se fait dans l'app, sous Mon agenda.|Sign up in the app, under My calendar.
Volgend seizoen ({})|La saison prochaine ({})|Next season ({})
Je speelt bij|Tu joues en|You play for
speelt bij|joue en|plays for
Ploeg voor volgend seizoen: {}|Équipe pour la saison prochaine : {}|Team for next season: {}
Andere ploeg voor volgend seizoen: {}|Autre équipe pour la saison prochaine : {}|Different team for next season: {}
De ploegen voor {} zijn bekend. {} speelt dan bij {}.|Les équipes pour {} sont connues. {} jouera en {}.|The teams for {} are known. {} will play for {}.
De indeling voor {} is gewijzigd. {} speelt dan bij {}.|La répartition pour {} a changé. {} jouera en {}.|The teams for {} have changed. {} will play for {}.
Vragen? Neem contact op met de club.|Des questions ? Contacte le club.|Questions? Contact the club.
{} speelt volgend seizoen bij {}|{} jouera en {} la saison prochaine|{} plays for {} next season
Basketbal Vlaanderen aanvaardde dit account niet meer op {}. Lukt het aanmelden op hun website wel, klik dan op Opnieuw testen. Vul anders je wachtwoord opnieuw in.|Basketbal Vlaanderen n'acceptait plus ce compte le {}. Si la connexion fonctionne sur leur site, clique sur Tester à nouveau. Sinon, indique à nouveau ton mot de passe.|Basketbal Vlaanderen no longer accepted this account on {}. If signing in works on their website, click Test again. Otherwise, enter your password again.
Verloop|Déroulement|Play-by-play
Het verloop van een gespeelde wedstrijd zien? Vul bij Mijn gegevens je account van Basketbal Vlaanderen in. Het is niet verplicht.|Tu veux voir le déroulement d'un match joué ? Indique ton compte Basketbal Vlaanderen dans Mes données. Ce n'est pas obligatoire.|Want to see the play-by-play of a game? Enter your Basketbal Vlaanderen account in My details. It is optional.
Basketbal Vlaanderen aanvaardde je account niet meer, dus het wedstrijdverloop is er even niet. Zet het recht bij Mijn gegevens.|Basketbal Vlaanderen n'acceptait plus ton compte, le déroulement des matchs n'est donc pas disponible pour l'instant. Corrige-le dans Mes données.|Basketbal Vlaanderen no longer accepted your account, so the play-by-play is not available for now. Fix it in My details.
Verlenging {}|Prolongation {}|Overtime {}
persoonlijke fout|faute personnelle|personal foul
technische fout|faute technique|technical foul
onsportieve fout|faute antisportive|unsportsmanlike foul
fout|faute|foul
1 vrije worp|1 lancer franc|1 free throw
{} vrije worpen|{} lancers francs|{} free throws
onbekend|inconnu|unknown
Punten|Points|Points
Fouten|Fautes|Fouls
Totaal|Total|Total
Tegenstander|Adversaire|Opponent
Fouten {}|Fautes {}|Fouls {}
Van deze wedstrijd heeft Basketbal Vlaanderen geen verloop.|Basketbal Vlaanderen n'a pas de déroulement pour ce match.|Basketbal Vlaanderen has no play-by-play for this game.
Dit verloop komt uit op {}. De officiële uitslag is {}.|Ce déroulement donne {}. Le résultat officiel est {}.|This play-by-play adds up to {}. The official result is {}.
Ophalen bij Basketbal Vlaanderen. Dat kan enkele seconden duren.|Demande à Basketbal Vlaanderen. Cela peut prendre quelques secondes.|Requesting from Basketbal Vlaanderen. This can take a few seconds.
Basketbal Vlaanderen aanvaardt de gebruikersnaam of het wachtwoord niet meer. Vul je account opnieuw in.|Basketbal Vlaanderen n'accepte plus le nom d'utilisateur ou le mot de passe. Indique à nouveau ton compte.|Basketbal Vlaanderen no longer accepts the username or the password. Enter your account again.
Basketbal Vlaanderen laat je account nu niet toe. Meld je eerst aan op hun website, en klik daarna op Opnieuw testen.|Basketbal Vlaanderen n'autorise pas ton compte pour l'instant. Connecte-toi d'abord sur leur site, puis clique sur Tester à nouveau.|Basketbal Vlaanderen does not allow your account right now. First sign in on their website, then click Test again.
Basketbal Vlaanderen vraagt nog iets, zoals nieuwe voorwaarden. Meld je eerst aan op hun website, en klik daarna op Opnieuw testen.|Basketbal Vlaanderen demande encore quelque chose, comme de nouvelles conditions. Connecte-toi d'abord sur leur site, puis clique sur Tester à nouveau.|Basketbal Vlaanderen asks for something else, such as new terms. First sign in on their website, then click Test again.
je bewaarde account is niet meer te lezen. Vul het opnieuw in bij Mijn gegevens|ton compte conservé n'est plus lisible. Indique-le à nouveau dans Mes données|your stored account can no longer be read. Enter it again in My details
dat is genoeg voor vandaag, zodat de bond je account niet afsluit. Probeer het morgen opnieuw|c'est assez pour aujourd'hui, pour que la fédération ne bloque pas ton compte. Réessaie demain|that is enough for today, so the federation does not lock your account. Try again tomorrow
Je account van Basketbal Vlaanderen werkt niet meer|Ton compte Basketbal Vlaanderen ne fonctionne plus|Your Basketbal Vlaanderen account no longer works
Je account van Basketbal Vlaanderen werkt niet meer. Kijk bij Mijn gegevens.|Ton compte Basketbal Vlaanderen ne fonctionne plus. Regarde dans Mes données.|Your Basketbal Vlaanderen account no longer works. Check My details.
Dat doe je in TeamAssist bij Mijn gegevens, onder je naam. Tot dan probeert TeamAssist het niet meer, zodat de bond je account niet afsluit. De rest van de app werkt gewoon verder.|Tu le fais dans TeamAssist, dans Mes données, sous ton nom. D'ici là, TeamAssist n'essaie plus, pour que la fédération ne bloque pas ton compte. Le reste de l'app continue de fonctionner.|You do that in TeamAssist in My details, under your name. Until then TeamAssist will not try again, so the federation does not lock your account. The rest of the app keeps working.
je account van Basketbal Vlaanderen is daar niet gekoppeld aan een lidnummer. Dat regel je op hun website|ton compte Basketbal Vlaanderen n'y est pas lié à un numéro de membre. Cela se règle sur leur site|your Basketbal Vlaanderen account is not linked to a member number there. You arrange that on their website
het opvragen bij Basketbal Vlaanderen werkt nu niet zoals verwacht. De beheerder kan het zien in het logboek|la demande à Basketbal Vlaanderen ne fonctionne pas comme prévu pour l'instant. L'administrateur peut le voir dans le journal|requesting from Basketbal Vlaanderen does not work as expected right now. The administrator can see it in the log
team of wedstrijd ontbreekt|équipe ou match manquant|team or game missing
die wedstrijd is er niet bij deze ploeg|ce match n'existe pas pour cette équipe|that game does not exist for this team
van deze wedstrijd is er geen verloop|il n'y a pas de déroulement pour ce match|there is no play-by-play for this game
vul eerst je account van Basketbal Vlaanderen in bij Mijn gegevens|indique d'abord ton compte Basketbal Vlaanderen dans Mes données|first enter your Basketbal Vlaanderen account in My details
Basketbal Vlaanderen aanvaardde je account niet meer. Zet het eerst recht bij Mijn gegevens|Basketbal Vlaanderen n'acceptait plus ton compte. Corrige-le d'abord dans Mes données|Basketbal Vlaanderen no longer accepted your account. Fix it first in My details
Basketbal Vlaanderen toont dit verslag niet aan jouw account: het is bij de bond niet aangesloten bij deze club|Basketbal Vlaanderen ne montre pas ce rapport à ton compte : il n'est pas affilié à ce club auprès de la fédération|Basketbal Vlaanderen does not show this report to your account: it is not affiliated with this club at the federation
Wie niet scoorde en geen fout maakte, staat er niet bij. Van de tegenstander tonen we enkel rugnummers. Een groene streep is iets van de eigen ploeg.|Qui n'a pas marqué ni commis de faute n'est pas repris. De l'adversaire, nous ne montrons que les numéros. Un trait vert concerne ta propre équipe.|Anyone who did not score or foul is not listed. For the opponent we only show shirt numbers. A green line marks your own team.
Mag de club foto's gebruiken op de site, op sociale media en in het clubblad? Kies je niets, dan geldt dat niet als ja. Je kan dit altijd wijzigen.|Le club peut-il utiliser des photos sur le site, sur les réseaux sociaux et dans le journal du club ? Si tu ne choisis rien, cela ne vaut pas comme un oui. Tu peux toujours changer d'avis.|May the club use photos on the website, on social media and in the club magazine? If you choose nothing, that does not count as yes. You can always change this.
Dit vragen we op dit toestel maar één keer. Overslaan mag: je vindt het later terug bij Mijn gegevens en Mijn voorkeuren.|Nous ne le demandons qu'une seule fois sur cet appareil. Tu peux passer : tu le retrouveras plus tard dans Mes données et Mes préférences.|We ask this only once on this device. You can skip it: you will find it later in My details and My preferences.
Nog even aanvullen|Encore à compléter|A few things to add
Waarom zou je het wel doen? Basketbal Vlaanderen toont het verloop van jeugdwedstrijden enkel aan wie daar aangemeld is. Met jouw account vraagt TeamAssist dat in jouw naam op. Je ziet dan bij een gespeelde wedstrijd van je ploeg de knop Verloop: de score per periode, wie scoorde en de fouten. Voor de senioren heb je geen account nodig.|Pourquoi le faire quand même ? Basketbal Vlaanderen ne montre le déroulement des matchs de jeunes qu'aux personnes connectées. Avec ton compte, TeamAssist le demande en ton nom. Pour un match joué de ton équipe, tu vois alors le bouton Déroulement : le score par période, qui a marqué et les fautes. Pour les seniors, tu n'as pas besoin de compte.|Why would you? Basketbal Vlaanderen only shows the play-by-play of youth games to people who are signed in there. With your account, TeamAssist requests it on your behalf. For a played game of your team you then see the Play-by-play button: the score per period, who scored and the fouls. For the senior teams you do not need an account.
Dan zie je meteen dat een training verplaatst is of dat je nog moet antwoorden. Je krijgt je mails ook nog.|Tu vois alors tout de suite qu'un entraînement est déplacé ou que tu dois encore répondre. Tu reçois toujours tes e-mails aussi.|You then see right away that a training session has moved or that you still need to answer. You still get your emails too.
Van jezelf|De toi-même|Of yourself
Voor de begeleiding van je ploeg (of die van je kind) en de beheerders, als er dringend iets is. Andere leden zien het niet, tenzij je dat zelf aanzet.|Pour l'encadrement de ton équipe (ou de celle de ton enfant) et les administrateurs, en cas d'urgence. Les autres membres ne le voient pas, sauf si tu l'actives toi-même.|For the staff of your team (or your child's team) and the administrators, if something is urgent. Other members do not see it unless you turn that on yourself.
Gelukt: de meldingen staan aan op dit toestel.|Réussi : les notifications sont activées sur cet appareil.|Done: notifications are on for this device.
Vul je e-mailadres in. Je krijgt een mail met een code. Een wachtwoord is er niet.|Indique ton adresse e-mail. Tu reçois un e-mail avec un code. Il n'y a pas de mot de passe.|Enter your email address. You will get an email with a code. There is no password.
Stuur me een code|Envoie-moi un code|Send me a code
Kent de club|Si le club connaît|If the club knows
, dan is er een mail met een code onderweg. Dat kan een minuut duren.|, un e-mail avec un code est en route. Cela peut prendre une minute.|, an email with a code is on its way. That can take a minute.
Tik niet op de link in die mail.|Ne touche pas le lien dans cet e-mail.|Do not tap the link in that email.
Die opent Safari in plaats van deze app, en daarna werkt de code niet meer. Typ de code hieronder.|Il ouvre Safari au lieu de cette app, et le code ne fonctionne plus ensuite. Tape le code ci-dessous.|It opens Safari instead of this app, and after that the code no longer works. Type the code below.
Typ de code hieronder, of klik op de link in de mail.|Tape le code ci-dessous, ou clique sur le lien dans l'e-mail.|Type the code below, or click the link in the email.
Kreeg je meer dan één mail? Enkel de code uit de laatste werkt. Een code blijft een uur geldig.|Tu as reçu plusieurs e-mails ? Seul le code du dernier fonctionne. Un code reste valable une heure.|Did you get more than one email? Only the code from the last one works. A code stays valid for an hour.
kan over {} seconden|possible dans {} secondes|possible in {} seconds
Je vroeg er al veel. Een nieuwe kan over {} minuten.|Tu en as déjà demandé beaucoup. Un nouveau dans {} minutes.|You already asked for a lot of them. A new one in {} minutes.
Dat waren te veel pogingen na elkaar. Wacht een minuut en probeer het dan opnieuw.|Trop d'essais à la suite. Attends une minute et réessaie.|Too many attempts in a row. Wait a minute and try again.
Er kwam geen antwoord. Kijk of je internet hebt en probeer het opnieuw.|Pas de réponse. Vérifie ta connexion internet et réessaie.|There was no answer. Check your internet connection and try again.
Bezig met versturen …|Envoi en cours …|Sending …
Bezig met aanmelden …|Connexion en cours …|Signing in …
Versturen lukte niet. Probeer het straks opnieuw.|L'envoi n'a pas fonctionné. Réessaie plus tard.|Sending did not work. Try again later.
Nieuwe mail gevraagd. De code uit een vorige mail werkt niet meer.|Nouvel e-mail demandé. Le code d'un e-mail précédent ne fonctionne plus.|New email requested. The code from an earlier email no longer works.
Die code klopt niet, of ze is niet meer geldig. Neem de code uit de laatste mail, of vraag een nieuwe mail.|Ce code n'est pas correct, ou il n'est plus valable. Prends le code du dernier e-mail, ou demande un nouvel e-mail.|That code is not correct, or it is no longer valid. Use the code from the last email, or ask for a new one.
die activiteit is al voorbij|cette activité est déjà passée|that activity is already over
Eerder gebruikt op dit toestel|Déjà utilisé sur cet appareil|Used before on this device
Vergeet {}|Oublier {}|Forget {}
probeer het straks opnieuw|réessaie plus tard|try again later
Er is een nieuwe versie van de app.|Il y a une nouvelle version de l'app.|There is a new version of the app.
Nu openen|Ouvrir maintenant|Open now
Je hebt meldingen voor TeamAssist geblokkeerd. Zet ze terug aan op je iPhone bij Instellingen, Meldingen, TeamAssist, en kom dan hier terug.|Tu as bloqué les notifications de TeamAssist. Réactive-les sur ton iPhone dans Réglages, Notifications, TeamAssist, puis reviens ici.|You blocked notifications for TeamAssist. Turn them back on on your iPhone in Settings, Notifications, TeamAssist, and then come back here.
Niet gelukt: de meldingen staan nog uit. Het liep mis bij {}: {}. Sluit de app helemaal, open ze opnieuw en probeer het nog eens. De beheerder ziet dit in het logboek.|Échec : les notifications sont toujours désactivées. Problème lors de : {} : {}. Ferme complètement l'app, rouvre-la et réessaie. Le gestionnaire voit ceci dans le journal.|Failed: notifications are still off. It went wrong at {}: {}. Close the app completely, open it again and try once more. The admin sees this in the log.
is je code voor TeamAssist|est ton code pour TeamAssist|is your code for TeamAssist
Dit is je code om je aan te melden bij TeamAssist:|Voici ton code pour te connecter à TeamAssist :|This is your code to sign in to TeamAssist:
Typ ze in de app of op de pagina waar je ze vroeg. Of tik hier:|Tape-le dans l'app ou sur la page où tu l'as demandé. Ou touche ici :|Type it in the app or on the page where you asked for it. Or tap here:
Met deze code bevestig je je nieuwe e-mailadres bij TeamAssist:|Avec ce code, tu confirmes ta nouvelle adresse e-mail chez TeamAssist :|Use this code to confirm your new email address with TeamAssist:
Ze werkt een half uur, en één keer.|Il fonctionne pendant une demi-heure, et une seule fois.|It works for half an hour, and only once.
Vroeg je dit niet zelf? Dan hoef je niets te doen. Geef de code aan niemand door, ook niet aan iemand van de club.|Tu n'as rien demandé ? Alors tu n'as rien à faire. Ne donne le code à personne, même pas à quelqu'un du club.|Did you not ask for this? Then you do not need to do anything. Do not share the code with anyone, not even someone from the club.
Aanmelden: {}|Se connecter : {}|Sign in: {}
Wil je je hier aanmelden als|Veux-tu te connecter ici en tant que|Do you want to sign in here as
Vroeg je deze mail in de app op je beginscherm? Typ dan daar de code uit de mail. Vroeg je hem niet zelf, meld je dan niet aan.|Tu as demandé ce mail dans l'app sur ton écran d'accueil ? Tape alors le code du mail dans l'app. Tu ne l'as pas demandé toi-même ? Alors ne te connecte pas.|Did you ask for this email in the app on your home screen? Then type the code from the email there. If you did not ask for it yourself, do not sign in.
Hier aanmelden|Se connecter ici|Sign in here
Niet aanmelden|Ne pas se connecter|Do not sign in
Zet de app eerst op je beginscherm.|Ajoute d'abord l'app à ton écran d'accueil.|Add the app to your home screen first.
Enkel zo krijg je op een iPhone of iPad meldingen. Meld je daarna in de app zelf aan, want die deelt niets met Safari.|Sur un iPhone ou un iPad, c'est la seule façon de recevoir des notifications. Connecte-toi ensuite dans l'app même, car elle ne partage rien avec Safari.|On an iPhone or iPad this is the only way to get notifications. Then sign in inside the app itself, because it shares nothing with Safari.
. Staat dat er niet, open deze pagina dan eerst in Safari zelf.|. Tu ne le vois pas ? Ouvre d'abord cette page dans Safari même.|. If it is not there, open this page in Safari itself first.
Open TeamAssist via het icoon en meld je daar aan.|Ouvre TeamAssist via l'icône et connecte-toi là.|Open TeamAssist from its icon and sign in there.
Staat ze er al, open ze dan via het icoon. Liever gewoon hier? Dat kan ook.|Elle y est déjà ? Ouvre-la via l'icône. Tu préfères rester ici ? C'est possible aussi.|Already there? Open it from its icon. Prefer to stay here? That works too.
Open deze pagina liever in Safari.|Ouvre plutôt cette page dans Safari.|Better open this page in Safari.
Daar zet je de app op je beginscherm, en enkel zo krijg je op een iPhone of iPad meldingen.|Là, tu peux ajouter l'app à ton écran d'accueil. Sur un iPhone ou un iPad, c'est la seule façon de recevoir des notifications.|There you can add the app to your home screen. On an iPhone or iPad that is the only way to get notifications.
Open deze pagina liever in Chrome.|Ouvre plutôt cette page dans Chrome.|Better open this page in Chrome.
In dit venster blijf je misschien niet aangemeld.|Dans cette fenêtre, tu ne resteras peut-être pas connecté.|In this window you may not stay signed in.
Adres kopiëren|Copier l'adresse|Copy address
Typ de code hieronder.|Tape le code ci-dessous.|Type the code below.
De link in die mail opent Safari, en niet deze app.|Le lien dans ce mail ouvre Safari, et pas cette app.|The link in that email opens Safari, not this app.
Een code werkt een half uur, en enkel op het toestel waar je ze vroeg.|Un code fonctionne pendant une demi-heure, et seulement sur l'appareil où tu l'as demandé.|A code works for half an hour, and only on the device where you asked for it.
Deze link werkt niet meer. Vraag een nieuwe mail.|Ce lien ne fonctionne plus. Demande un nouveau mail.|This link no longer works. Ask for a new email.
De app antwoordt even niet. Je blijft aangemeld; probeer het straks opnieuw.|L'app ne répond pas pour le moment. Tu restes connecté ; réessaie plus tard.|The app is not responding right now. You stay signed in; try again later.
Er is een mail met een code onderweg naar {}. Typ de code hierboven.|Un mail avec un code est en route vers {}. Tape le code ci-dessus.|An email with a code is on its way to {}. Type the code above.
dat kan enkel vanuit de app zelf|c'est seulement possible depuis l'app même|that is only possible from the app itself
Waar je aangemeld bent|Où tu es connecté|Where you are signed in
Tot je afmeldt, of tot je er meer dan een jaar niet langskomt. Een code een half uur.|Jusqu'à ce que tu te déconnectes, ou si tu n'y passes pas pendant plus d'un an. Un code, une demi-heure.|Until you sign out, or until you do not come by for more than a year. A code for half an hour.
Op welke toestellen je aangemeld bent, en wanneer je de app daar laatst gebruikte.|Sur quels appareils tu es connecté, et quand tu y as utilisé l'app pour la dernière fois.|On which devices you are signed in, and when you last used the app there.
Je aangemeld houden, en je laten nakijken of het jouw toestellen zijn.|Te garder connecté, et te laisser vérifier que ce sont bien tes appareils.|Keeping you signed in, and letting you check that these are your devices.
Supabase: daar liep het aanmelden vroeger. Er staat enkel nog je e-mailadres en wanneer je je aanmeldde, tot we dat project sluiten.|Supabase : la connexion passait par là avant. Il n'y reste que ton adresse e-mail et quand tu t'es connecté, jusqu'à ce que nous fermions ce projet.|Supabase: signing in used to go through there. Only your email address and when you signed in are still there, until we close that project.
Resend: het versturen van mails, ook die met je aanmeldcode.|Resend : l'envoi des mails, y compris celui avec ton code de connexion.|Resend: sending emails, including the one with your sign-in code.
Is dat adres bij ons bekend, dan is er een code onderweg.|Si nous connaissons cette adresse, un code est en route.|If we know that address, a code is on its way.
die code klopt niet, of ze is niet meer geldig|ce code n'est pas correct, ou il n'est plus valable|that code is not right, or it is no longer valid
die code of link is niet meer geldig|ce code ou ce lien n'est plus valable|that code or link is no longer valid
Waar ben je aangemeld?|Où es-tu connecté ?|Where are you signed in?
Ben je een toestel kwijt, of was het niet van jou? Meld het hier af. Zie je iets wat je niet kent, meld het dan ook af en laat het weten aan de club.|Tu as perdu un appareil, ou il n'était pas à toi ? Déconnecte-le ici. Tu vois quelque chose que tu ne connais pas ? Déconnecte-le aussi et préviens le club.|Lost a device, or was it not yours? Sign it out here. If you see something you do not recognise, sign it out as well and let the club know.
Onbekend toestel|Appareil inconnu|Unknown device
onbekend toestel|appareil inconnu|unknown device
(dit toestel)|(cet appareil)|(this device)
Aangemeld op {}|Connecté le {}|Signed in on {}
Laatst gebruikt op {}|Dernière utilisation : {}|Last used on {}
Krijgt meldingen|Reçoit des notifications|Gets notifications
Overal elders afmelden|Déconnecter partout ailleurs|Sign out everywhere else
Dit toestel afmelden? Wie de app daar opent, moet zich opnieuw aanmelden. De meldingen stoppen er ook.|Déconnecter cet appareil ? Pour y ouvrir l'app, il faudra se reconnecter. Les notifications s'y arrêtent aussi.|Sign out this device? Whoever opens the app there has to sign in again. Notifications stop there too.
Overal afmelden, behalve op dit toestel? De meldingen stoppen daar ook.|Déconnecter partout, sauf sur cet appareil ? Les notifications s'y arrêtent aussi.|Sign out everywhere except on this device? Notifications stop there too.
Afgemeld.|Déconnecté.|Signed out.
welk toestel?|quel appareil ?|which device?
meldingen via {} kennen we niet|nous ne connaissons pas les notifications via {}|we do not know notifications via {}
Met dit adres meld je je aan. We sturen eerst een code naar het nieuwe adres; pas als je die intypt, verandert er iets. Op je andere toestellen meld je je daarna opnieuw aan.|Tu te connectes avec cette adresse. Nous envoyons d'abord un code à la nouvelle adresse ; rien ne change tant que tu ne l'as pas tapé. Sur tes autres appareils, tu te reconnectes ensuite.|You sign in with this address. We first send a code to the new address; nothing changes until you type it. On your other devices you then sign in again.
Link uitzetten|Désactiver le lien|Turn off link
De link uitzetten? Je agenda-app krijgt dan niets meer. Een nieuwe maken kan altijd.|Désactiver le lien ? Ton appli d'agenda ne recevra alors plus rien. Tu peux toujours en créer un nouveau.|Turn off the link? Your calendar app will then receive nothing more. You can always create a new one.
De link werkt niet meer.|Le lien ne fonctionne plus.|The link no longer works.
De club haalde je adres van je fiche. Aanmelden met dit adres kan niet meer.|Le club a retiré ton adresse de ta fiche. Tu ne peux plus te connecter avec cette adresse.|The club removed your address from your record. You can no longer sign in with this address.
De club wijzigde je adres. Aanmelden met dit adres kan niet meer.|Le club a modifié ton adresse. Tu ne peux plus te connecter avec cette adresse.|The club changed your address. You can no longer sign in with this address.
Aanmelden met dit adres kan niet meer.|Tu ne peux plus te connecter avec cette adresse.|You can no longer sign in with this address.
je meldde vandaag al genoeg; spreek de club rechtstreeks aan|tu as déjà signalé assez aujourd'hui ; contacte directement le club|you have already reported enough today; contact the club directly
je meldde vandaag al genoeg; spreek de begeleiding rechtstreeks aan|tu as déjà signalé assez aujourd'hui ; contacte directement l'encadrement|you have already reported enough today; contact the team staff directly
je vroeg het vandaag al genoeg; probeer het morgen opnieuw|tu l'as déjà assez demandé aujourd'hui ; réessaie demain|you have asked enough today; try again tomorrow
er ging iets mis aan onze kant; probeer het zo meteen opnieuw|quelque chose s'est mal passé de notre côté ; réessaie dans un instant|something went wrong on our side; try again in a moment
Niet alles kon opgehaald worden. Dat ligt aan de app, niet aan jou.|Tout n'a pas pu être chargé. Cela vient de l'appli, pas de toi.|Not everything could be loaded. That is the app, not you.
Selectie gewijzigd — {}|Sélection modifiée — {}|Selection changed — {}
Je staat nu wel op de selectie voor de wedstrijd van {}.{}|Tu es maintenant dans la sélection pour le match de {}.{}|You are now in the selection for the game of {}.{}
Je staat niet meer op de selectie voor de wedstrijd van {}.|Tu n'es plus dans la sélection pour le match de {}.|You are no longer in the selection for the game of {}.
Toevoegen|Ajouter|Add
Meer|Plus|More
al {} van de {} keer erbij|déjà {} fois sur {} dans la sélection|selected {} of {} times so far
{} gekozen.{}|{} choisi(s).{}|{} chosen.{}
Op het wedstrijdblad van de bond mogen er hoogstens {}.|Sur la feuille de match de la fédération, il en faut au maximum {}.|The federation's game sheet allows {} at most.
Gepubliceerd: elke speler kreeg bericht en ziet het in Mijn agenda. Wijzig je nog iets, dan krijgt enkel wie erbij komt of wegvalt bericht.|Publiée : chaque joueur a reçu un message et le voit dans Mon agenda. Si tu modifies encore quelque chose, seuls ceux qui s'ajoutent ou qui n'en sont plus reçoivent un message.|Published: every player got a message and sees it in My calendar. If you change something, only those added or dropped get a message.
(al {} keer)|(déjà {} fois)|({} times so far)
Andere leden|Autres membres|Other members
Er is niets veranderd.|Rien n'a changé.|Nothing has changed.
Valt weg: {}.|N'en est plus : {}.|Dropped: {}.
Komt erbij: {}.|S'ajoute : {}.|Added: {}.
{} De rest van de ploeg krijgt geen bericht.|{} Le reste de l'équipe ne reçoit pas de message.|{} The rest of the team gets no message.
{} bericht.|{} un message.|{} a message.
Eén speler krijgt|Un joueur reçoit|One player gets
{} spelers krijgen|{} joueurs reçoivent|{} players get
Deze selectie van {} publiceren? Elke speler krijgt bericht of hij erbij is.{}|Publier cette sélection de {} ? Chaque joueur reçoit un message disant s'il en fait partie.{}|Publish this selection of {}? Every player gets a message saying whether they are in it.{}
Let op: op het wedstrijdblad mogen er hoogstens {}.|Attention : sur la feuille de match, il en faut au maximum {}.|Note: the game sheet allows {} at most.
Wie was er?|Qui était là ?|Who was there?
Nog niet ingevuld: {}.|Pas encore rempli : {}.|Not filled in yet: {}.
Reden dit seizoen al:|Ont déjà conduit cette saison :|Already drove this season:
{} ({} keer)|{} ({} fois)|{} ({} times)
Je ploeg is gewijzigd: {}|Ton équipe a changé : {}|Your team has changed: {}
Nieuw bij {}: {}.|Nouveau dans {} : {}.|New in {}: {}.
Niet meer bij {} volgens Basketbal Vlaanderen: {}. In de app blijft die naam staan.|Plus dans {} selon Basketbal Vlaanderen : {}. Dans l'app, ce nom reste affiché.|No longer in {} according to Basketbal Vlaanderen: {}. The name stays in the app.
Niet meer bij {}: {}.|Plus dans {} : {}.|No longer in {}: {}.
Klopt dat niet? Laat het weten aan een beheerder van de club.|Ce n'est pas correct ? Préviens un administrateur du club.|Is that not right? Tell a club administrator.
Leden|Membres|Members
Geld|Argent|Money
Instellen|Réglages|Set up
Scherm|Écran|Screen
Van de club|Du club|From the club
Voor coaches en ploegverantwoordelijken|Pour les coachs et les responsables d'équipe|For coaches and team managers
Vertrouwelijk: je belt of mailt rechtstreeks. De beheerders zien dit niet.|Confidentiel : tu appelles ou écris directement. Les gestionnaires ne voient rien.|Confidential: you call or email directly. The admins do not see this.
Bij wie kan je terecht?|À qui peux-tu t'adresser ?|Who can you turn to?
Knoppen|Boutons|Buttons
gekopieerd|copié|copied
De beheerders zien je naam. Hun antwoord krijg je als bericht, en het staat hieronder.|Les responsables voient ton nom. Tu reçois leur réponse par message, et elle apparaît ci-dessous.|The administrators see your name. You get their answer as a message, and it appears below.
Wat je aan de club vroeg|Ce que tu as demandé au club|What you asked the club
wacht op antwoord|en attente de réponse|waiting for an answer
beantwoord|répondu|answered
afgehandeld|traité|handled
Verstuurd naar de beheerders van de club. Hun antwoord komt hieronder te staan.|Envoyé aux responsables du club. Leur réponse apparaîtra ci-dessous.|Sent to the club administrators. Their answer will appear below.
Vragen aan de club|Questions au club|Questions to the club
Face ID of vingerafdruk|Face ID ou empreinte|Face ID or fingerprint
Tot je ze weghaalt, of tot je vertrek.|Jusqu’à ce que tu les supprimes, ou jusqu’à ton départ.|Until you remove them, or until you leave.
Jij en de beheerders van de club.|Toi et les responsables du club.|You and the club administrators.
Tot een jaar na het antwoord, of tot je vertrek.|Jusqu’à un an après la réponse, ou jusqu’à ton départ.|Until a year after the answer, or until you leave.
Wat je aan de club vroeg, en het antwoord.|Ce que tu as demandé au club, et la réponse.|What you asked the club, and the answer.
Je antwoorden, en weten dat het gebeurd is.|Te répondre, et savoir que c’est fait.|Answering you, and knowing it was done.
Een sleutel waarmee je toestel bewijst dat jij het bent. Je gezicht of vingerafdruk zelf komt nooit bij ons.|Une clé avec laquelle ton appareil prouve que c’est toi. Ton visage ou ton empreinte ne nous parvient jamais.|A key your device uses to prove it is you. Your face or fingerprint never reaches us.
Je laten aanmelden zonder mail.|Te permettre de te connecter sans e-mail.|Letting you sign in without an e-mail.
Stelde je Face ID of je vingerafdruk al in?|As-tu déjà configuré Face ID ou ton empreinte ?|Have you already set up Face ID or your fingerprint?
Aanmelden met Face ID of vingerafdruk|Se connecter avec Face ID ou une empreinte|Sign in with Face ID or fingerprint
Dan heb je geen code uit een mail meer nodig. Je gezicht of vingerafdruk blijft op je toestel: de club krijgt die nooit.|Tu n’as alors plus besoin d’un code reçu par e-mail. Ton visage ou ton empreinte reste sur ton appareil : le club ne les reçoit jamais.|Then you no longer need a code from an e-mail. Your face or fingerprint stays on your device: the club never gets it.
Instellen op dit toestel|Configurer sur cet appareil|Set up on this device
Dit toestel of deze browser kan dat niet.|Cet appareil ou ce navigateur ne le permet pas.|This device or browser cannot do that.
Weghalen|Supprimer|Remove
Weggehaald.|Supprimé.|Removed.
Dit is hier niet meer ingesteld. Meld je aan met een code, en stel het daarna opnieuw in bij Mijn voorkeuren.|Ce n’est plus configuré ici. Connecte-toi avec un code, puis configure-le à nouveau dans Mes préférences.|This is no longer set up here. Sign in with a code, then set it up again under My preferences.
Niet aangemeld. Stelde je het nog niet in? Vraag dan een code.|Pas connecté. Tu ne l’as pas encore configuré ? Demande alors un code.|Not signed in. Have you not set it up yet? Then ask for a code.
Aanmelden lukte niet. Vraag een code.|La connexion a échoué. Demande un code.|Signing in failed. Ask for a code.
Deze link werkt niet meer. Een link werkt één keer, en een half uur lang. Vraag een nieuwe mail.|Ce lien ne fonctionne plus. Un lien fonctionne une seule fois, pendant une demi-heure. Demande un nouvel e-mail.|This link no longer works. A link works once, for half an hour. Ask for a new e-mail.
Ingesteld op {}|Configuré le {}|Set up on {}
Niet gelukt: {}|Échec : {}|Failed: {}
Ingesteld. De volgende keer kies je op het aanmeldscherm „Aanmelden met Face ID of vingerafdruk”.|Configuré. La prochaine fois, choisis « Se connecter avec Face ID ou une empreinte » sur l’écran de connexion.|Set up. Next time, choose “Sign in with Face ID or fingerprint” on the sign-in screen.
Op dit toestel staat het al ingesteld.|C’est déjà configuré sur cet appareil.|It is already set up on this device.
Er is niets ingesteld. Je kan het opnieuw proberen.|Rien n’a été configuré. Tu peux réessayer.|Nothing was set up. You can try again.
Weghalen? Aanmelden doe je daar dan weer met een code uit een mail.|Supprimer ? Tu t’y connecteras alors à nouveau avec un code reçu par e-mail.|Remove? You will then sign in there with a code from an e-mail again.
Antwoord op je vraag aan de club|Réponse à ta question au club|Answer to your question to the club
De club antwoordde op je vraag|Le club a répondu à ta question|The club answered your question
Je vraag en dit antwoord staan in de app, onder je naam bij 'Vraag, probleem of idee'.|Ta question et cette réponse se trouvent dans l’application, sous ton nom, dans « Question, problème ou idée ».|Your question and this answer are in the app, under your name at 'Question, problem or idea'.
je hebt geen e-mailadres in de app|tu n’as pas d’adresse e-mail dans l’application|you have no e-mail address in the app
dat waren te veel pogingen; probeer het over vijf minuten opnieuw|c’était trop d’essais ; réessaie dans cinq minutes|that was too many attempts; try again in five minutes
dat lukte niet; probeer het opnieuw|cela n’a pas fonctionné ; réessaie|that did not work; try again
dat kan niet: je hebt er al {}, of deze bestaat al. Haal er eerst een weg|impossible : tu en as déjà {}, ou celle-ci existe déjà. Supprime d’abord une clé|not possible: you already have {}, or this one already exists. Remove one first
Aanmelden met Face ID of vingerafdruk staat aan|La connexion avec Face ID ou une empreinte est activée|Signing in with Face ID or fingerprint is on
Vanaf nu kan je je aanmelden met Face ID of een vingerafdruk{}.|Tu peux désormais te connecter avec Face ID ou une empreinte{}.|From now on you can sign in with Face ID or a fingerprint{}.
Was jij dit niet? Haal het dan weg in de app, bij Mijn voorkeuren, en laat het weten aan de club.|Ce n’était pas toi ? Supprime-le alors dans l’application, sous Mes préférences, et préviens le club.|Was this not you? Then remove it in the app, under My preferences, and let the club know.
Doorgaan|Continuer|Continue
Kiezen|Choisir|Choose
Nota|Note|Note
Iedereen van de ploeg ziet dit in Mijn agenda, bij deze activiteit.|Toute l’équipe voit ceci dans Mon agenda, à cette activité.|Everyone in the team sees this in My calendar, at this activity.
Ook als bericht sturen|Envoyer aussi comme message|Send as a message too
Nota weghalen|Supprimer la note|Remove note
De nota is weg.|La note est supprimée.|The note is gone.
Wisselschema U10|Schéma de rotation U10|U10 rotation plan
Wisselschema|Schéma de rotation|Rotation plan
Volgens het slangensysteem van de bond: vier op het veld, en één vervanging per quarter. Tik op wie je vervangt, dan schuift de rest mee. Het schema blijft op dit toestel en werkt verder als het internet wegvalt.|Selon le « système du serpent » de la fédération : quatre sur le terrain et un remplacement par quart-temps. Touche le joueur que tu remplaces, et la suite s'adapte. Le schéma reste sur cet appareil et continue de fonctionner si internet est coupé.|Following the federation's "snake system": four on court and one substitution per quarter. Tap the player you are replacing and the rest moves up. The plan stays on this device and keeps working if the internet drops.
Volgorde en wie meespeelt|Ordre et qui joue|Order and who is playing
Neem dezelfde volgorde als op het wedstrijdblad.|Prends le même ordre que sur la feuille de match.|Use the same order as on the score sheet.
Opnieuw beginnen|Recommencer|Start again
Afdrukken|Imprimer|Print
is de volgende in de slang. Hoelang speelt de invaller?|est le suivant dans le serpent. Combien de temps joue le remplaçant ?|is next in the snake. How long does the substitute play?
Meer dan 2 minuten|Plus de 2 minutes|More than 2 minutes
meer dan 2 minuten|plus de 2 minutes|more than 2 minutes
2 minuten of minder|2 minutes ou moins|2 minutes or less
Er is niemand om in te vallen.|Il n'y a personne pour remplacer.|There is nobody to come on.
vervangen in periode {}|à remplacer en période {}|to be replaced in period {}
Toch niet vervangen|Ne pas remplacer|Undo substitution
Speelt vanaf deze periode niet meer mee|Ne joue plus à partir de cette période|Not playing from this period on
Quarter {}|Quart-temps {}|Quarter {}
Periode {}|Période {}|Period {}
S: speelt. V: valt in.|S : joue. V : remplaçant.|S: plays. V: substitute.
Speler|Joueur|Player
Eerder|Plus tôt|Earlier
Later|Plus tard|Later
tot en met periode {}|jusqu'à la période {} incluse|up to and including period {}
Speelt weer mee|Rejoue|Playing again
Er zijn minstens {} spelers nodig.|Il faut au moins {} joueurs.|You need at least {} players.
Aantal periodes:|Nombre de périodes :|Number of periods:
Het schema begint opnieuw.|Le schéma recommence.|The plan starts again.
Vrije zaaluren op {}|Heures de salle libres le {}|Free hall hours on {}
Geen enkele zaal is dan nog vrij.|Aucune salle n'est encore libre ce jour-là.|No hall is free that day.
De dagen erna|Les jours suivants|The following days
nog {} van {} vrij|encore {} sur {} libre(s)|{} of {} still free
kies een dag|choisis un jour|choose a day
Dit duurt langer dan gewoonlijk.|C'est plus long que d'habitude.|This is taking longer than usual.
Nog bezig. Er komt nog geen antwoord.|Encore en cours. Il n'y a pas encore de réponse.|Still working. There is no answer yet.
Er is niets ingesteld. Annuleerde je het niet zelf? Kijk dan op een iPhone bij Instellingen, je naam, iCloud, Wachtwoorden: dat moet aanstaan. Probeer het daarna opnieuw.|Rien n'a été configuré. Tu n'as pas annulé toi-même ? Sur un iPhone, regarde alors dans Réglages, ton nom, iCloud, Mots de passe : cela doit être activé. Réessaie ensuite.|Nothing was set up. Did you not cancel it yourself? On an iPhone, look in Settings, your name, iCloud, Passwords: that has to be on. Then try again.
Er kwam geen antwoord. Probeer het opnieuw.|Il n'y a pas eu de réponse. Réessaie.|There was no answer. Try again.
openen duurde lang|l'ouverture a été longue|opening took a long time
Face ID instellen mislukt|la configuration de Face ID a échoué|setting up Face ID failed
Dan heb je de volgende keer geen code uit een mail nodig. Je gezicht of vingerafdruk blijft op je toestel: de club krijgt die nooit.|La prochaine fois, tu n'auras pas besoin d'un code reçu par e-mail. Ton visage ou ton empreinte reste sur ton appareil : le club ne les reçoit jamais.|Then you will not need a code from an email next time. Your face or fingerprint stays on your device: the club never gets it.
Vraagt je toestel om een passkey (toegangssleutel) te bewaren? Kies dan ja: daarmee meld je je hier aan.|Ton appareil demande d'enregistrer une clé d'accès (passkey) ? Accepte : c'est avec elle que tu te connectes ici.|Does your device ask to save a passkey? Say yes: that is what you use to sign in here.
Je ziet de gegevens van {}.|Tu vois les données de {}.|You are seeing the data from {}.
Vernieuwen …{}|Actualisation …{}|Refreshing …{}
Vernieuwen lukt nog niet.{} De app blijft het proberen.|L'actualisation ne réussit pas encore.{} L'app continue d'essayer.|Refreshing does not work yet.{} The app keeps trying.
Geen verbinding met de app.|Pas de connexion avec l'app.|No connection to the app.
Dit duurt langer dan gewoonlijk. Je hoeft niets te doen.|C'est plus long que d'habitude. Tu ne dois rien faire.|This is taking longer than usual. You do not need to do anything.
Kies een scherm ({})|Choisis un écran ({})|Choose a screen ({})
wie {} doet, komt. Geef de taak eerst terug, of meld een probleem|qui fait {} vient. Rends d'abord la tâche, ou signale un problème|whoever does {} is coming. Hand the task back first, or report a problem
die persoon heeft al een andere taak bij deze wedstrijd|cette personne a déjà une autre tâche à ce match|this person already has another task at this game
Blijf je volgend seizoen?|Tu restes la saison prochaine ?|Are you staying next season?
weet het nog niet|ne sait pas encore|doesn't know yet
Weet het nog niet|Pas encore décidé|Not sure yet
Je blijft|Tu restes|You are staying
Je stopt|Tu arrêtes|You are stopping
Je weet het nog niet|Tu ne sais pas encore|You don't know yet
blijft|reste|is staying
stopt|arrête|is stopping
Blijft|Reste|Stays
Stopt|Arrête|Stops
Ik blijf|Je reste|I'm staying
Ik stop|J'arrête|I'm stopping
als coach|comme coach|as a coach
als speler|comme joueur|as a player
Zo weet de club op tijd hoeveel ploegen ze kan maken. Wijzigen kan tot en met {}. Van de club zien enkel de beheerders en de coördinatoren je antwoord.|Ainsi, le club sait à temps combien d'équipes il peut former. Tu peux modifier jusqu'au {} inclus. Au club, seuls les administrateurs et les coordinateurs voient ta réponse.|This way the club knows in time how many teams it can form. You can change your answer until {}. Within the club, only the administrators and coordinators see your answer.
Dat kan tot en met {}.|C'est possible jusqu'au {} inclus.|You can do so until {}.
Nog geen antwoord: blijft {} volgend seizoen?|Pas encore de réponse : {} reste la saison prochaine ?|No answer yet: is {} staying next season?
Blijft {} volgend seizoen?|{} reste la saison prochaine ?|Is {} staying next season?
De club bereidt {} voor en wil graag weten of {} blijft.|Le club prépare {} et aimerait savoir si {} reste.|The club is preparing {} and would like to know whether {} is staying.
Antwoord in de app, bij Overzicht: blijft, stopt of weet het nog niet. Dat kan tot en met {}.|Réponds dans l'app, sous Aperçu : reste, arrête ou ne sait pas encore. C'est possible jusqu'au {} inclus.|Answer in the app, under Overview: staying, stopping or not sure yet. You can do so until {}.
Zo weet de club op tijd hoeveel ploegen ze kan maken.|Ainsi, le club sait à temps combien d'équipes il peut former.|This way the club knows in time how many teams it can form.
Blijft {} volgend seizoen? Antwoord tot en met {}|{} reste la saison prochaine ? Réponds jusqu'au {} inclus|Is {} staying next season? Answer until {}
Jij, je ouders, de beheerders en de coördinatoren.|Toi, tes parents, les administrateurs et les coordinateurs.|You, your parents, the administrators and the coordinators.
Tot {opkuis}, als dat seizoen begint.|Jusqu'au {opkuis}, quand cette saison commence.|Until {opkuis}, when that season starts.
Of je volgend seizoen blijft, stopt of het nog niet weet, als speler of als coach.|Si tu restes la saison prochaine, si tu arrêtes ou si tu ne sais pas encore, comme joueur ou comme coach.|Whether you are staying next season, stopping or not sure yet, as a player or as a coach.
Weten hoeveel ploegen we kunnen maken.|Savoir combien d'équipes nous pouvons former.|Knowing how many teams we can form.
kies blijft, stopt of weet het nog niet|choisis reste, arrête ou pas encore décidé|choose stays, stops or not sure yet
dat kan enkel voor jezelf of je kind|c'est possible uniquement pour toi-même ou ton enfant|you can only do this for yourself or your child
dat kan enkel vanuit het huidige seizoen|c'est possible uniquement depuis la saison en cours|this is only possible from the current season
antwoorden kan niet meer in de app; vraag het aan de club|il n'est plus possible de répondre dans l'app ; adresse-toi au club|answering in the app is no longer possible; ask the club
die vraag is er niet voor deze persoon|cette question ne concerne pas cette personne|this question is not for this person
Competitie|Championnat|League
Beker|Coupe|Cup
Oefenwedstrijd|Match amical|Friendly
Oefenwedstrijd of toernooi|Match amical ou tournoi|Friendly or tournament
seconden|secondes|seconds
Ploegafg.|Délégué|Delegate
Melding sluiten|Fermer le message|Close message
Mee met|Avec|Riding with
{} auto|{} voiture|{} car
{} auto's|{} voitures|{} cars
1 plaats vrij|1 place libre|1 seat free
{} plaatsen vrij|{} places libres|{} seats free
de club verstuurt nog geen berichten|le club n'envoie pas encore de messages|the club does not send messages yet
er is geen testadres ingevuld|aucune adresse de test n'est renseignée|no test address has been set
Jij|Toi|You
{} personen kregen geen bericht{}: verwittig hen zelf.|{} personnes n'ont pas reçu de message{} : préviens-les toi-même.|{} people got no message{}: notify them yourself.
{} persoon kreeg geen bericht{}: verwittig hen zelf.|{} personne n'a pas reçu de message{} : préviens-la toi-même.|{} person got no message{}: notify them yourself.
{} personen kregen geen bericht{}.|{} personnes n'ont pas reçu de message{}.|{} people got no message{}.
{} persoon kreeg geen bericht{}.|{} personne n'a pas reçu de message{}.|{} person got no message{}.
fluiten om {}|siffler à {}|officiating at {}
training om {}|entraînement à {}|practice at {}
wedstrijd om {}|match à {}|game at {}
taak om {}|tâche à {}|task at {}
seizoen {}|saison {}|season {}
Niets afgesproken.|Rien de convenu.|Nothing arranged.
Ik|Moi|Me
Voor je gezin|Pour ta famille|For your family
Voor de ploeg|Pour l'équipe|For the team
enkel jullie zien dit|vous seuls le voyez|only you can see this
iedereen van de ploeg ziet dit|toute l'équipe le voit|everyone in the team can see this
Tik nog eens op je keuze om ze weg te halen.|Touche encore ton choix pour le retirer.|Tap your choice again to clear it.
Is er plaats voor andere spelers? Zet je auto dan hieronder, voor de ploeg.|Il y a de la place pour d'autres joueurs ? Ajoute ta voiture ci-dessous, pour l'équipe.|Room for other players? Add your car below, for the team.
Vervoer in het gezin|Transport en famille|Transport within the family
je kan dit enkel voor jezelf of je kind regelen|tu ne peux le faire que pour toi ou ton enfant|you can only arrange this for yourself or your child
dat is geen ouder van dit kind|ce n'est pas un parent de cet enfant|that is not a parent of this child
dat is intussen al geregeld met een auto van de ploeg|c'est entre-temps déjà arrangé avec une voiture de l'équipe|this has been arranged with a team car in the meantime
nog {} plaatsen vrij|encore {} places libres|{} seats still free
nog 1 plaats vrij|encore 1 place libre|1 seat still free
vol|complet|full
uitgesteld, nieuwe datum nog niet gekend|reporté, nouvelle date pas encore connue|postponed, new date not known yet
beide ploegen|les deux équipes|both teams
de tegenstander|l'adversaire|the opponent
Uitgesteld: {}, {}|Reporté : {}, {}|Postponed: {}, {}
Er is forfait gegeven door {}. De wedstrijd gaat niet door.|Forfait déclaré par {}. Le match n'a pas lieu.|Forfeit by {}. The game will not be played.
Ze gaat niet door op dit moment. Een nieuwe datum is er nog niet: je krijgt bericht zodra Basketbal Vlaanderen er een doorgeeft.|Le match n'a pas lieu à ce moment-là. Il n'y a pas encore de nouvelle date : tu recevras un message dès que Basketbal Vlaanderen en communique une.|The game will not be played at this time. There is no new date yet: you will get a message as soon as Basketbal Vlaanderen announces one.
Basketbal Vlaanderen haalde deze wedstrijd van de kalender.|Basketbal Vlaanderen a retiré ce match du calendrier.|Basketbal Vlaanderen removed this game from the calendar.
Er staat wel een andere op tegen dezelfde ploeg: {}.|Un autre match contre la même équipe y figure bien : {}.|There is another game against the same team: {}.
Eerder kreeg je bericht dat ze niet doorging. Ze staat nu toch weer op de kalender.|Tu avais reçu un message disant qu'il n'avait pas lieu. Il est à nouveau au calendrier.|You were told earlier that it was off. It is back on the calendar now.
Kijk na of je antwoord nog klopt: {}|Vérifie si ta réponse est encore correcte : {}|Check whether your answer is still right: {}
Je taak bij deze wedstrijd telt dus opnieuw. Lukt dat niet, meld het in de app.|Ta tâche lors de ce match est donc de nouveau valable. Si tu ne peux pas, signale-le dans l'app.|So your job at this game counts again. If you can't make it, report it in the app.
Je aanduiding als official telt dus opnieuw. Lukt dat niet, meld het in de app.|Ta désignation comme officiel est donc de nouveau valable. Si tu ne peux pas, signale-le dans l'app.|So your assignment as an official counts again. If you can't make it, report it in the app.
Je taak bij deze wedstrijd vervalt.|Ta tâche lors de ce match est annulée.|Your job at this game is no longer needed.
Je hoeft niet te komen als official.|Tu ne dois pas venir comme officiel.|You don't need to come as an official.
{} wedstrijden: gaan niet door of zijn uitgesteld|{} matchs : annulés ou reportés|{} games: cancelled or postponed
UITGESTELD: {}|REPORTÉ : {}|POSTPONED: {}
Gaat toch door: {}|A quand même lieu : {}|Going ahead after all: {}
staat niet meer op de kalender|n'est plus au calendrier|is no longer on the calendar
is uitgesteld, nieuwe datum nog niet gekend|est reporté, nouvelle date pas encore connue|has been postponed, new date not known yet
gaat niet door, er is forfait gegeven|n'a pas lieu, forfait|is cancelled because of a forfeit
Niets te beantwoorden als youth official|Rien à répondre comme youth official|Nothing to answer as a youth official
Niets te beantwoorden voor {} als youth official|Rien à répondre pour {} comme youth official|Nothing to answer for {} as a youth official
Niets te beantwoorden als youth official — {}|Rien à répondre comme youth official — {}|Nothing to answer as a youth official — {}
Ziet de vergoedingen en sluit ze af. Beheert het lidgeld.|Voit les indemnités et les clôture. Gère la cotisation.|Sees the allowances and closes them. Manages the membership fees.
Lidgeld|Cotisation|Membership fee
Nog te betalen|À payer|Still to pay
Nog te betalen, {} is al betaald|À payer, {} déjà payé|Still to pay, {} already paid
Betaald|Payé|Paid
Betaald, en {} te veel. Neem contact op met de club.|Payé, et {} de trop. Prends contact avec le club.|Paid, and {} too much. Contact the club.
Niets te betalen|Rien à payer|Nothing to pay
De club vulde nog geen bedrag in|Le club n'a pas encore indiqué de montant|The club has not entered an amount yet
Kopiëren|Copier|Copy
Er is nu geen lidgeld om te tonen.|Il n'y a pas de cotisation à afficher pour le moment.|There is no membership fee to show right now.
Ben je jonger dan 18, dan zien je ouders het in hun app.|Si tu as moins de 18 ans, tes parents la voient dans leur app.|If you are under 18, your parents see it in their app.
QR-code om te betalen|Code QR pour payer|QR code to pay
Open je bankapp op een ander toestel, kies om een QR-code te scannen, en kijk na wat er staat voor je bevestigt. Betaal je op dit toestel, kopieer dan de gegevens.|Ouvre ton app bancaire sur un autre appareil, choisis de scanner un code QR et vérifie ce qui s'affiche avant de confirmer. Si tu paies sur cet appareil, copie les données.|Open your banking app on another device, choose to scan a QR code, and check what it shows before you confirm. If you pay on this device, copy the details.
Op naam van|Au nom de|Account holder
Rekening|Compte|Account
Rekening kopiëren|Copier le compte|Copy account
Bedrag|Montant|Amount
Bedrag kopiëren|Copier le montant|Copy amount
Mededeling|Communication|Reference
Mededeling kopiëren|Copier la communication|Copy reference
Gebruik deze mededeling zoals ze er staat: zo weet de club voor wie je betaalt.|Utilise cette communication telle quelle : ainsi, le club sait pour qui tu paies.|Use this reference exactly as it is: that is how the club knows who you are paying for.
Ontvangen|Reçu|Received
Een betaling staat hier pas als de club ze verwerkt heeft. Dat kan enkele dagen duren: betaal dus geen tweede keer.|Un paiement n'apparaît ici qu'une fois traité par le club. Cela peut prendre quelques jours : ne paie donc pas une deuxième fois.|A payment only appears here once the club has processed it. That can take a few days, so do not pay a second time.
De app zet het rekeningnummer van de club nooit in een mail. Vertrouw een mail met een rekeningnummer niet, en kijk het hier na.|L'app ne met jamais le numéro de compte du club dans un e-mail. Ne te fie pas à un e-mail avec un numéro de compte, et vérifie-le ici.|The app never puts the club's account number in an email. Do not trust an email with an account number, and check it here.
Gekopieerd|Copié|Copied
Kopiëren lukte niet vanzelf. De tekst is geselecteerd: kopieer hem zelf.|La copie automatique n'a pas fonctionné. Le texte est sélectionné : copie-le toi-même.|Copying did not work automatically. The text is selected: copy it yourself.
Hoeveel lidgeld je moet betalen, en wat je wanneer betaalde. Nooit je rekeningnummer, en ook niet waarom een bedrag anders is.|Combien de cotisation tu dois payer, et ce que tu as payé et quand. Jamais ton numéro de compte, ni pourquoi un montant est différent.|How much membership fee you have to pay, and what you paid and when. Never your account number, nor why an amount is different.
Weten wie betaalde, en je tonen hoe je betaalt.|Savoir qui a payé, et te montrer comment payer.|Knowing who paid, and showing you how to pay.
Er is nog geen rangschikking voor je ploegen. Bij de U8, U10 en U12 houdt Basketbal Vlaanderen er geen bij.|Il n'y a pas encore de classement pour tes équipes. Pour les U8, U10 et U12, Basketbal Vlaanderen n'en tient pas.|There are no standings for your teams yet. Basketbal Vlaanderen does not keep any for U8, U10 and U12.
nog niet begonnen|pas encore commencé|not started yet
Nieuw seizoen|Nouvelle saison|New season
Opvolging|Suivi|Follow-up
Kalender en zalen|Calendrier et salles|Calendar and venues
Leden en ploegen|Membres et équipes|Members and teams
Zalen|Salles|Venues
Financieel|Finances|Finances
Techniek|Technique|Technical
Thema's|Thèmes|Themes
Nog geen clubs om te volgen. Voeg ze toe bij YO → Instellingen → Regio.|Pas encore de clubs à suivre. Ajoute-les dans YO → Réglages → Région.|No clubs to follow yet. Add them at YO → Settings → Region.
Als beheerder: alles voor de club staat in het tabblad "Beheer".|Comme gestionnaire : tout pour le club se trouve dans l'onglet « Gestion ».|As an admin: everything for the club is in the "Admin" tab.
Voor de vergoedingen: die staan in het tabblad "Beheer", bij "Vergoedingen".|Pour les indemnités : elles se trouvent dans l'onglet « Gestion », sous « Indemnités ».|For the allowances: they are in the "Admin" tab, under "Allowances".
Je vindt de melding in de app, bij Beheer, Techniek, onder 'Meldingen over de app'.|Tu trouves le signalement dans l'app, sous Beheer, Techniek, dans 'Meldingen over de app'.|You find the report in the app, at Beheer, Techniek, under 'Meldingen over de app'.
Mail: niet verstuurd. Berichten worden omgeleid, maar er is geen testadres ingevuld. Een Club Admin vult het in bij Beheer, Club, Instellingen: Testadres.|E-mail : pas envoyé. Les messages sont redirigés, mais aucune adresse de test n'est indiquée. Un Admin club la remplit dans Gestion, Club, Réglages.|Email: not sent. Messages are being redirected, but no test address has been entered. A Club Admin enters it at Admin, Club, Settings.
Iemand anders|Quelqu'un d'autre|Someone else
Hoe gaat {}?|Comment va {} ?|How is {} going?
Hoe ga je?|Comment y vas-tu ?|How are you going?
En terug?|Et le retour ?|And back?
En {} terug?|Et {} au retour ?|And {} back?
Dit geldt elke week op deze dag, in deze zaal.|Ceci vaut chaque semaine ce jour-là, dans cette salle.|This applies every week on this day, at this venue.
Niet meer elke week|Plus chaque semaine|No longer every week
Anders dan gewoonlijk:|Différent de d'habitude :|Different from usual:
Elke week op deze dag zo|Comme ça chaque semaine, ce jour-là|Like this every week on this day
Altijd zo|Toujours comme ça|Always like this
Zo gaat het bij elke training. Dat wijzig je in Mijn voorkeuren.|C'est ainsi à chaque entraînement. Tu modifies cela dans Mes préférences.|This applies to every practice. You change it in My preferences.
Zelf|Autonome|Alone
Heen en terug naar de training|Aller et retour pour l'entraînement|To and from practice
Terug op dezelfde manier|Retour de la même façon|Back the same way
Het gezin. Bij een wedstrijd ziet de begeleiding enkel dat het geregeld is, niet hoe.|La famille. Pour un match, l'encadrement voit seulement que c'est arrangé, pas comment.|The family. For a game, the staff only see that it is arranged, not how.
Binnen het gezin afspreken hoe je gaat en wie rijdt.|Convenir en famille de la façon d'y aller et de qui conduit.|Agreeing within the family how you go and who drives.
die training of wedstrijd bestaat niet|cet entraînement ou ce match n'existe pas|that practice or game does not exist
deze training gaat niet door|cet entraînement n'a pas lieu|this practice is not taking place
deze training is voorbij|cet entraînement est terminé|this practice is over
deze wedstrijd is voorbij|ce match est terminé|this game is over
zeg of het een training of een wedstrijd is|précise s'il s'agit d'un entraînement ou d'un match|say whether it is a practice or a game
kies heen of terug|choisis aller ou retour|choose there or back
zo kan je hier niet komen|ce moyen n'est pas possible ici|you cannot get here that way
zeg of het elke week zo is|précise si c'est ainsi chaque semaine|say whether it is like this every week
kies eerst hoe het heen of terug gaat|choisis d'abord comment se fait l'aller ou le retour|first choose how to get there or back
heen|aller|there
terug|retour|back
Aangesloten bij een andere club?|Affilié à un autre club ?|Affiliated with another club?
Naam van de club|Nom du club|Name of the club
Lidnummer bewaren|Enregistrer le numéro|Save number
je lidnummer komt van de bond. Klopt het niet, vraag het dan aan de club|ton numéro de membre vient de la fédération. S'il n'est pas correct, demande au club|your member number comes from the federation. If it is wrong, ask the club
dat heeft de club ingevuld. Klopt het niet, vraag het dan aan de club|c'est le club qui l'a rempli. Si ce n'est pas correct, demande au club|the club filled this in. If it is wrong, ask the club
vul ook je lidnummer in|indique aussi ton numéro de membre|also fill in your member number
dat lidnummer kan niet. Kijk het na, of vraag het aan de club|ce numéro de membre n'est pas possible. Vérifie-le, ou demande au club|that member number is not possible. Check it, or ask the club
Spelers zonder ploeg toevoegen|Ajouter des joueurs sans équipe|Add players without a team
Spelers van deze leeftijd die bij de club aangesloten zijn en nog in geen enkele ploeg zitten. Zoek je iemand die jonger of ouder is, vraag het dan aan een beheerder.|Des joueurs de cet âge affiliés au club qui ne sont encore dans aucune équipe. Tu cherches quelqu'un de plus jeune ou de plus âgé ? Demande à un gestionnaire.|Players of this age who are affiliated with the club and not in any team yet. Looking for someone younger or older? Ask an admin.
Er is niemand van deze leeftijd zonder ploeg.|Il n'y a personne de cet âge sans équipe.|There is nobody of this age without a team.
Nog 1 speler kan enkel een beheerder toevoegen.|Encore 1 joueur que seul un gestionnaire peut ajouter.|1 more player can only be added by an admin.
Nog {} spelers kan enkel een beheerder toevoegen.|Encore {} joueurs que seul un gestionnaire peut ajouter.|{} more players can only be added by an admin.
Met de hand toegevoegd|Ajoutés à la main|Added by hand
Toevoegen aan mijn ploeg|Ajouter à mon équipe|Add to my team
Even laden…|Chargement…|Loading…
Vink eerst minstens één speler aan.|Coche d'abord au moins un joueur.|Tick at least one player first.
1 speler heeft intussen een ploeg.|1 joueur a entre-temps une équipe.|1 player now has a team.
{} spelers hebben intussen een ploeg.|{} joueurs ont entre-temps une équipe.|{} players now have a team.
Niemand toegevoegd.|Personne n'a été ajouté.|Nobody added.
1 speler toegevoegd.|1 joueur ajouté.|1 player added.
{} spelers toegevoegd.|{} joueurs ajoutés.|{} players added.
{} toevoegen aan {}?|Ajouter {} à {} ?|Add {} to {}?
De coördinator of een beheerder krijgt bericht.|Le coordinateur ou un gestionnaire reçoit un message.|The coordinator or an admin gets a message.
{} uit deze ploeg halen?|Retirer {} de cette équipe ?|Remove {} from this team?
{} is uit de ploeg gehaald.|{} a été retiré de l'équipe.|{} has been removed from the team.
de app volgt deze ploeg niet. Vraag het aan een beheerder|l'app ne suit pas cette équipe. Demande à un gestionnaire|the app does not follow this team. Ask an admin
kies minstens één speler|choisis au moins un joueur|choose at least one player
kies hoogstens {} spelers tegelijk|choisis au maximum {} joueurs à la fois|choose at most {} players at once
iemand anders voegde net ook spelers toe. Kijk de lijst opnieuw na|quelqu'un d'autre vient aussi d'ajouter des joueurs. Revois la liste|someone else just added players too. Check the list again
{} zette in {}: {}.|{} a mis dans {} : {}.|{} added to {}: {}.
{} haalde uit {}: {}.|{} a retiré de {} : {}.|{} removed from {}: {}.
speler toegevoegd|joueur ajouté|player added
speler weggehaald|joueur retiré|player removed
Klopt dat niet? Je ziet de spelers bij Ploegen.|Ce n'est pas correct ? Tu vois les joueurs sous Équipes.|Is that wrong? You can see the players under Teams.
Toon in Mijn agenda bij elke training hoe we gaan en terugkomen|Afficher dans Mon agenda, à chaque entraînement, comment nous y allons et revenons|Show in My calendar, at every practice, how we get there and back
Lijn {} om {}|Ligne {} à {}|Line {} at {}
Andere bus|Autre bus|Another bus
Geen bus meer|Plus de bus|No bus any more
Met de bus?|En bus ?|By bus?
met de bus|en bus|by bus
bv. Kerkplein Leuven|p. ex. Kerkplein Leuven|e.g. Kerkplein Leuven
Zoek de halte waar je opstapt|Cherche l'arrêt où tu montes|Search for the stop where you get on
Zoeken|Chercher|Search
Eerder gekozen|Déjà choisi|Chosen before
Dicht bij de zaal|Près de la salle|Near the venue
Kies je halte|Choisis ton arrêt|Choose your stop
Geen halte gevonden. Probeer het met de straat of de gemeente erbij.|Aucun arrêt trouvé. Essaie en ajoutant la rue ou la commune.|No stop found. Try adding the street or the town.
De Lijn heeft voor die dag nog geen uren aan deze halte. Probeer het bij een training die dichterbij is.|De Lijn n'a pas encore d'horaire pour ce jour à cet arrêt. Essaie avec un entraînement plus proche.|De Lijn has no times yet for that day at this stop. Try it at a practice that is sooner.
In de twee uur voor de training rijdt er hier geen bus.|Aucun bus ne passe ici dans les deux heures avant l'entraînement.|No bus runs here in the two hours before the practice.
Na de training rijdt er hier geen bus.|Aucun bus ne passe ici après l'entraînement.|No bus runs here after the practice.
kies je bus|choisis ton bus|choose your bus
lijn {}|ligne {}|line {}
enkel het gewone uur, nog niets gemeld|seulement l'heure habituelle, rien de signalé pour l'instant|only the usual time, nothing reported yet
op tijd|à l'heure|on time
rond {}|vers {}|around {}
1 minuut later|1 minute plus tard|1 minute later
{} minuten later|{} minutes plus tard|{} minutes later
1 minuut vroeger|1 minute plus tôt|1 minute earlier
{} minuten vroeger|{} minutes plus tôt|{} minutes earlier
rijdt niet|ne roule pas|is not running
rijdt waarschijnlijk niet|ne roule probablement pas|is probably not running
lijn {} van {}|ligne {} de {}|line {} of {}
Kiest een gezin een bus naar de training, dan vraagt de app aan De Lijn de uren van die halte. Je naam gaat daar niet bij.|Si une famille choisit un bus pour l'entraînement, l'app demande à De Lijn les horaires de cet arrêt. Ton nom n'y est pas joint.|If a family chooses a bus to practice, the app asks De Lijn for the times at that stop. Your name is not included.
De Lijn antwoordt nu niet; probeer het later opnieuw|De Lijn ne répond pas pour l'instant ; réessaie plus tard|De Lijn is not answering now; try again later
dit kan enkel het gezin zelf|seule la famille peut faire ceci|only the family itself can do this
de club heeft de koppeling met De Lijn nog niet ingesteld|le club n'a pas encore configuré la liaison avec De Lijn|the club has not set up the link with De Lijn yet
tik minstens drie letters van de halte|tape au moins trois lettres de l'arrêt|type at least three letters of the stop
kies een halte|choisis un arrêt|choose a stop
een bus kies je enkel bij Zelf|un bus se choisit seulement avec Autonome|you can only choose a bus with Alone
die bus rijdt die dag niet; kies een andere|ce bus ne roule pas ce jour-là ; choisis-en un autre|that bus does not run that day; choose another
zeg of het aan of uit moet|dis si cela doit être activé ou désactivé|say whether it should be on or off
Hoe je naar een training of wedstrijd gaat en terugkomt, en welke ouder rijdt. Koos je een bus: ook je halte en het uur.|Comment tu vas à un entraînement ou à un match et comment tu en reviens, et quel parent conduit. Si tu as choisi un bus : aussi ton arrêt et l'heure.|How you get to and from a practice or game, and which parent drives. If you chose a bus: also your stop and the time.
De code die je kreeg|Le code que tu as reçu|The code you received
Geen e-mailadres bij de club, en staat je gsm-nummer er wel?|Le club n'a pas ton adresse e-mail, mais bien ton numéro de GSM ?|The club does not have your email address, but it does have your mobile number?
Aanmelden met een sms|Se connecter avec un SMS|Sign in with a text message
Stuur me een sms|Envoie-moi un SMS|Send me a text message
Je gsm-nummer|Ton numéro de GSM|Your mobile number
, dan is er een sms met een code onderweg. Typ die hieronder.|, un SMS avec un code est en route. Tape-le ci-dessous.|, a text message with a code is on its way. Type it below.
Meldde je je al eens aan met een e-mailadres of met Face ID, dan komt er geen sms: gebruik dat opnieuw. Ook met het nummer van je ouder kan je niet aanmelden. Komt er niets, vraag het dan aan de club.|Tu t'es déjà connecté avec une adresse e-mail ou Face ID ? Alors tu ne reçois pas de SMS : utilise-les à nouveau. Tu ne peux pas non plus te connecter avec le numéro de ton parent. Tu ne reçois rien ? Demande au club.|If you have signed in with an email address or Face ID before, no text message is sent: use that again. You cannot sign in with your parent's number either. If nothing arrives, ask the club.
Wie ben je?|Qui es-tu ?|Who are you?
Dit nummer staat bij meer dan één persoon.|Plusieurs personnes ont ce numéro.|More than one person has this number.
Nieuwe code vragen|Demander un nouveau code|Ask for a new code
Terug naar het begin|Retour au début|Back to the start
Zo weet de club dat je berichten bij jou aankomen. Het moet niet: alles werkt ook zonder.|Ainsi, le club sait que tes messages t'arrivent. Ce n'est pas obligatoire : tout fonctionne aussi sans.|This tells the club that your messages reach you. You don't have to: everything works without it too.
Is dit e-mailadres van jou?|Cette adresse e-mail est-elle la tienne ?|Is this your email address?
TeamAssist — e-mailadres bevestigen|TeamAssist — confirmer l'adresse e-mail|TeamAssist — confirm email address
Ja, dit is mijn adres|Oui, c'est mon adresse|Yes, this is my address
Dit ben ik niet|Ce n'est pas moi|This is not me
Ja, dit ben ik niet|Oui, ce n'est pas moi|Yes, this is not me
Ben je zeker?|Es-tu sûr ?|Are you sure?
De club stuurt dan niets meer naar dit adres, en aanmelden met dit adres kan niet meer.|Le club n'enverra alors plus rien à cette adresse, et il ne sera plus possible de se connecter avec elle.|The club will then send nothing more to this address, and signing in with it will no longer work.
Dat lukt nu even niet. Probeer het straks opnieuw.|Cela ne fonctionne pas pour le moment. Réessaie plus tard.|That is not working right now. Try again later.
Deze link werkt niet meer, of je antwoordde al. Je hoeft niets te doen.|Ce lien ne fonctionne plus, ou tu as déjà répondu. Tu ne dois rien faire.|This link no longer works, or you already answered. You don't need to do anything.
De club wil weten of ze je op dit adres bereikt. Ben jij dit?|Le club veut savoir s'il te joint à cette adresse. Est-ce toi ?|The club wants to know if it reaches you at this address. Is this you?
Dit is een voorbeeld: je antwoord wordt niet bewaard.|Ceci est un exemple : ta réponse n'est pas enregistrée.|This is an example: your answer is not saved.
Bedankt. Je adres is bevestigd.|Merci. Ton adresse est confirmée.|Thank you. Your address is confirmed.
Bedankt. Er komen geen mails meer, en de club kijkt het na.|Merci. Tu ne recevras plus d'e-mails, et le club va vérifier.|Thank you. You will get no more emails, and the club will look into it.
Dat is geen gsm-nummer. Kijk het na.|Ce n'est pas un numéro de GSM. Vérifie-le.|That is not a mobile number. Please check it.
Nieuwe code gevraagd.|Nouveau code demandé.|New code requested.
Die code klopt niet, of ze is niet meer geldig. Kijk ze na, of vraag een nieuwe code. Na vijf foute pogingen werkt een code niet meer.|Ce code est incorrect ou n'est plus valable. Vérifie-le, ou demande un nouveau code. Après cinq essais incorrects, un code ne fonctionne plus.|That code is wrong or no longer valid. Check it, or ask for a new code. After five wrong attempts a code stops working.
Je e-mailadres|Ton adresse e-mail|Your email address
Dan meld je je de volgende keer aan met een mail, en krijg je ook de berichten van de club. Het moet niet. Je kan ook Face ID of je vingerafdruk instellen, of weer een sms vragen.|La prochaine fois, tu te connectes avec un e-mail, et tu reçois aussi les messages du club. Ce n'est pas obligatoire. Tu peux aussi configurer Face ID ou ton empreinte, ou redemander un SMS.|Next time you sign in with an email, and you also get the club's messages. You don't have to. You can also set up Face ID or your fingerprint, or ask for a text message again.
Er is een mail met een code onderweg. Kwam er niets aan, kijk dan na of het adres juist is.|Un e-mail avec un code est en route. Rien reçu ? Vérifie si l'adresse est correcte.|An email with a code is on its way. If nothing arrives, check that the address is correct.
Bevestigd|Confirmé|Confirmed
Bevestigd.|Confirmé.|Confirmed.
De club vraagt om dit te bevestigen|Le club te demande de confirmer ceci|The club asks you to confirm this
Nog niet bevestigd|Pas encore confirmé|Not confirmed yet
Er is een sms met een code onderweg. Typ de code hierboven.|Un SMS avec un code est en route. Tape le code ci-dessus.|A text message with a code is on its way. Type the code above.
Er is een mail met een code onderweg. Typ de code hierboven.|Un e-mail avec un code est en route. Tape le code ci-dessus.|An email with a code is on its way. Type the code above.
Je e-mailadres of gsm-nummer, en wanneer je je aanmeldde.|Ton adresse e-mail ou ton numéro de GSM, et quand tu t'es connecté.|Your email address or mobile number, and when you signed in.
Of je e-mailadres en je gsm-nummer bevestigd zijn, en wanneer.|Si ton adresse e-mail et ton numéro de GSM sont confirmés, et depuis quand.|Whether your email address and mobile number are confirmed, and when.
Weten of we de juiste persoon bereiken.|Savoir si nous joignons la bonne personne.|Knowing whether we reach the right person.
{}: het versturen van een code per sms. Ze krijgt enkel je nummer en de code.|{} : l'envoi d'un code par SMS. Cette société ne reçoit que ton numéro et le code.|{}: sending a code by text message. It only gets your number and the code.
{} is je code voor {}. Ze werkt een half uur. Geef ze aan niemand door.|{} est ton code pour {}. Il est valable une demi-heure. Ne le donne à personne.|{} is your code for {}. It works for half an hour. Do not share it with anyone.
Dit is je code voor TeamAssist.|Voici ton code pour TeamAssist.|This is your code for TeamAssist.
{} vraagt of dit e-mailadres van jou is.|{} demande si cette adresse e-mail est la tienne.|{} asks whether this email address is yours.
Kreeg je deze mail per vergissing? Ook dat kan je daar zeggen. De link werkt zeven dagen, en één keer.|Tu as reçu cet e-mail par erreur ? Tu peux aussi le dire là. Le lien fonctionne pendant sept jours, et une seule fois.|Did you get this email by mistake? You can say that there too. The link works for seven days, and once.
Doe je niets, dan verandert er niets.|Si tu ne fais rien, rien ne change.|If you do nothing, nothing changes.
Klopt je gsm-nummer nog?|Ton numéro de GSM est-il toujours correct ?|Is your mobile number still correct?
{} vraagt of {} je gsm-nummer is.|{} demande si {} est ton numéro de GSM.|{} asks whether {} is your mobile number.
Open in de app Mijn gegevens en tik bij je nummer op Bevestigen. Je krijgt dan een sms met een code. Klopt het nummer niet, verbeter het dan eerst.|Ouvre Mes données dans l'app et touche Confirmer à côté de ton numéro. Tu reçois alors un SMS avec un code. Le numéro n'est pas correct ? Corrige-le d'abord.|Open My details in the app and tap Confirm next to your number. You then get a text message with a code. If the number is wrong, correct it first.
aanmelden met een sms staat niet aan|la connexion par SMS n'est pas activée|signing in with a text message is not switched on
dat is geen gsm-nummer|ce n'est pas un numéro de GSM|that is not a mobile number
Hoort dat nummer bij iemand van de club, dan is er een code onderweg.|Si ce numéro appartient à quelqu'un du club, un code est en route.|If that number belongs to someone in the club, a code is on its way.
kies een antwoord|choisis une réponse|choose an answer
dat kan hier niet. Laat het weten aan de club|ce n'est pas possible ici. Préviens le club|that is not possible here. Let the club know
er vertrok net al een sms; wacht een minuut|un SMS vient déjà d'être envoyé ; attends une minute|a text message was just sent; wait a minute
dat waren al veel sms'en; probeer het morgen opnieuw|cela fait déjà beaucoup de SMS ; réessaie demain|that was already a lot of text messages; try again tomorrow
vandaag vertrekken er geen sms'en meer; probeer het morgen opnieuw|plus aucun SMS ne part aujourd'hui ; réessaie demain|no more text messages are sent today; try again tomorrow
de sms kon niet vertrekken; probeer het straks opnieuw|le SMS n'a pas pu partir ; réessaie plus tard|the text message could not be sent; try again later
een nummer bevestigen staat niet aan|la confirmation d'un numéro n'est pas activée|confirming a number is not switched on
vul eerst je gsm-nummer in|indique d'abord ton numéro de GSM|enter your mobile number first
je nummer is al bevestigd|ton numéro est déjà confirmé|your number is already confirmed
met een sms naar {}|avec un SMS au {}|with a text message to {}
niet van deze persoon|pas de cette personne|not this person's
Bevestigen: {}|Confirmer : {}|Confirm: {}
Enkel je gezin ziet dit. Wat je bij Altijd kiest, geldt bij elke training, tot je er bij een vaste training iets anders kiest. Is het één keer anders, kies dat dan in Mijn agenda bij die training.|Seule ta famille voit ceci. Ce que tu choisis sous Toujours vaut pour chaque entraînement, sauf si tu choisis autre chose pour un entraînement fixe. Une fois autrement ? Choisis-le alors dans Mon agenda, à cet entraînement.|Only your family sees this. What you choose under Always applies to every practice, unless you choose something else for a regular practice. Different just once? Then choose it in My calendar at that practice.
Altijd|Toujours|Always
Per training|Par entraînement|Per practice
Zoals altijd|Comme toujours|As always
Heen|Aller|There
dat trainingsmoment is er niet meer|ce moment d'entraînement n'existe plus|that practice time no longer exists
vanaf {}|à partir du {}|from {}
Zoek mijn lidnummer|Chercher mon numéro de membre|Find my member number
naam of gemeente|nom ou commune|name or town
De app zoekt bij Basketbal Vlaanderen op naam en geboortedatum. Van anderen bij die club bewaren we niets.|L'app cherche auprès de Basketbal Vlaanderen par nom et date de naissance. Nous ne gardons rien des autres membres de ce club.|The app searches Basketbal Vlaanderen by name and date of birth. We keep nothing about other people at that club.
Niet gevonden? Vul het nummer dan zelf in. De beheerders zien dat je dit zelf invulde. Maak de naam leeg om het weer te wissen.|Pas trouvé ? Indique alors le numéro toi-même. Les gestionnaires voient que tu l'as rempli toi-même. Vide le nom pour l'effacer.|Not found? Then fill in the number yourself. The admins can see that you filled this in yourself. Clear the name to remove it.
Even zoeken bij de bond…|Recherche auprès de la fédération…|Searching at the federation…
Gevonden en bewaard.|Trouvé et enregistré.|Found and saved.
kies eerst een club|choisis d'abord un club|choose a club first
die club staat niet bij de bond. Kies ze uit de lijst, of vul het lidnummer zelf in|ce club n'est pas connu de la fédération. Choisis-le dans la liste, ou indique le numéro toi-même|that club is not known to the federation. Choose it from the list, or fill in the number yourself
niet gevonden bij die club. Kijk de naam en de geboortedatum na, of vul het lidnummer zelf in|pas trouvé dans ce club. Vérifie le nom et la date de naissance, ou indique le numéro toi-même|not found at that club. Check the name and date of birth, or fill in the number yourself
er zijn er meer met die naam en geboortedatum. Vul het lidnummer zelf in|il y en a plusieurs avec ce nom et cette date de naissance. Indique le numéro toi-même|there is more than one with that name and date of birth. Fill in the number yourself
de bond antwoordt nu niet. Probeer het later opnieuw, of vul het lidnummer zelf in|la fédération ne répond pas pour l'instant. Réessaie plus tard, ou indique le numéro toi-même|the federation is not responding right now. Try again later, or fill in the number yourself
vul eerst de geboortedatum in: zonder kunnen we niet zeker zijn|indique d'abord la date de naissance : sans elle, nous ne pouvons pas être sûrs|fill in the date of birth first: without it we cannot be sure
dat was de laatste poging voor vandaag. Vul het lidnummer zelf in|c'était la dernière tentative pour aujourd'hui. Indique le numéro toi-même|that was the last attempt for today. Fill in the number yourself
Youth Official Mentor|Youth Official Mentor|Youth Official Mentor
Begeleidt een youth official bij een wedstrijd. Zegt zelf waar hij kan komen; de Youth Official Admin duidt aan. Fluit hij ook, geef dan ook die rol.|Accompagne un youth official lors d'un match. Indique lui-même où il peut venir ; le Youth Official Admin désigne. S'il siffle aussi, donne-lui aussi ce rôle.|Supports a youth official at a game. Says where they can come; the Youth Official Admin assigns. If they also officiate, give them that role too.
Mentor|Mentor|Mentor
MENTOR|MENTOR|MENTOR
Wat vul je in?|Que remplis-tu ?|What are you filling in?
Waar kan je een official begeleiden? De Youth Official Admin duidt daarna aan.|Où peux-tu accompagner un officiel ? Le Youth Official Admin désigne ensuite.|Where can you support an official? The Youth Official Admin then assigns.
Deze wedstrijden begeleid je. Lukt het niet, meld dat dan.|Tu accompagnes lors de ces matchs. Si ça ne va pas, signale-le.|You are the mentor at these games. If you can't make it, report it.
Waar kan je komen?|Où peux-tu venir ?|Where can you come?
Aangeduid als mentor|Désigné comme mentor|Assigned as mentor
nog geen 18|pas encore 18 ans|not yet 18
geen lidnummer|pas de numéro de membre|no member number
lid van een andere club|membre d'un autre club|member of another club
Ben je al aangesloten, ook bij een andere club? Vul dan je lidnummer in bij Mijn gegevens.|Tu es déjà affilié, même dans un autre club ? Remplis ton numéro de membre dans Mes données.|Already a member, even at another club? Enter your member number under My details.
Hoe sluit ik aan?|Comment m'affilier ?|How do I join?
Begeleiden als mentor|Accompagner comme mentor|Mentoring
Waar je een official kan begeleiden, en waar je dat doet.|Où tu peux accompagner un officiel, et où tu le fais.|Where you can mentor an official, and where you do.
Mentors aanduiden.|Désigner des mentors.|Assigning mentors.
Je bent aangeduid als mentor. Lukt dat niet meer, meld het in de app.|Tu es désigné comme mentor. Si ça ne va plus, signale-le dans l'app.|You are assigned as a mentor. If you can no longer do it, report it in the app.
Je aanduiding als mentor telt dus opnieuw. Lukt dat niet, meld het in de app.|Ta désignation comme mentor compte donc à nouveau. Si ça ne va pas, signale-le dans l'app.|So your assignment as mentor counts again. If you can't make it, report it in the app.
Je hoeft niet te komen als mentor.|Tu ne dois pas venir comme mentor.|You don't need to come as mentor.
Als mentor: in het tabblad "Beschikbaarheden", bij Mentor, zeg je bij welke wedstrijden je een official kan begeleiden. Word je aangeduid, dan krijg je daar bericht van.|Comme mentor : dans l'onglet « Disponibilités », sous Mentor, tu indiques lors de quels matchs tu peux accompagner un officiel. Si tu es désigné, tu reçois un message.|As a mentor: in the "Availability" tab, under Mentor, you say at which games you can mentor an official. If you are assigned, you get a message.
Mentor: {}|Mentor : {}|Mentor: {}
{} is mentor bij deze wedstrijd|{} est mentor lors de ce match|{} is the mentor at this game
Een ploegafgevaardigde moet minstens 18 jaar zijn. Ben je dat nog niet, laat het dan weten aan de begeleiding.|Un délégué d'équipe doit avoir au moins 18 ans. Si ce n'est pas ton cas, préviens le staff.|A team delegate must be at least 18. If you are not, let the team staff know.
als mentor, op het terrein om {}|comme mentor, sur le terrain à {}|as mentor, on the court at {}
{} begeleid je een official:|{} tu accompagnes un officiel :|{} you are mentoring an official:
een ploegafgevaardigde moet minstens 18 jaar zijn|un délégué d'équipe doit avoir au moins 18 ans|a team delegate must be at least 18
voor deze taak moet je aangesloten zijn bij Basketbal Vlaanderen, en er staat bij jou geen lidnummer|pour cette tâche, tu dois être affilié à Basketbal Vlaanderen, et tu n'as pas de numéro de membre dans l'app|for this task you must be a member of Basketbal Vlaanderen, and there is no member number for you in the app
een ploegafgevaardigde moet aangesloten zijn bij onze club, en jij bent aangesloten bij een andere|un délégué d'équipe doit être affilié à notre club, et tu es affilié à un autre|a team delegate must be a member of our club, and you are a member of another one
een ploegafgevaardigde moet minstens 18 jaar zijn, en deze persoon is dat nog niet|un délégué d'équipe doit avoir au moins 18 ans, et ce n'est pas encore le cas de cette personne|a team delegate must be at least 18, and this person is not
deze persoon heeft geen lidnummer van Basketbal Vlaanderen en kan deze taak dus niet doen|cette personne n'a pas de numéro de membre de Basketbal Vlaanderen et ne peut donc pas faire cette tâche|this person has no Basketbal Vlaanderen member number, so they can't do this task
een ploegafgevaardigde moet aangesloten zijn bij onze club, en deze persoon is aangesloten bij een andere|un délégué d'équipe doit être affilié à notre club, et cette personne est affiliée à un autre|a team delegate must be a member of our club, and this person is a member of another one
Een ploegafgevaardigde moet minstens 18 jaar zijn. Je geboortedatum staat niet in de app: ben je nog geen 18, geef de taak dan terug.|Un délégué d'équipe doit avoir au moins 18 ans. Ta date de naissance n'est pas dans l'app : si tu n'as pas encore 18 ans, rends la tâche.|A team delegate must be at least 18. Your date of birth is not in the app: if you are not yet 18, give the task back.
Een ploegafgevaardigde moet minstens 18 jaar zijn. Van deze persoon staat geen geboortedatum in de app.|Un délégué d'équipe doit avoir au moins 18 ans. La date de naissance de cette personne n'est pas dans l'app.|A team delegate must be at least 18. This person's date of birth is not in the app.
geen Youth Official Mentor|pas de Youth Official Mentor|not a Youth Official Mentor
je bent mentor bij deze wedstrijd; meld een probleem als het niet lukt|tu es mentor lors de ce match ; signale un problème si ça ne va pas|you are the mentor at this game; report a problem if you can't make it
Je begeleidt als mentor de youth officials bij:|Comme mentor, tu accompagnes les youth officials lors de :|As a mentor you support the youth officials at:
Wie er fluit, zie je in de app bij deze wedstrijd. Lukt het niet, meld dat dan daar.|Tu vois dans l'app qui siffle ce match. Si ça ne va pas, signale-le là.|You can see in the app who is officiating this game. If you can't make it, report it there.
Niet meer mentor: {} — {}|Plus mentor : {} — {}|No longer mentor: {} — {}
Je bent niet langer mentor bij {}.|Tu n'es plus mentor lors de {}.|You are no longer the mentor at {}.
Medewerkers met extra rechten|Collaborateurs avec des droits supplémentaires|Staff with extra rights
Vorige wedstrijden|Matchs précédents|Previous games
Volgende wedstrijden|Matchs suivants|Next games
Huidige rangschikking|Classement actuel|Current standings
Voorbije rangschikkingen|Classements précédents|Past standings
Sofie heeft een kind in de U12 en een in de U14.|Sofie a un enfant en U12 et un en U14.|Sofie has one child in the U12 and one in the U14.
Tom is hoofdcoach van de U14 en assistent bij de U12.|Tom est coach principal des U14 et assistant chez les U12.|Tom is head coach of the U14 and assistant with the U12.
Jonas fluit, is mentor en speelt zelf bij de heren.|Jonas siffle, est mentor et joue lui-même chez les messieurs.|Jonas officiates, is a mentor and plays for the men himself.
Beheerder|Administrateur|Administrator
Els beheert de hele club.|Els gère tout le club.|Els manages the whole club.
Demo van TeamAssist|Démo de TeamAssist|TeamAssist demo
Kijk rond in een club die niet bestaat. Alle namen, wedstrijden en berichten zijn verzonnen.|Découvre un club qui n'existe pas. Tous les noms, matchs et messages sont inventés.|Look around in a club that does not exist. All names, games and messages are made up.
Wachtwoord van de demo|Mot de passe de la démo|Demo password
Verder|Continuer|Continue
Met welke rol wil je rondkijken?|Avec quel rôle veux-tu découvrir l'app ?|Which role do you want to look around with?
Je kan alles proberen. Er vertrekt geen enkele mail of melding, en elke nacht begint de demo opnieuw.|Tu peux tout essayer. Aucun e-mail ni notification ne part, et la démo recommence chaque nuit.|You can try everything. No email or notification is sent, and the demo starts over every night.
Wie op hetzelfde moment kijkt, ziet ook wat jij wijzigt.|Ceux qui regardent en même temps voient aussi ce que tu modifies.|Anyone looking at the same time also sees what you change.
Alles terugzetten zoals het was|Tout remettre comme avant|Put everything back as it was
De demo is op dit moment gesloten.|La démo est fermée pour le moment.|The demo is closed at the moment.
De demo antwoordt even niet. Probeer het straks opnieuw.|La démo ne répond pas pour l'instant. Réessaie plus tard.|The demo is not responding right now. Try again later.
De demo staat weer zoals in het begin.|La démo est de nouveau comme au début.|The demo is back to how it started.
Demo: verzonnen gegevens.|Démo : données inventées.|Demo: made-up data.
Je kijkt als|Tu regardes en tant que|You are looking as
Andere rol|Autre rôle|Other role
te veel pogingen; probeer het over een kwartier opnieuw|trop de tentatives ; réessaie dans un quart d'heure|too many attempts; try again in fifteen minutes
dat wachtwoord klopt niet|ce mot de passe n'est pas correct|that password is not correct
onbekende rol|rôle inconnu|unknown role
de demo is gesloten|la démo est fermée|the demo is closed
geef eerst het wachtwoord van de demo|donne d'abord le mot de passe de la démo|enter the demo password first
kies eerst een rol|choisis d'abord un rôle|choose a role first
dat kan niet in de demo|ce n'est pas possible dans la démo|that is not possible in the demo
`;

export const KOLOM = { fr: 1, en: 2 };

/** Eén taal: Nederlands|vertaling, zoals public/js/vertaal.js ze leest. */
export const lijst = (taal) => REGELS.trim().split('\n').map((r) => r.split('|')).map((d) => `${d[0]}|${d[KOLOM[taal]]}`).join('\n');
