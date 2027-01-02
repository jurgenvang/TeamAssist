// Niet met de hand: de bron is src/lib/talen.js, en dan node tools/genereer-preload.mjs.
export const REGELS = `
- {} ({}) — op het terrein om {}|- {} ({}) — sur le terrain à {}
- {} {} {} - {} (nog {} nodig)|- {} {} {} - {} (encore {} nécessaire(s))
- {} tegen {}: {} — antwoord voor {}|- {} contre {} : {} — réponds avant {}
— andere plaats —|— autre lieu —
— correctie {}|— correction {}
— forfait|— forfait
— kies —|— choisir —
— niemand —|— personne —
— vrije locatie —|— lieu libre —
, en open de app daarna via dat icoon. Pas dan kan je hier meldingen aanzetten. Dat is een regel van Apple.|, puis ouvre l'app via cette icône. Ce n'est qu'alors que tu peux activer les notifications ici. C'est une règle d'Apple.
, jijzelf niet meegeteld|, sans te compter
, waarvan {} verwittigd|, dont {} averti
: {}e van {}|: {}e sur {}
. De coach ziet het meteen.|. Le coach le voit tout de suite.
. Je ziet er enkel wat bij jouw rol hoort.|. Tu n'y vois que ce qui correspond à ton rôle.
. Meld je daar aan en zet de app opnieuw op je beginscherm.|. Connecte-toi là et remets l'app sur ton écran d'accueil.
· {} keer aangeduid|· désigné {} fois
· vertrekt om {}|· départ à {}
'{}' is geen postcode: in België zijn het vier cijfers|« {} » n'est pas un code postal : en Belgique, il a quatre chiffres
'{}' is geen telefoonnummer: vul één nummer in, zoals +32 470 12 34 56|« {} » n'est pas un numéro de téléphone : indique un seul numéro, comme +32 470 12 34 56
"{}" gaat niet door? {} daar bericht van.|« {} » n'a pas lieu ? {} un message.
(coach)|(coach)
(je eigen ploegen)|(tes propres équipes)
(je hangt aan geen ploeg: je ziet ze allemaal)|(tu n'es lié à aucune équipe : tu les vois toutes)
(jouw ploeg)|(ton équipe)
(nog in te vullen)|(encore à remplir)
(via je ouder of de club)|(via ton parent ou le club)
(was {})|(avant {})
{} — bellen|{} — appeler
{} — correctie {}|{} — correction {}
{} — WhatsApp|{} — WhatsApp
{} · {} keer niet{} · {}|{} · {} fois absent{} · {}
{} 'Op de hoogte' stuurt je na elke ophaling één bericht als er iets veranderde: datum, uur, zaal of een uitslag.|{} « Me tenir au courant » t'envoie après chaque récupération un seul message si quelque chose a changé : date, heure, salle ou résultat.
{} ({} om {}) gaat niet door: er is forfait gegeven.|{} ({} à {}) n'a pas lieu : il y a eu forfait.
{} ({})|{} ({})
{} (ikzelf)|{} (moi-même)
{} (nog {} nodig)|{} (encore {} nécessaire(s))
{} (ouder)|{} (parent)
{} {} bewaard.|{} {} enregistré.
{} {} in die periode ook {}. Dat zeg je hiermee niet af: tik daar op Probleem melden.|{} {} dans cette période aussi {}. Ceci ne les annule pas : touche là Signaler un problème.
{} {} niet: {}.|{} {} non : {}.
{} {} om {}|{} {} à {}
{} {} verwittigd.{}|{} {} averties.{}
{} {} wil dat berichten van de club enkel nog naar {} zelf gaan, en niet meer ook naar de ouders.|{} {} veut que les messages du club n'aillent plus qu'à {}, et plus aux parents.
{} ↗|{} ↗
{} Aanduidingen van de bond tot de wedstrijd voorbij is.|{} Désignations de la fédération jusqu'à la fin du match.
{} aanduidingen vervallen|{} désignations annulées
{} aanduidingen wachten en vertrekken|{} présences attendent et partent
{} aanduidingen zijn|{} présences ne sont
{} afwezig zonder verwittigen|{} absent sans avertir
{} afwezig, verwittigd|{} absent, averti
{} al op afwezig en {} zo.|{} déjà absent et {} ainsi.
{} beslist wat er met je gegevens in TeamAssist gebeurt en is daarvoor verantwoordelijk.|{} décide de ce qui se passe avec tes données dans TeamAssist et en est responsable.
{} bestaande ouderkoppeling(en) staan niet meer in het bestand — die blijven staan tenzij je ze zelf ontkoppelt op het persoonsscherm.|{} lien(s) existant(s) avec un parent ne figurent plus dans le fichier — ils restent, sauf si tu les supprimes toi-même sur la fiche de la personne.
{} bij {} op {}|{} chez {} le {}
{} Daarna blijft het zonder je naam bewaard, voor de statistieken.|{} Ensuite, conservé sans ton nom, pour les statistiques.
{} De berichten gingen naar het testadres, niet naar de mensen zelf.|{} Les messages sont allés à l'adresse de test, pas aux personnes elles-mêmes.
{} geen bericht{}: verwittig hen zelf.|{} pas de message{} : avertis-les toi-même.
{} geen bericht{}.|{} pas de message{}.
{} gevolgde {}|{} suivis {}
{} heeft geen eigen e-mailadres: de berichten gaan altijd naar de ouders.|{} n'a pas d'adresse e-mail propre : les messages vont toujours aux parents.
{} hier niet (meer) afgezegd worden. Laat het de coach weten.|{} plus être annulées ici. Préviens le coach.
{} Is er plaats voor allebei, dan hoef je niets te doen.|{} S'il y a de la place pour les deux, tu n'as rien à faire.
{} is gesloten {}. {} daardoor niet door:|{} est fermé {}. {} donc pas lieu :
{} is gesloten: {} gaat niet door|{} est fermée : {} n'a pas lieu
{} is toch open {}. {} gewoon door:|{} est quand même ouvert {}. {} lieu normalement :
{} is toch open: {} gaat toch door|{} reste ouverte : {} a quand même lieu
{} is toegevoegd als ouder van {} en kreeg een bericht om zich aan te melden.|{} a été ajouté comme parent de {} et a reçu un message pour se connecter.
{} is toegevoegd als ouder van {}|{} a été ajouté comme parent de {}
{} Je eigen nummer delen kan bij Mijn gegevens.|{} Tu peux partager ton propre numéro dans Mes données.
{} Je ouder beslist hierover.|{} Ton parent décide.
{} jongens|{} garçons
{} meisjes|{} filles
{} minuten vooraf|{} minutes à l'avance
{} minuten|{} minutes
{} moet je fluiten:|{} tu dois siffler :
{} naar het testadres, niet naar de mensen zelf.|{} à l'adresse de test, pas aux personnes elles-mêmes.
{} niet bewaard: {}.|{} pas enregistré : {}.
{} niet geselecteerd|{} pas sélectionné
{} niets ingevuld|{} rien rempli
{} nieuw of bijgewerkt, {} ongewijzigd, {} handmatig gewijzigd (blijft staan), {} vakantie, {} zaalsluiting|{} nouveaux ou mis à jour, {} inchangés, {} modifiés à la main (restent), {} vacances, {} fermeture de salle
{} nieuwe ouderkoppelingen|{} nouveaux liens avec un parent
{} nog niet. Je ziet eerst wie het zijn.|{} pas encore. Tu vois d'abord qui c'est.
{} nu op aanwezig, en {} dus.|{} maintenant comme présent, donc {} aussi.
{} om {} — forfait, gaat niet door|{} à {} — forfait, n'a pas lieu
{} om {} — je staat weer als beschikbaar|{} à {} — tu es à nouveau disponible
{} om {}|{} à {}
{} ongelezen bericht{}|{1} message(s) non lu(s)
{} op {} gaat niet door.|{} le {} n'a pas lieu.
{} op afwezig.|{} comme absent.
{} op de hoogte houden|Tenir au courant pour {}
{} op een antwoord{}|{} une réponse{}
{} personen|{} personnes
{} plaatsen|{} places
{} ploeg{}|{1} équipe(s)
{} rij(en) met een fout, worden overgeslagen:|{} ligne(s) avec une erreur, ignorées :
{} rijdt niet mee|{} ne part pas avec cette voiture
{} rijdt niet meer naar {}|{} ne conduit plus à {}
{} rijdt niet meer naar de wedstrijd van {}. Je hebt dus geen plaats meer. Zoek in de app een andere auto, bij die wedstrijd in Mijn agenda.|{} ne conduit plus au match de {}. Tu n'as donc plus de place. Cherche dans l'app une autre voiture, à ce match dans Mon agenda.
{} spelers antwoordden|{} joueurs ont répondu
{} spelers zouden bijgewerkt worden|{} joueurs seraient mis à jour
{} spelers|{} joueurs
{} staat deze keer niet op de selectie.|{} n'est pas dans la sélection cette fois.
{} staat|{} est
{} te fluiten: kan {}? —|{} à siffler : {} peut ? —
{} te fluiten|{} à siffler
{} te laat|{} en retard
{} tegen {}|{} contre {}
{} thuis tegen {}: {}|{} à domicile contre {} : {}
{} tonen|Afficher {}
{} 12 uur tot {} 12 uur — {} van {} ploegen{}.|{} midi au {} midi — {} équipes sur {}{}.
{} tot {}|{} à {}
{} trainingen botsen met een thuiswedstrijd|{} entraînements en conflit avec un match à domicile
{} trainingen in {}|{} entraînements à {}
{} trainingen|{} entraînements
{} uit tegen {}: {}|{} en déplacement contre {} : {}
{} uitgesloten|{} exclu
{} uur{}|{} h{}
{} uur|{} heure(s)
{} van {} aangevinkt.|{} sur {} cochés.
{} van {} tot {}: {}|{} de {} à {} : {}
{} van {} tot {}|{} de {} à {}
{} van {} trainingen|{} entraînements sur {}
{} van {} verwittigd|{} sur {} avertis
{} van {}|{} de {}
{} van de bond|{} de la fédération
{} vanzelf zodra je weer internet hebt.|{} automatiquement dès que tu as à nouveau internet.
{} verwittigd.|{} averti(s).
{} verwittigd|{} averti(s)
{} voegde een losse training toe voor {}: {}.|{} a ajouté un entraînement isolé pour {} : {}.
{} volgen|Suivre {}
{} vraagt je toestemming|{} demande ton accord
{} vraagt om ze enkel nog naar {} te sturen. Geef je toestemming?|{} demande de ne plus les envoyer qu'à {}. Donnes-tu ton accord ?
{} vraagt:|{} demande :
{} vrij|{} libre(s)
{} wedstrijd(en) nog te beantwoorden|{} match(s) encore à répondre
{} wedstrijd(en) zonder scheidsrechter, {} tot {}|{} match(s) sans arbitre, du {} au {}
{} wedstrijden gewijzigd|{} matchs modifiés
{} wedstrijden zonder scheidsrechter dit weekend|{} matchs sans arbitre ce week-end
{} wedstrijden: je staat weer als beschikbaar|{} matchs : tu es à nouveau disponible
{} weer op een antwoord.|{} à nouveau une réponse.
{} wijzigingen bij de ploegen die je volgt|{} modifications chez les équipes que tu suis
{} wijzigingen|{} modifications
{} wil de berichten van de club niet meer naar de ouders laten gaan|{} ne veut plus que les messages du club aillent aux parents
{} zei{} al ja|{1} a (ont) déjà dit oui
{} zit dit seizoen nog in geen ploeg. Klopt dat niet, laat het de club weten.|{} n'est encore dans aucune équipe cette saison. Si c'est faux, préviens le club.
{} zo dadelijk.|{} bientôt.
{}, {} om {}|{}, {} à {}
{}, {}: {} traint van {} tot {}, en {} speelt er om {} tegen {}.|{}, {} : {} s'entraîne de {} à {}, et {} y joue à {} contre {}.
{}: {} om {} — antwoord {}|{} : {} à {} — répondre {}
{}: een rugnummer is 0, 00 of 1 tot 99|{} : un numéro de maillot est 0, 00 ou 1 à 99
{}: het is een andere dag, dus iedereen antwoordt opnieuw.|{} : c'est un autre jour, donc tout le monde répond à nouveau.
{}:|{} :
{}In de app antwoorden kan niet meer. {}Laat het de coach weten.|{}Répondre dans l'app n'est plus possible. {}Préviens le coach.
• {}|• {}
← Alle ploegen|← Toutes les équipes
← Programma|← Programme
1 aanduiding wacht en vertrekt|1 présence attend et part
1 persoon|1 personne
1 speler antwoordde|1 joueur a répondu
1 speler|1 joueur
1 training|1 entraînement
1 uur en 15 minuten vooraf|1 heure et 15 minutes à l'avance
1 uur en 30 minuten vooraf|1 heure et 30 minutes à l'avance
1 uur vooraf|1 heure à l'avance
1 wijziging|1 modification
120 dagen. De welkomstmail tot je vertrek.|120 jours. L'e-mail de bienvenue jusqu'à ton départ.
15 minuten vooraf|15 minutes à l'avance
24 seconden|24 secondes
24seconden|24 secondes
30 minuten vooraf|30 minutes à l'avance
45 minuten vooraf|45 minutes à l'avance
aan.|.
Aan|À
Aanduiding vervallen: {} — {}|Désignation annulée : {} — {}
Aanduiding vervallen|Désignation annulée
Aanduidingen van Basketbal Vlaanderen ook in mijn agendalink en herinneringen|Aussi les désignations de Basketbal Vlaanderen dans mon lien d'agenda et mes rappels
Aanduidingen|Désignations
aangeduid door Basketbal Vlaanderen|désigné par Basketbal Vlaanderen
Aangeduid: {} — {}|Désigné : {} — {}
aangeduid|désigné
Aangeduid|Désigné
Aangemaakt.|Créé.
Aangemeld met {}|Connecté avec {}
Aangetikt: {} aanwezig, {} afwezig, {} nog niet.|Cochés : {} présents, {} absents, {} pas encore.
Aanmelden als …|Se connecter comme …
Aanmelden als iemand anders|Se connecter comme quelqu'un d'autre
Aanmelden lukte niet. Vraag een nieuwe mail en probeer het opnieuw.|La connexion a échoué. Demande un nouvel e-mail et réessaie.
aanmelden vereist|connexion requise
Aanmelden|Se connecter
Aanwezig op het terrein om {}.|Présent sur le terrain à {}.
aanwezig|présent
Aanwezig|Présent
Aanwezigheden als bestand|Présences en fichier
Aanwezigheden, gemaakt op {}|Présences, établies le {}
Aanwezigheden|Présences
Aanwezigheid — training|Présence — entraînement
Aanwezigheid — wedstrijd|Présence — match
Aanwezigheid{} →|Présence{} →
Aanwezigheid|Présence
Aanwezigheidslijst afdrukken|Imprimer la liste de présence
Account bewaard{}. Laatst getest op {}.|Compte enregistré{}. Dernier test le {}.
Account van Basketbal Vlaanderen (niet verplicht)|Compte Basketbal Vlaanderen (facultatif)
Account van Basketbal Vlaanderen|Compte Basketbal Vlaanderen
achternaam|nom
Achternaam|Nom
actief|actif
activiteit kan|activité ne peut
activiteit staat|activité est
Activiteit toevoegen|Ajouter une activité
activiteit wacht|activité attend
activiteit|activité
Activiteit|Activité
activiteiten kunnen|activités ne peuvent
activiteiten staan|activités sont
activiteiten wachten|activités attendent
Activiteiten|Activités
Af en toe handig|Pratique de temps en temps
AFGELAST: {}|ANNULÉ : {}
Afgelast:|Annulé :
afgelast|annulé
Afgelasten of verplaatsen|Annuler ou déplacer
Afgelasten|Annuler l'activité
Afmelden|Se déconnecter
Afspraak bij een wedstrijd|Rendez-vous pour un match
Afwezig van {} tot en met {}|Absent du {} au {} inclus
afwezig, niet verwittigd|absent, non averti
afwezig, verwittigd|absent, averti
Afwezig: {}|Absent : {}
afwezig|absent
Afwezig|Absent
agenda als|agenda en
Agendalink enkel voor fluiten|Lien d'agenda uniquement pour l'arbitrage
Al een tijd niet gezien|Pas vu depuis un moment
al gespeeld, geen bericht|déjà joué, pas de message
Alles|Tout
Alles aanvinken|Tout cocher
Alles beantwoord{}.|Tout est répondu{}.
alles bezet|complet
Alles downloaden|Tout télécharger
Alles gelezen|Tout marquer comme lu
Alles van deze en volgende maand is beantwoord.|Tout est répondu pour ce mois et le suivant.
Alles van jezelf|Tout ce qui te concerne
Alles voor beheerders staat bij|Tout pour les gestionnaires se trouve sous
Als Youth Official Admin: in het tabblad "Aanduidingen" duid je aan wie welke wedstrijd fluit.|Comme Admin Youth Official : dans l'onglet « Désignations », tu désignes qui siffle quel match.
Als coach of coördinator: in het tabblad "Ploegen" zie je wie er komt, stel je de aanwezigheden vast en maak je de selectie.|Comme coach ou coordinateur : dans l'onglet « Équipes », tu vois qui vient, tu notes les présences et tu fais la sélection.
Als coach|En tant que coach
Als coördinator|En tant que coordinateur
Als IT Admin: in het tabblad "Beheer" staan het logboek, de geplande taken, de mails, de backup en de technische instellingen.|Comme Admin IT : l'onglet « Gestion » contient le journal, les tâches planifiées, les e-mails, la sauvegarde et les réglages techniques.
Als je dit leest, werken mails van TeamAssist.|Si tu lis ceci, les e-mails de TeamAssist fonctionnent.
Als official: in het tabblad "Beschikbaarheden" zeg je bij elke wedstrijd of je kan fluiten, ook als het nee is. Ja betekent dat je beschikbaar bent. Word je aangeduid, dan krijg je daar apart bericht van. Lukt het toch niet, meld dat dan bij die wedstrijd in de app.|Comme officiel : dans l'onglet « Disponibilités », tu dis pour chaque match si tu peux siffler, même si c'est non. Oui veut dire que tu es disponible. Si tu es désigné, tu reçois un message à part. Si ça ne va finalement pas, signale-le dans l'app à ce match.
Als official|En tant qu'officiel
Als ouder van een official: in het tabblad "Beschikbaarheden" kan je de beschikbaarheid van je kind invullen.|Comme parent d'un officiel : dans l'onglet « Disponibilités », tu peux remplir la disponibilité de ton enfant.
Als ouder: in "Mijn agenda" op het Overzicht staan de trainingen en wedstrijden van je kinderen. Je kan voor hen aangeven of ze komen.|Comme parent : sous « Mon agenda » dans l'Aperçu se trouvent les entraînements et matchs de tes enfants. Tu peux indiquer pour eux s'ils viennent.
Als ploegverantwoordelijke: in het tabblad "Ploegen" zie je wie er komt.|Comme responsable d'équipe : dans l'onglet « Équipes », tu vois qui vient.
Als ploegverantwoordelijke|En tant que responsable d'équipe
Als speler: in "Mijn agenda" op het Overzicht staan je trainingen en wedstrijden. Zeg bij elk of je komt, ook als het nee is.|Comme joueur : sous « Mon agenda » dans l'Aperçu se trouvent tes entraînements et matchs. Dis pour chacun si tu viens, même si c'est non.
Als Zaal Admin: in het tabblad "Beheer" staan de zalen met hun uren en sluitingen. Voegt een coach een losse training toe, dan krijg je bericht.|Comme Admin salles : l'onglet « Gestion » contient les salles avec leurs heures et fermetures. Si un coach ajoute un entraînement isolé, tu reçois un message.
Ander uur: {}, {}|Autre heure : {}, {}
Ander uur: {}|Autre heure : {}
ander|autre
andere reden|autre raison
Andere reden|Autre raison
Andere zaal: {}, {}|Autre salle : {}, {}
Andere zaal: {}|Autre salle : {}
Android: open {} in Chrome, tik op de drie puntjes en kies "App installeren" of "Toevoegen aan startscherm".|Android : ouvre {} dans Chrome, touche les trois points et choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».
Annuleren|Annuler
Antwoord op {}.|Réponds à {}.
antwoord vervalt|réponse expire
Antwoord: {}.|Réponse : {}.
Antwoorden kan niet meer: {}. Is er iets veranderd? Laat het de coach weten.|Répondre n'est plus possible : {}. Quelque chose a changé ? Préviens le coach.
Antwoorden kan tot {} om {}.|Tu peux répondre jusqu'au {} à {}.
Antwoorden kan tot {}.|Tu peux répondre jusqu'à {}.
antwoorden vervallen|réponses expirent
Antwoorden: {} komt, {} komt niet, {} zonder antwoord.|Réponses : {} viennent, {} ne viennent pas, {} sans réponse.
Antwoorden|Réponses
App installeren|Installer l'application
Assistent {} ({}): {}|Assistant {} ({}) : {}
Assistent-coach|Coach adjoint
band|lien
Basketbal Vlaanderen aanvaardt die gebruikersnaam of dat wachtwoord niet|Basketbal Vlaanderen n'accepte pas ce nom d'utilisateur ou ce mot de passe
Basketbal Vlaanderen antwoordt nu niet. Probeer het later opnieuw|Basketbal Vlaanderen ne répond pas pour l'instant. Réessaie plus tard
Basketbal Vlaanderen laat dit account nu niet toe. Meld je eerst aan op hun website en probeer het daarna opnieuw|Basketbal Vlaanderen n'autorise pas ce compte pour l'instant. Connecte-toi d'abord sur leur site, puis réessaie
Basketbal Vlaanderen, pdf|Basketbal Vlaanderen, pdf
Basketbal Vlaanderen: {}|Basketbal Vlaanderen : {}
Bedankt om het te laten weten.|Merci de nous l'avoir signalé.
Bedankt! {} staat nu in je agenda.|Merci ! {} est maintenant dans ton agenda.
Bedankt. Hieronder zie je wat ermee gebeurt.|Merci. Ci-dessous, tu vois ce qu'il en advient.
bedrag|montant
Begeleiding|Staff
Begeleidt één ploeg: aanwezigheden, selectie, trainingen wijzigen en berichten aan de ploeg.|Encadre une équipe : présences, sélection, modification des entraînements et messages à l'équipe.
Begin|Début
behalve jijzelf|sauf toi
Beheer|Gestion
Youth Official Admin|Admin Youth Official
Beheerders van de app kunnen ook via de databank en de reservekopie aan alles. Vulde je iets in voor een ander, of beheer je iets, dan staat daar bij dat jij het was. Een reservekopie die iemand bewaart, wordt niet mee opgeruimd.|Les gestionnaires de l'app ont aussi accès à tout via la base de données et la copie de sauvegarde. Si tu as rempli quelque chose pour quelqu'un d'autre ou si tu gères quelque chose, il y est noté que c'était toi. Une copie de sauvegarde que quelqu'un conserve n'est pas nettoyée.
Beheert de club: personen, rollen, ploegen, zalen en trainingen. Doet ook de techniek zolang er geen IT Admin is. Geef dit aan zo weinig mogelijk mensen.|Gère le club : personnes, rôles, équipes, salles et entraînements. S'occupe aussi de la technique tant qu'il n'y a pas de Admin IT. À donner au moins de personnes possible.
Beheert de officials: aanduiden, wedstrijden en vergoedingen. Geen personen of zalen.|Gère les officiels : désignations, matchs et indemnités. Pas de personnes ni de salles.
Beheert de zalen: zaaluren, sluitingen en rijtijden. Krijgt bericht als een coach een losse training toevoegt. Ziet geen personen.|Gère les salles : heures, fermetures et temps de trajet. Reçoit un message quand un coach ajoute un entraînement isolé. Ne voit pas les personnes.
Beide|Les deux
bekeken|examiné
Bekijken|Voir
bel|tél
bellen|appeler
Bepalen wat je in de app mag.|Déterminer ce que tu peux faire dans l'app.
Bericht aan:|Message à :
bericht ging|message est allé
Bericht van de club|Message du club
Bericht|Message
Berichten aan {} gaan enkel naar {}.|Les messages à {} ne vont qu'à {}.
Berichten aan {} gaan ook naar de ouders.|Les messages à {} vont aussi aux parents.
Berichten aan ouders|Messages aux parents
berichten gingen|messages sont allés
Berichten van de club gaan enkel naar jou, niet naar {}.|Les messages du club ne vont qu'à toi, pas à {}.
Berichten van de club gaan ook naar {}.|Les messages du club vont aussi à {}.
berichten via|messages par
Berichten|Messages
Beschikbaar|Disponible
bestaat niet|n'existe pas
Bestand met spelers en rollen|Fichier avec joueurs et rôles
Bevestigen|Confirmer
Bewaard: {}.{}|Enregistré : {}.{}
Bewaard: afwezig tot en met {}.|Enregistré : absent jusqu'au {} inclus.
Bewaard. {} op {}.|Enregistré. {} {}.
Bewaard. {}|Enregistré. {}
Bewaard.|Enregistré.
Bewaren|Enregistrer
Bezig …|Un instant …
Bezig met laden …|Chargement …
Bezig met uitzetten … Dit kan even duren. Hou de app open; hier komt te staan of het gelukt is.|Désactivation en cours … Cela peut prendre un moment. Garde l'app ouverte ; tu verras ici si ça a marché.
Bezig met versturen … Dit kan even duren.|Envoi en cours … Cela peut prendre un moment.
Bezig, stap {} van 3: {} … Dit kan een minuut duren. Hou de app open; hier komt te staan of het gelukt is.|En cours, étape {} sur 3 : {} … Cela peut prendre une minute. Garde l'app ouverte ; tu verras ici si ça a marché.
Bij {} vertrekt een mail later, want de daggrens is bereikt.|Pour {}, un e-mail part plus tard, car la limite du jour est atteinte.
Bij {} vertrekt minstens één mail later, want de daggrens is bereikt. Is het dringend, bel dan.|Pour {}, au moins un e-mail part plus tard, car la limite du jour est atteinte. Si c'est urgent, téléphone.
bij de bond: {}|à la fédération : {}
Bij de ploegen die je volgt in Mijn club:|Chez les équipes que tu suis dans Mon club :
Bij elke wedstrijd duid je dan aan wie meegaat. Spelers weten het pas als je publiceert.|Pour chaque match, tu indiques alors qui participe. Les joueurs ne le savent que quand tu publies.
bij Programma.|dans Programme.
Bij|Sous
Blijft met je naam bewaard, voor de boekhouding van de club.|Reste conservé avec ton nom, pour la comptabilité du club.
Broncode|Code source
Bus|Boîte
bv. Ploegfeest|p. ex. fête d'équipe
bv. vertrek aan de sporthal|p. ex. départ à la salle
Categorie|Catégorie
Cijfers|Chiffres
Cloudflare: de app en de databank.|Cloudflare : l'app et la base de données.
Club|Club
Club Admin|Admin club
Beschikbaarheden|Disponibilités
Coach|Coach
code uit de mail|code reçu par e-mail
Code uit de mail|Code reçu par e-mail
coördinator|coordinateur
Coördinator|Coordinateur
correctie {}: {} × {}|correction {} : {} × {}
correctie {}: {}|correction {} : {}
daar is niemand om te verwittigen|il n'y a personne à avertir
daarvan staan|dont sont
daarvan staat|dont est
Dag{},|Bonjour{},
Dag|Jour
Dames senioren|Dames seniors
Dan open je TeamAssist zoals elke andere app.{}|Tu ouvres alors TeamAssist comme n'importe quelle autre app.{}
dat e-mailadres staat al bij iemand anders|cette adresse e-mail appartient déjà à quelqu'un d'autre
dat gezegd op|dit le
dat is al gevraagd; de club bekijkt het|c'est déjà demandé ; le club examine
dat is al je adres|c'est déjà ton adresse
dat is de eigen club|c'est ton propre club
dat is geen e-mailadres|ce n'est pas une adresse e-mail
dat is je eigen adres|c'est ta propre adresse
dat is langer dan een jaar|c'est plus d'un an
dat is te lang|c'est trop long
dat kan enkel als je onder je eigen naam werkt|ce n'est possible que sous ton propre nom
dat kan enkel voor je eigen ploeg|ce n'est possible que pour ta propre équipe
Dat kan pas als elke ouder toestemming geeft. Antwoorden doe je in de app, bij Mijn voorkeuren.|Ce n'est possible que si chaque parent donne son accord. Tu réponds dans l'app, sous Mes préférences.
Dat lukt nu even niet. Probeer het straks opnieuw, of antwoord in de app.|Ça ne marche pas pour l'instant. Réessaie plus tard, ou réponds dans l'app.
dat lukt nu even niet|ça ne marche pas pour l'instant
Dat lukte niet: {}.|Ça n'a pas marché : {}.
Dat lukte niet: {}|Ça n'a pas marché : {}
Dat lukte niet.|Ça n'a pas marché.
dat mag enkel voor je minderjarig kind|ce n'est permis que pour ton enfant mineur
dat mag enkel voor jezelf of je minderjarig kind|ce n'est permis que pour toi-même ou ton enfant mineur
dat moment is al voorbij|ce moment est déjà passé
dat team bestaat niet in dit seizoen|cette équipe n'existe pas cette saison
Dat uur valt buiten de zaaluren van de club.|Cette heure est en dehors des heures de salle du club.
dat waren {} pogingen vandaag. Probeer het morgen opnieuw, zodat de bond je account niet afsluit|c'étaient {} tentatives aujourd'hui. Réessaie demain, pour que la fédération ne bloque pas ton compte
dat was de laatste poging voor vandaag; vraag de club om je adres te wijzigen|c'était la dernière tentative pour aujourd'hui ; demande au club de modifier ton adresse
Dat zijn gegevens over je gezondheid. Je hoeft ze niet te geven: kies „andere reden”, en laat de toelichting leeg.|Ce sont des données sur ta santé. Tu n'es pas obligé de les donner : choisis « autre raison » et laisse la précision vide.
datum|date
Datum|Date
de aanmeldpagina ziet er anders uit|la page de connexion a changé
De activiteit is afgelast.|L'activité est annulée.
De activiteit is bewaard.|L'activité est enregistrée.
de afspraak moet tussen 0 en {} minuten vooraf liggen|le rendez-vous doit être entre 0 et {} minutes à l'avance
De andere officials en de Youth Official Admins.|Les autres officiels et les Admins Youth Official.
De app en je berichten komen in deze taal. Wat een coach of de club zelf schrijft, wordt niet vertaald. De handleiding en de schermen voor beheerders zijn er enkel in het Nederlands.|L'app et tes messages arrivent dans cette langue. Ce qu'un coach ou le club écrit lui-même n'est pas traduit. Le mode d'emploi et les écrans des gestionnaires n'existent qu'en néerlandais.
De app is gemaakt door Jurgen van Geijstelen. © 2026.|L'app a été créée par Jurgen van Geijstelen. © 2026.
de app klaarzetten|préparer l'app
De app kon niet laden. Kijk je verbinding na en probeer opnieuw.|L'app n'a pas pu se charger. Vérifie ta connexion et réessaie.
De app laten werken zoals jij kiest.|Faire fonctionner l'app comme tu le choisis.
De app verbeteren en je laten weten wat ermee gebeurt.|Améliorer l'app et te dire ce qu'il en advient.
De app zet één cookie, om je aangemeld te houden. Je keuzes, zoals de donkere modus, blijven op je toestel. Ook je agenda en, als coach, de aanwezigheden van je ploeg blijven daar hoogstens zeven dagen staan, zodat de app zonder internet werkt. Afmelden wist dat. Het e-mailadres waarmee je je aanmeldt, blijft op dat toestel als suggestie tot je het op het aanmeldscherm weghaalt. Er zijn geen cookies voor reclame of statistieken, en dus ook geen melding daarover. Het logo van de club haalt je toestel op bij Basketbal Vlaanderen.|L'app place un seul cookie, pour te garder connecté. Tes choix, comme le mode foncé, restent sur ton appareil. Ton agenda aussi et, si tu es coach, les présences de ton équipe y restent au maximum sept jours, pour que l'app fonctionne sans internet. La déconnexion les efface. L'adresse e-mail avec laquelle tu te connectes reste sur cet appareil comme suggestion, jusqu'à ce que tu l'enlèves sur l'écran de connexion. Il n'y a pas de cookies publicitaires ou statistiques, donc pas d'avertissement non plus. Ton appareil récupère le logo du club chez Basketbal Vlaanderen.
De begeleiding duidde iemand anders aan.|Le staff a désigné quelqu'un d'autre.
De begeleiding maakte de taak weer vrij.|Le staff a libéré la tâche.
De begeleiding van alle ploegen|Le staff de toutes les équipes
De begeleiding van de ploeg en de beheerders.|Le staff de l'équipe et les gestionnaires.
De begeleiding van de ploeg kreeg hetzelfde bericht.|Le staff de l'équipe a reçu le même message.
De begeleiding, de ploeg en de beheerders.|Le staff, l'équipe et les gestionnaires.
De begeleiding, je ploeggenoten en hun ouders, en de beheerders.|Le staff, tes coéquipiers et leurs parents, et les gestionnaires.
De begeleiding; eens gepubliceerd ook de ploeg.|Le staff ; une fois publiée, aussi l'équipe.
de begeleiding|le staff
De beheerder van het platform TeamAssist, dat meerdere clubs delen. Die ziet geen leden, tenzij de club dat tijdelijk toelaat om te helpen.|Le gestionnaire de la plateforme TeamAssist, partagée par plusieurs clubs. Il ne voit pas les membres, sauf si le club le permet temporairement pour aider.
De beheerders van de app kunnen ook rechtstreeks aan de databank, om problemen op te lossen.|Les gestionnaires de l'app peuvent aussi accéder directement à la base de données, pour résoudre des problèmes.
De Youth Official Admins.|Les Admins Youth Official.
De beheerders zien je naam en antwoorden je zelf.|Les gestionnaires voient ton nom et te répondent eux-mêmes.
De beheerders. Een IT Admin ziet enkel technische regels, zonder je naam.|Les gestionnaires. Un Admin IT ne voit que des lignes techniques, sans ton nom.
De beheerders. Van een coach ook zijn ploeg.|Les gestionnaires. Pour un coach, aussi son équipe.
De beheerders.|Les gestionnaires.
De berichten die de app je stuurde.|Les messages que l'app t'a envoyés.
de bond|la fédération
De club beheren|Gérer le club
de club heeft dit niet voor jou aangezet|le club n'a pas activé ceci pour toi
De club heeft nog geen privacyverklaring gepubliceerd.|Le club n'a pas encore publié de déclaration de confidentialité.
De club kent je adres nu.|Le club connaît maintenant ton adresse.
de club of jezelf|le club ou toi
De club verstuurt nog geen berichten. Er is niets vertrokken.|Le club n'envoie pas encore de messages. Rien n'est parti.
De club voegde {} niet toe als ouder van {}. Heb je daar vragen over, neem dan contact op met de club.|Le club n'a pas ajouté {} comme parent de {}. Si tu as des questions, contacte le club.
De club voegde {} niet toe|Le club n'a pas ajouté {}
De club voegde je toe als ouder van {}. Je ziet nu de agenda en kan antwoorden in naam van je kind.|Le club t'a ajouté comme parent de {}. Tu vois maintenant l'agenda et tu peux répondre au nom de ton enfant.
De club volgt nog geen enkele ploeg in TeamAssist.|Le club ne suit encore aucune équipe dans TeamAssist.
De club volgt nog geen enkele ploeg.|Le club ne suit encore aucune équipe.
De club weet het. Je hoort het zodra je je kan aanmelden.|Le club est au courant. Tu seras averti dès que tu pourras te connecter.
De club wijzigde je adres.|Le club a modifié ton adresse.
de club|le club
De club|Le club
De code klopt niet (meer): {}|Le code n'est pas (ou plus) correct : {}
De databank van deze club is nog niet gekoppeld.|La base de données de ce club n'est pas encore liée.
De Financieel Admin en de beheerders.|L'Admin finances et les gestionnaires.
De handleiding staat onder je naam rechtsboven, en op {}/handleiding.html{}|Le mode d'emploi (en néerlandais) se trouve sous ton nom en haut à droite, et sur {}/handleiding.html{}
de hele club|tout le club
De hele club|Tout le club
De hele ploeg|Toute l'équipe
de laatste dag ligt voor de eerste|le dernier jour est avant le premier
De link staat op je klembord. Voeg hem toe als agenda-abonnement.|Le lien est dans ton presse-papiers. Ajoute-le comme abonnement d'agenda.
De losse training van {} gaat niet door: {}.|L'entraînement isolé de {} n'a pas lieu : {}.
De losse training van {} gaat toch door: {}.|L'entraînement isolé de {} a quand même lieu : {}.
De losse training van {} is verplaatst.|L'entraînement isolé de {} est déplacé.
de mail kon niet vertrekken; probeer het straks opnieuw|l'e-mail n'a pas pu partir ; réessaie plus tard
de officials|les officiels
De officials|Les officiels
de opgavetermijn is verstreken|le délai de réponse est dépassé
De ouders die meelezen, krijgen ze ook. In de mail staan knoppen om meteen te antwoorden. Dit kan één keer per dag.|Les parents qui lisent aussi le reçoivent également. L'e-mail contient des boutons pour répondre tout de suite. C'est possible une fois par jour.
De ploeg en de zaal regelen.|Organiser l'équipe et la salle.
De ploeg heeft dan al een andere training ({}–{}).|L'équipe a déjà un autre entraînement ({}–{}).
de ploeg heeft op dat uur al een training|l'équipe a déjà un entraînement à cette heure
De ploeg samenstellen.|Composer l'équipe.
De ploeg speelt dan zelf: om {} tegen {}.|L'équipe joue elle-même à ce moment : à {} contre {}.
De ploeg traint vanaf|L'équipe s'entraîne à partir du
De ploeg|L'équipe
De privacyverklaring laden lukt nu even niet. Probeer het straks opnieuw.|La déclaration de confidentialité ne peut pas être chargée pour l'instant. Réessaie plus tard.
De reden en de toelichting tot {} na het seizoen. De rest: {}|La raison et la précision jusqu'au {} après la saison. Le reste : {}
De selectie is niet meer gepubliceerd. Kijk ze na en publiceer ze opnieuw.|La sélection n'est plus publiée. Vérifie-la et publie-la à nouveau.
De selectie voor de wedstrijd van {} is bekend. Je staat er deze keer niet bij.|La sélection pour le match de {} est connue. Tu n'en fais pas partie cette fois.
De selectie was al gepubliceerd: publiceer opnieuw om iedereen te verwittigen.|La sélection était déjà publiée : publie à nouveau pour avertir tout le monde.
De taak is weer vrij.|La tâche est à nouveau libre.
de termijn moet tussen 0 en {} uur liggen|le délai doit être entre 0 et {} heures
De testpersoon krijgt geen welkomstmail.|La personne test ne reçoit pas d'e-mail de bienvenue.
de testpersoon rijdt niet: die komt in de echte lijsten|la personne test ne conduit pas : elle apparaîtrait dans les vraies listes
de toestemming|l'autorisation
De training gaat toch door.|L'entraînement a lieu quand même.
De training is afgelast.|L'entraînement est annulé.
De training is verplaatst.|L'entraînement est déplacé.
De training staat erbij.|L'entraînement est ajouté.
De training van {} gaat niet door|L'entraînement de {} n'a pas lieu
De training van {} gaat toch door|L'entraînement de {} a quand même lieu
De training van {} is verplaatst naar {}|L'entraînement de {} est déplacé au {}
De training van {} is verplaatst.|L'entraînement de {} est déplacé.
De training van {} om {} is verplaatst naar {}|L'entraînement de {} à {} est déplacé : {}
De training van {} op {} gaat niet door.{}|L'entraînement de {} du {} n'a pas lieu.{}
De training van {} was afgelast, maar gaat toch door: {}.{}|L'entraînement de {} était annulé, mais a quand même lieu : {}.{}
de volledige naam|le nom complet
De vraag ging naar {} ouder(s). Tot iedereen ja zegt, blijft het zoals het is.|La demande est allée à {} parent(s). Tant que tout le monde n'a pas dit oui, rien ne change.
De vraag staat open in het logboek tot je ze afhandelt.|La question reste ouverte dans le journal jusqu'à ce que tu la traites.
De website van de bond|Le site de la fédération
De website van de club kan bij de app opvragen wie welke wedstrijd fluit, met {}.|Le site du club peut demander à l'app qui siffle quel match, avec {}.
De wedstrijd van {} om {} in {} tegen {} gaat niet door|Le match du {} à {} à {} contre {} n'a pas lieu
De wedstrijd van {} om {} tegen {} gaat niet door|Le match du {} à {} contre {} n'a pas lieu
de wedstrijd van {} om {}|le match de {} à {}
De wedstrijd van {} van {} om {} in {} tegen {} gaat niet door.|Le match de {} du {} à {} à {} contre {} n'a pas lieu.
De wedstrijd van {} van {} om {} tegen {} gaat niet door.|Le match de {} du {} à {} contre {} n'a pas lieu.
de wedstrijd|le match
De wedstrijden, uitslagen en rangschikkingen komen van Basketbal Vlaanderen en blijven van hen. De gegevens van de leden zijn van de club, en geen deel van de app.|Les matchs, résultats et classements viennent de Basketbal Vlaanderen et leur appartiennent. Les données des membres appartiennent au club et ne font pas partie de l'app.
Alle {} terreinen zijn bezet: {}.|Les {} terrains sont tous occupés : {}.
De zaal is bezet: {} traint er van {} tot {}.|La salle est occupée : {} s'y entraîne de {} à {}.
De zaal is bezet: wedstrijd van {} om {}.|La salle est occupée : match de {} à {}.
De zaal is dan gesloten: {}.|La salle est alors fermée : {}.
De zaal is dan gesloten.|La salle est alors fermée.
De zaal is dan gesloten{}.|La salle est alors fermée{}.
Deel van de ploeg|Partie de l'équipe
Deze aanduidingen zijn ingetrokken:|Ces désignations ont été retirées :
Deze afwezigheid schrappen? Wat er nog moet komen, wacht dan weer op een antwoord.|Supprimer cette absence ? Ce qui doit encore venir attend alors à nouveau une réponse.
deze agendalink is niet (meer) geldig|ce lien d'agenda n'est pas (ou plus) valable
Deze bedrijven verwerken gegevens in onze opdracht:|Ces entreprises traitent des données pour notre compte :
Deze browser kan geen meldingen ontvangen. Je krijgt alles per mail.|Ce navigateur ne peut pas recevoir de notifications. Tu reçois tout par e-mail.
Deze en volgende maand staat er niets gepland.|Rien n'est prévu ce mois-ci ni le mois prochain.
Deze link werkt niet meer. Een link werkt één keer, en een uur lang. Vraag een nieuwe mail.|Ce lien ne fonctionne plus. Un lien fonctionne une seule fois, pendant une heure. Demande un nouvel e-mail.
Nog bezig. Is je internet traag, dan kan dit even duren.|Encore en cours. Si ta connexion est lente, cela peut prendre un moment.
Deze link werkt niet meer. Antwoord in de app.|Ce lien ne fonctionne plus. Réponds dans l'app.
Deze periode verwijderen?|Supprimer cette période ?
deze persoon speelt in geen enkele ploeg|cette personne ne joue dans aucune équipe
deze persoon speelt niet in deze ploeg|cette personne ne joue pas dans cette équipe
deze persoon speelt niet in dit team|cette personne ne joue pas dans cette équipe
deze persoon staat op inactief|cette personne est inactive
Deze ploeg heeft geen spelers.|Cette équipe n'a pas de joueurs.
Deze reeks stoppen? Bestaande trainingen blijven staan.|Arrêter cette série ? Les entraînements existants restent.
Deze selectie publiceren? Elke speler krijgt bericht of hij erbij is.|Publier cette sélection ? Chaque joueur reçoit un message disant s'il en fait partie.
Deze taak teruggeven? Dan kan iemand anders ze nemen.|Rendre cette tâche ? Quelqu'un d'autre pourra alors la prendre.
Deze training gaat|Cet entraînement n'a
Deze trainingen gaan|Ces entraînements n'ont
deze wedstrijd gaat niet door: er is forfait gegeven|ce match n'a pas lieu : il y a eu forfait
deze wedstrijd gaat niet door|ce match n'a pas lieu
deze wedstrijd is al begonnen of voorbij|ce match a déjà commencé ou est passé
deze wedstrijd is al voorbij|ce match est déjà passé
Deze wedstrijd is gewijzigd.|Ce match a été modifié.
deze wedstrijd staat niet in jouw lijst|ce match n'est pas dans ta liste
deze wedstrijd|ce match
Deze wedstrijden fluit je. Lukt het niet, meld dat dan.|Tu siffles ces matchs. Si ça ne va pas, signale-le.
Deze wedstrijden zijn gewijzigd.|Ces matchs ont été modifiés.
deze wedstrijden|ces matchs
die activiteit bestaat niet meer|cette activité n'existe plus
die activiteit bestaat niet|cette activité n'existe pas
die activiteit is al afgelast|cette activité est déjà annulée
die activiteit kan je niet wijzigen|tu ne peux pas modifier cette activité
die afwezigheid bestaat niet (meer)|cette absence n'existe pas (ou plus)
die auto is intussen vol of rijdt niet meer|cette voiture est entre-temps complète ou ne part plus
die code is niet meer geldig|ce code n'est plus valable
Die code klopt niet (meer).|Ce code n'est pas (ou plus) correct.
Die dag is een feestdag ({}), en de zaal is dan gewoonlijk dicht.|Ce jour est férié ({}), et la salle est alors généralement fermée.
die dag valt buiten het seizoen|ce jour est en dehors de la saison
die geboortedatum bestaat niet|cette date de naissance n'existe pas
die geboortedatum kan niet|cette date de naissance n'est pas possible
die periode is al voorbij|cette période est déjà passée
die persoon bestaat niet|cette personne n'existe pas
die ploeg bestaat niet in dit seizoen|cette équipe n'existe pas cette saison
die speelt niet in deze ploeg|cette personne ne joue pas dans cette équipe
die taak bestaat niet|cette tâche n'existe pas
die training bestaat niet|cet entraînement n'existe pas
die training is al afgelast|cet entraînement est déjà annulé
die training is al begonnen of voorbij|cet entraînement a déjà commencé ou est passé
die training is niet afgelast|cet entraînement n'est pas annulé
die wedstrijd bestaat niet|ce match n'existe pas
die zaal bestaat niet|cette salle n'existe pas
dinsdag|mardi
Dit bericht is voor {}.|Ce message est pour {}.
Dit doen we niet.|Nous ne le ferons pas.
Dit duurt langer dan gewoonlijk. Is je verbinding traag, wacht dan nog even.|C'est plus long que d'habitude. Si ta connexion est lente, patiente encore un peu.
dit gaat niet door|ceci n'a pas lieu
dit is al begonnen|ceci a déjà commencé
Dit is dringend|C'est urgent
Dit is een test: een beheerder was aangemeld als jou. Je hoeft niets te doen.|Ceci est un test : un gestionnaire était connecté à ta place. Tu n'as rien à faire.
Dit is een testmail. Je antwoord wordt niet bewaard.|Ceci est un e-mail de test. Ta réponse n'est pas enregistrée.
dit is niet jouw taak|ce n'est pas ta tâche
Dit is op deze installatie nog niet ingesteld.|Ce n'est pas encore configuré sur cette installation.
dit is op deze installatie nog niet ingesteld|ce n'est pas encore configuré sur cette installation
Dit is opgelost.|C'est résolu.
Dit is ter info.|À titre d'information.
Dit is wat er {} stond.|Voici ce qu'il y avait {}.
dit kan enkel een ouder van een speler van deze ploeg|seul un parent d'un joueur de cette équipe peut le faire
dit moet nog komen|ceci doit encore avoir lieu
dit onderdeel staat uit|cette partie est désactivée
Dit seizoen afgesloten:|Clôturé cette saison :
dit seizoen nog niet|pas encore cette saison
Dit staat op de planning.|C'est planifié.
Documenten|Documents
Documentenbibliotheek|Bibliothèque de documents
Doe dit op je telefoon.|Fais-le sur ton téléphone.
doen we niet|nous ne le ferons pas
donderdag|jeudi
donker|foncé
Donker|Foncé
Door Basketbal Vlaanderen. Lukt het niet, laat het dan aan de bond weten.|Par Basketbal Vlaanderen. Si ça ne va pas, préviens la fédération.
door de bond|par la fédération
door de club toegevoegd|ajouté par le club
door de club|par le club
Download het sjabloon voor deze ploeg — de gegevens die de bond al levert staan er vooraf in. Vul de ontbrekende kolommen aan en laad het bestand opnieuw in.|Télécharge le modèle pour cette équipe — les données que la fédération fournit déjà y figurent. Complète les colonnes manquantes et recharge le fichier.
Downloaden lukte niet ({}).|Le téléchargement a échoué ({}).
dubbel forfait|double forfait
DWF/aantekenaar|Marqueur (DWF)
E-mailadres wijzigen|Modifier l'adresse e-mail
E-mailadres|Adresse e-mail
Een aanduiding is|Une présence n'est
een achternaam is verplicht|un nom est obligatoire
Een andere ouder toevoegen|Ajouter un autre parent
Een bericht sturen|Envoyer un message
Eén bericht, om 19 uur op de avond voor de dag waarop het antwoorden sluit.|Un seul message, à 19 h la veille du jour où les réponses se ferment.
Een deel van deze bedrijven is Amerikaans. Gaan er gegevens buiten de Europese Unie, dan enkel met de waarborgen die de wet vraagt.|Une partie de ces entreprises est américaine. Si des données quittent l'Union européenne, c'est uniquement avec les garanties exigées par la loi.
Een eerder antwoord telt niet meer. Zeg in de app opnieuw of je komt.|Une réponse précédente ne compte plus. Dis à nouveau dans l'app si tu viens.
Een eerder antwoord telt niet meer. Zeg opnieuw of je komt: {}|Une réponse précédente ne compte plus. Dis à nouveau si tu viens : {}
Een fout, of iets wat je niet vindt.|Une erreur, ou quelque chose que tu ne trouves pas.
Een herinnering aan:|Un rappel à :
Een jaar. Wat nog opvolging vraagt, tot het afgehandeld is.|Un an. Ce qui demande encore un suivi, jusqu'à ce que ce soit réglé.
Een link waarmee Google Agenda, Apple Kalender of Outlook alles uit Mijn agenda toont: van jezelf, je kinderen en de ploegen die je begeleidt. Je agenda-app ververst zo'n abonnement pas na enkele uren, nooit meteen. Een afgelasting lees je dus eerst in je berichten.|Un lien avec lequel Google Agenda, Calendrier Apple ou Outlook affiche tout Mon agenda : de toi, de tes enfants et des équipes que tu encadres. Ton app d'agenda n'actualise un tel abonnement qu'après quelques heures, jamais tout de suite. Une annulation, tu la lis donc d'abord dans tes messages.
een meerderjarige beslist dit zelf|une personne majeure décide elle-même
Een nieuwe link maken? De oude stopt dan te werken, ook in je agenda-app.|Créer un nouveau lien ? L'ancien cesse alors de fonctionner, aussi dans ton app d'agenda.
een nog onbekende zaal|une salle encore inconnue
Een nummer is 0, 00 of 1 tot 99. Laat leeg wie er geen heeft.|Un numéro est 0, 00 ou 1 à 99. Laisse vide pour ceux qui n'en ont pas.
Een nummer staat er enkel bij wie dat zelf koos.|Un numéro n'apparaît que pour ceux qui l'ont choisi.
Eén of meer ploegen|Une ou plusieurs équipes
een ouder zet dit niet uit; het kind vraagt het, en elke ouder beantwoordt de vraag|un parent ne désactive pas ceci ; l'enfant le demande, et chaque parent répond à la demande
een reden is verplicht bij uitsluiten|une raison est obligatoire pour exclure
Een vast bedrag: {} Wat uitbetaald werd, blijft met je naam bewaard, voor de boekhouding van de club.|Un montant fixe : {} Ce qui a été payé reste conservé avec ton nom, pour la comptabilité du club.
een voornaam is verplicht|un prénom est obligatoire
Einde|Fin
Elke nacht maakt de app een versleutelde reservekopie, bij Cloudflare. Enkel de club kan ze openen. Na dertig dagen wordt ze gewist.|Chaque nuit, l'app fait une copie de sauvegarde chiffrée, chez Cloudflare. Seul le club peut l'ouvrir. Elle est effacée après trente jours.
Elke ouder gaf toestemming. Berichten van de club gaan voortaan enkel nog naar {}.|Chaque parent a donné son accord. Les messages du club ne vont désormais plus qu'à {}.
en {}|et {}
en met {}|jusqu'au {} inclus
en selectie|et sélection
en verwittigen|et avertir
En voor een wedstrijd?|Et pour un match ?
Enkel als je dit aanzet, zien de spelers, ouders en begeleiding van je ploeg (of die van je kind) je nummer. Handig om samen te rijden. De begeleiding zag het al.|Ce n'est que si tu actives ceci que les joueurs, parents et staff de ton équipe (ou de celle de ton enfant) voient ton numéro. Pratique pour le covoiturage. Le staff le voyait déjà.
Enkel de begeleiding|Seulement le staff
enkel de initialen|seulement les initiales
Enkel de spelers|Seulement les joueurs
enkel of je de rondleiding al zag|seulement si tu as déjà vu la visite guidée
enkel voor beheerders|seulement pour les gestionnaires
Enkel voor je kind zelf: er is afgesproken dat je zijn berichten niet meeleest.|Seulement pour ton enfant : il est convenu que tu ne lis pas ses messages.
er ging iets mis|quelque chose s'est mal passé
er is al een afwezigheid opgegeven van {} tot {}. Wijzig of schrap die eerst|une absence est déjà indiquée du {} au {}. Modifie-la ou supprime-la d'abord
Er is een mail met een code onderweg naar {}. Typ de code hierboven; de link in die mail gebruik je nu niet.|Un e-mail avec un code est en route vers {}. Tape le code ci-dessus ; n'utilise pas le lien de cet e-mail maintenant.
Er is een probleem gemeld bij {} voor de wedstrijd van {} om {}: {}|Un problème est signalé pour {} au match de {} à {} : {}
er is geen account bewaard|aucun compte n'est enregistré
er is geen actief seizoen ingesteld|aucune saison active n'est définie
Er is geen lidkaart: dit seizoen speel je bij geen ploeg.|Pas de carte de membre : tu ne joues dans aucune équipe cette saison.
er is geen ouder gekoppeld|aucun parent n'est lié
Er is nog geen bedrag ingesteld.|Aucun montant n'est encore fixé.
Er is nog niets gekozen.|Rien n'est encore choisi.
Er kan maar een aantal mails per dag weg. Een dringend bericht gaat voor. Gaat een training niet door, gebruik dan|Un nombre limité d'e-mails peut partir par jour. Un message urgent passe en priorité. Si un entraînement n'a pas lieu, utilise plutôt
Er komt een training bij voor {}: {}.{}|Un entraînement s'ajoute pour {} : {}.{}
Er kunnen vandaag niet genoeg mails meer weg: een deel vertrekt later. In de app staat het bericht meteen.{}|Il n'est plus possible d'envoyer assez d'e-mails aujourd'hui : une partie part plus tard. Dans l'app, le message est là tout de suite.{}
Er kunnen vandaag niet genoeg mails meer weg: een deel vertrekt later. In de app staat het bericht meteen.|Il n'est plus possible d'envoyer assez d'e-mails aujourd'hui : une partie part plus tard. Dans l'app, le message est là tout de suite.
Er rijdt nog niemand.|Personne ne conduit encore.
Er staan momenteel geen wedstrijden klaar. Zodra er iets is, verschijnt het hier.|Il n'y a pas de matchs pour le moment. Dès qu'il y a quelque chose, cela apparaît ici.
Er staan telefoonnummers op: laat de lijst niet rondslingeren.|Elle contient des numéros de téléphone : ne la laisse pas traîner.
Er staat deze maand niets gepland.|Rien n'est prévu ce mois-ci.
er staat geen vraag voor je open|aucune demande ne t'attend
Er staat in die periode nog niets te antwoorden. Wat er later bijkomt, komt vanzelf op afwezig.|Il n'y a encore rien à répondre dans cette période. Ce qui s'ajoute plus tard passe automatiquement à absent.
Er staat niets gepland.|Rien n'est prévu.
Er staat voorlopig niets gepland.|Rien n'est prévu pour l'instant.
Er stond nog niets om af te zeggen.|Il n'y avait encore rien à annuler.
er valt niets te kiezen|il n'y a rien à choisir
er valt niets te wijzigen|il n'y a rien à modifier
er verandert niets aan die training|rien ne change à cet entraînement
Er vertrekt geen bericht. De activiteit staat wel in ieders agenda.|Aucun message ne part. L'activité figure bien dans l'agenda de chacun.
er vertrok net al een mail; wacht een minuut|un e-mail vient de partir ; attends une minute
Er vertrok niets: de club heeft berichten nog uitgezet.|Rien n'est parti : le club n'a pas encore activé les messages.
er vertrok vandaag al een herinnering. Probeer het morgen opnieuw|un rappel est déjà parti aujourd'hui. Réessaie demain
Er was niets gewijzigd.|Rien n'a été modifié.
Er werkt iets niet|Quelque chose ne marche pas
Er zijn nog geen berichten. Wat de app je stuurt, komt hier.|Il n'y a pas encore de messages. Ce que l'app t'envoie arrive ici.
Er zijn nog geen vaste trainingsuren.|Il n'y a pas encore d'heures d'entraînement fixes.
er zijn vandaag al te veel vragen; spreek de club rechtstreeks aan|il y a déjà trop de demandes aujourd'hui ; adresse-toi directement au club
er zitten al {} mensen in je auto|il y a déjà {} personnes dans ta voiture
Erg: ik kan niet verder|Grave : je suis bloqué
Extra training op {}|Entraînement supplémentaire le {}
Extra training: {}, {}|Entraînement supplémentaire : {}, {}
Familie|Famille
Financieel Admin|Admin finances
Fluit ook wedstrijden vanaf U14.|Siffle aussi les matchs à partir des U14.
Fluit wedstrijden van de club tot en met U12.|Siffle les matchs du club jusqu'aux U12 compris.
Fluiten en de tafel|Arbitrage et table
Fluiten en taken|Arbitrage et tâches
Fluiten voor de bond|Arbitrage pour la fédération
Fluiten: {}|Arbitrage : {}
Fluiten: aangeduid|Arbitrage : désigné
Fluiten: beschikbaar|Arbitrage : disponible
Fluiten|Arbitrage
forfait bezoekers|forfait visiteurs
forfait thuisploeg|forfait équipe locale
FORFAIT: {}|FORFAIT : {}
Foto's mogen.|Les photos sont permises.
Foto's op de site, op sociale media en in het clubblad|Photos sur le site, les réseaux sociaux et dans le journal du club
Foto's|Photos
fout {}|erreur {}
Fout {}|Erreur {}
Fouten en misbruik kunnen nagaan.|Pouvoir rechercher les erreurs et les abus.
functie bij {}|fonction chez {}
Ga naar {} en vul dit e-mailadres in: {}|Va sur {} et indique cette adresse e-mail : {}
Gaat niet door — {}|N'a pas lieu — {}
Gaat niet door (forfait): {}|N'a pas lieu (forfait) : {}
Gaat niet door: {}.|N'a pas lieu : {}.
Gaat niet door: {}|N'a pas lieu : {}
gaat niet door|n'a pas lieu
Gaat toch door:|A lieu quand même :
gaat toch door|a quand même lieu
Geboortedatum (via je ouder of de club)|Date de naissance (via ton parent ou le club)
geboortedatum komt van|date de naissance fournie par
geboortedatum moet jjjj-mm-dd zijn|la date de naissance doit être au format aaaa-mm-jj
geboortedatum|date de naissance
Geboortedatum|Date de naissance
Gebruikersnaam bij Basketbal Vlaanderen|Nom d'utilisateur chez Basketbal Vlaanderen
geef de activiteit een naam|donne un nom à l'activité
geef een aantal plaatsen van 1 tot {}|indique un nombre de places de 1 à {}
geef een begin en een einde op|indique un début et une fin
geef een begin op, zoals 19:30|indique un début, comme 19:30
Geef je ze wel, dan zien enkel de begeleiding van je ploeg en de beheerders ze. We wissen ze op {} na het seizoen. Wil je ze vroeger weg, vraag het ons.|Si tu les donnes, seuls le staff de ton équipe et les gestionnaires les voient. Nous les effaçons le {} après la saison. Si tu veux les supprimer plus tôt, demande-le-nous.
geen adres|pas d'adresse
Geen antwoord ({})|Pas de réponse ({})
Geen antwoord gekregen. Kijk je verbinding na en probeer het nog eens.|Pas de réponse reçue. Vérifie ta connexion et réessaie.
geen antwoord. Kijk je verbinding na|pas de réponse. Vérifie ta connexion
geen antwoord|pas de réponse
Geen antwoord|Pas de réponse
Geen diploma|Pas de diplôme
geen e-mailadres|pas d'adresse e-mail
Geen foto's van:|Pas de photos de :
Geen foto's.|Pas de photos.
geen gsm-nummer|pas de numéro de GSM
Geen internet.{}|Pas d'internet.{}
geen internet|pas d'internet
Geen mail gekregen, of raak je niet binnen?|Pas reçu d'e-mail, ou tu n'arrives pas à te connecter ?
geen recht om iemand uit te sluiten op deze ploeg|pas le droit d'exclure quelqu'un de cette équipe
geen recht op deze actie|pas le droit de faire cette action
geen recht op deze activiteit|pas de droit sur cette activité
geen recht op deze ploeg|pas de droit sur cette équipe
geen rol|aucun rôle
geen scheidsrechter aangeduid|aucun arbitre désigné
Geen trainingen in de laatste {} weken.|Pas d'entraînements ces {} dernières semaines.
geen uitleg|aucune explication
geen uur tonen|ne pas afficher d'heure
geen verbinding|pas de connexion
Geen vervoer meer: {}|Plus de transport : {}
Geen wedstrijden van je ploegen in deze periode.|Pas de matchs de tes équipes dans cette période.
geen Youth Official|pas un Youth Official
GEEN ZAAL: {}|PAS DE SALLE : {}
GEEN ZAAL:|PAS DE SALLE :
Gegevens van|Données de
geheim: wie de sleutel heeft, leest de agenda|secret : qui a la clé lit l'agenda
Gekozen op {}. Je kan dit altijd wijzigen.|Choisi le {}. Tu peux toujours changer.
gekwetst|blessé
Gekwetst|Blessé
Geldt sinds {}.|En vigueur depuis le {}.
gelijk|égalité
Gelukt: de meldingen staan aan op dit toestel. Stuur een testbericht om het na te gaan.|C'est fait : les notifications sont activées sur cet appareil. Envoie un message de test pour vérifier.
Gelukt: de meldingen staan uit op dit toestel.|C'est fait : les notifications sont désactivées sur cet appareil.
Gemeente|Commune
gemeente|commune
Gemeld bij de beheerders.|Signalé aux gestionnaires.
gemeld probleem|problème signalé
Gemeld.|Signalé.
gepland|planifié
Gepubliceerd: elke speler kreeg bericht en ziet het in Mijn agenda. Wijzig je nog iets, publiceer dan opnieuw.|Publié : chaque joueur a reçu un message et le voit dans Mon agenda. Si tu modifies encore quelque chose, publie à nouveau.
Gepubliceerd. Elke speler krijgt bericht.|Publié. Chaque joueur reçoit un message.
Geschrapt. {}|Supprimé. {}
Geselecteerd|Sélectionné
gespeeld|joués
gevraagd als ouder|demandé en tant que parent
gevraagd, de club bekijkt het|demandé, le club examine
Gewijzigd: {}|Modifié : {}
gewijzigd|modifié
Gewist.|Effacé.
gewonnen|gagnés
Gsm (niet verplicht)|GSM (facultatif)
gsm|gsm
Gsm|GSM
Hallo {},|Bonjour {},
Hallo,|Bonjour,
Handleiding|Mode d'emploi
Heel nuttig|Très utile
Heren senioren|Messieurs seniors
Herinner wie nog niet antwoordde|Rappeler à ceux qui n'ont pas encore répondu
Herinnering de avond voor ik fluit|Rappel la veille au soir quand je siffle
Herinnering de ochtend zelf|Rappel le matin même
Herinnering: {} wedstrijden|Rappel : {} matchs
Herinnering: {}|Rappel : {}
Het aanmelden bij Basketbal Vlaanderen is gelukt, en je account is versleuteld bewaard in TeamAssist. Je kan het altijd wissen: open Mijn gegevens onder je naam.|La connexion à Basketbal Vlaanderen a réussi et ton compte est conservé chiffré dans TeamAssist. Tu peux toujours l'effacer : ouvre Mes données sous ton nom.
Het aanmelden bij Basketbal Vlaanderen is gelukt. Je account is versleuteld bewaard, en je krijgt hiervan ook een bericht.{}|La connexion à Basketbal Vlaanderen a réussi. Ton compte est conservé chiffré, et tu en reçois aussi un message.{}
het aanmelden bij Basketbal Vlaanderen werkt nu niet zoals verwacht. De beheerder kan het zien in het logboek|la connexion à Basketbal Vlaanderen ne fonctionne pas comme prévu pour l'instant. Le gestionnaire peut le voir dans le journal
Het aanmeldsysteem is even niet bereikbaar. Je blijft aangemeld; probeer het straks opnieuw.|Le système de connexion est momentanément inaccessible. Tu restes connecté ; réessaie plus tard.
het aanmeldsysteem is even niet bereikbaar|le système de connexion est momentanément inaccessible
het aanmeldsysteem is niet ingesteld|le système de connexion n'est pas configuré
Het aanmeldsysteem is nog niet ingesteld op deze installatie.|Le système de connexion n'est pas encore configuré sur cette installation.
Het account werkt nog.|Le compte fonctionne encore.
Het antwoorden voor een wedstrijd staat nu op 2 dagen ervoor, zodat je op tijd weet wie kan. Pas het aan als je dat anders wil, en bewaar.|Les réponses pour un match se ferment maintenant 2 jours avant, pour que tu saches à temps qui peut venir. Adapte si tu préfères autrement, et enregistre.
Het bericht ging naar het testadres, niet naar de mensen zelf.|Le message est allé à l'adresse de test, pas aux personnes elles-mêmes.
het bewaarde account is niet meer te lezen. Vul het opnieuw in|le compte enregistré n'est plus lisible. Remplis-le à nouveau
het bewaren|l'enregistrement
het einde ligt voor het begin|la fin est avant le début
het einde moet na het begin liggen|la fin doit être après le début
het inschrijven bij Apple of Google|l'inscription chez Apple ou Google
Het is ons nog niet gelukt om genoeg scheidsrechters te vinden voor {}:|Nous n'avons pas encore réussi à trouver assez d'arbitres pour {} :
het klaarzetten van de app|la préparation de l'app
het nummer van een minderjarige komt niet op de contactlijst|le numéro d'un mineur ne figure pas sur la liste de contacts
Het soort toestel en het adres waar meldingen heen gaan.|Le type d'appareil et l'adresse où vont les notifications.
Het testbericht lukte niet.|Le message de test a échoué.
het toestel houdt de inschrijving vast|l'appareil garde l'inscription
het vertrekuur klopt niet|l'heure de départ n'est pas correcte
Hier staan geen telefoonnummers.|Il n'y a pas de numéros de téléphone ici.
Hier vind je de trainingen, wedstrijden en berichten{}. We tonen je kort waar alles staat.|Ici tu trouves les entraînements, matchs et messages{}. Nous te montrons brièvement où tout se trouve.
Hoe doe je het nu?|Comment fais-tu maintenant ?
Hoe erg is het?|Est-ce grave ?
Hoe je aanmeldt, en wat je in de app doet.|Comment te connecter, et ce que tu fais dans l'app.
Hoe je de app en je berichten wil.|Comment tu veux l'app et tes messages.
Hoe je verwittigd wil worden|Comment tu veux être averti
Hoe nuttig zou het zijn?|À quel point serait-ce utile ?
Hoe vaak iemand dit seizoen al kwam. Wat de begeleiding aantikte, telt; staat er niets, dan het antwoord van de speler of ouder.|Combien de fois quelqu'un est déjà venu cette saison. Ce que le staff a coché compte ; sinon, la réponse du joueur ou du parent.
Hoelang vooraf is de ploeg ter plaatse?|Combien de temps à l'avance l'équipe est-elle sur place ?
Hoelang: {}|Combien de temps : {}
Hoeveel op de honderd trainingen iemand kwam. Hoe voller de kleur, hoe vaker. Een punt: niets ingevuld.|Sur cent entraînements, combien quelqu'un est venu. Plus la couleur est forte, plus il est venu. Un point : rien rempli.
Hoofdcoach {} ({}): {}|Coach principal {} ({}) : {}
Hoofdcoach|Coach principal
Hoofdmenu|Menu principal
hoogstens {} in één keer|au maximum {} à la fois
hoogstens {} tekens per veld|au maximum {} caractères par champ
hoogstens {} tekens|au maximum {} caractères
hoogstens 100 tekens per veld|au maximum 100 caractères par champ
hoogstens 1000 tekens|au maximum 1000 caractères
hoogstens 1500 tekens|1500 caractères au maximum
hou het bij duizend tekens|limite-toi à mille caractères
houd de reden korter dan {} tekens|la raison doit faire moins de {} caractères
houd de uitleg korter dan {} tekens|l'explication doit faire moins de {} caractères
houd het bericht korter dan {} tekens|le message doit faire moins de {} caractères
houd het onderwerp korter dan {} tekens|l'objet doit faire moins de {} caractères
Hulp vragen|Demander de l'aide
Iedereen aanwezig|Tout le monde présent
iedereen antwoordde al|tout le monde a déjà répondu
Iedereen die komt, heeft vervoer.|Tous ceux qui viennent ont un transport.
Iedereen was al aangetikt.|Tout le monde était déjà coché.
Iedereen zegt ja.|Tout le monde dit oui.
Iedereen|Tout le monde
iemand anders was net voor|quelqu'un d'autre t'a devancé
iemand anders|quelqu'un d'autre
Iemand kan niet verder in de app:|Quelqu'un est bloqué dans l'app :
Iets laten verbeteren of wissen|Faire corriger ou effacer quelque chose
Iets wat beter of anders kan.|Quelque chose qui peut être mieux ou différent.
Ik heb een idee|J'ai une idée
Ik heb een vraag|J'ai une question
Ik kan rijden|Je peux conduire
Ik rijd niet mee|Je ne pars pas avec cette voiture
Ik rijd niet meer|Je ne conduis plus
in {}|à {}
In de app zie je bij „Mijn gegevens” alles wat we over je bewaren, en kan je het downloaden.|Dans l'app, « Mes données » montre tout ce que nous conservons sur toi, et tu peux le télécharger.
In de app, onder je naam bij „Mijn gegevens”: aanpassen, alles zien, downloaden, of vragen om iets te verbeteren of te wissen.|Dans l'app, sous ton nom, dans « Mes données » : modifier, tout voir, télécharger, ou demander de corriger ou d'effacer quelque chose.
In een herinnering per mail staan knoppen om te antwoorden zonder aan te melden. Wie die mail heeft, kan ze gebruiken tot de antwoordtermijn voorbij is.|Un rappel par e-mail contient des boutons pour répondre sans se connecter. Qui a cet e-mail peut les utiliser jusqu'à la fin du délai de réponse.
In hetzelfde menu staat ook de|Le même menu contient aussi le
In jouw naam opvragen wat de bond aan jou toont.|Demander en ton nom ce que la fédération te montre.
In welke ploeg je speelt, per seizoen.|Dans quelle équipe tu joues, par saison.
Ingevuld. Tik nu enkel aan wie er niet is of te laat komt.|Rempli. Coche maintenant seulement ceux qui ne sont pas là ou sont en retard.
inhoud|contenu
Inlezen|Importer
inschrijven bij Apple of Google|inscrire chez Apple ou Google
Instellingen|Réglages
intern nummer|numéro interne
interne sleutel van de bond|clé interne de la fédération
intussen al beantwoord|déjà répondu entre-temps
Invullen voor|Remplir pour
iPhone of iPad: open {} in Safari, tik op het deelicoon (het vierkantje met de pijl omhoog) en kies "Zet op beginscherm".|iPhone ou iPad : ouvre {} dans Safari, touche l'icône de partage (le carré avec la flèche vers le haut) et choisis « Sur l'écran d'accueil ».
Is dat adres bij ons bekend, dan is er een link onderweg. Ze blijft een uur geldig.|Si nous connaissons cette adresse, un lien est en route. Il reste valable une heure.
Is er iets veranderd?|Quelque chose a changé ?
IT Admin|Admin IT
Ja, foto's mogen|Oui, les photos sont permises
ja|oui
Ja|Oui
Je aanduiding is daarom vervallen. Je hoeft niets te doen.|Ta désignation est donc annulée. Tu n'as rien à faire.
Je aanduiding voor {} is ingetrokken.|Ta désignation pour {} a été retirée.
Je aanmelding is verlopen. Meld je opnieuw aan.|Ta connexion a expiré. Connecte-toi à nouveau.
Je account daar wissen we apart, met de hand.|Nous y effaçons ton compte séparément, à la main.
Je account van Basketbal Vlaanderen is getest en bewaard.|Ton compte Basketbal Vlaanderen est testé et enregistré.
Je account van Basketbal Vlaanderen is ingesteld|Ton compte Basketbal Vlaanderen est configuré
Je account van Basketbal Vlaanderen uit TeamAssist wissen?|Effacer ton compte Basketbal Vlaanderen de TeamAssist ?
Je antwoord blijft staan. Kan je niet meer, pas het dan aan in de app.|Ta réponse reste valable. Si tu ne peux plus, modifie-la dans l'app.
Je antwoord|Ta réponse
Je begeleidt dit seizoen geen enkele ploeg.|Tu n'encadres aucune équipe cette saison.
Je bent aangeduid als official. Lukt dat niet meer, meld het in de app.|Tu es désigné comme officiel. Si ça ne va plus, signale-le dans l'app.
Je bent aangeduid voor {} bij {}.|Tu es désigné pour {} à {}.
Je bent aangeduid voor {} bij de wedstrijd van {} om {} tegen {}.|Tu es désigné(e) comme {} pour le match du {} à {} contre {}.
je bent aangeduid voor deze wedstrijd; meld een probleem als het niet lukt|tu es désigné pour ce match ; signale un problème si ça ne va pas
Je bent aangeduid voor:|Tu es désigné pour :
Je bent aangeduid|Tu es désigné
Je bent aangemeld, maar de app antwoordde met {}: {}.|Tu es connecté, mais l'app a répondu {} : {}.
Je bent aangemeld, maar dit adres is nog niet gekoppeld aan iemand in TeamAssist. Vraag hieronder hulp aan de club.|Tu es connecté, mais cette adresse n'est encore liée à personne dans TeamAssist. Demande de l'aide au club ci-dessous.
Je bent aangemeld, maar er is nog geen actief seizoen ingesteld. Zolang dat ontbreekt, kan de app niets tonen.|Tu es connecté, mais aucune saison active n'est encore définie. Sans cela, l'app ne peut rien afficher.
Je bent aangemeld, maar je hangt nog aan geen ploeg, kind of rol. Vraag de club om je te koppelen; tot dan zie je enkel Mijn club.|Tu es connecté, mais tu n'es encore lié à aucune équipe, aucun enfant ni aucun rôle. Demande au club de te lier ; en attendant, tu ne vois que Mon club.
je bent door de coach uitgesloten: {}|le coach t'a exclu : {}
je bent door de coach uitgesloten|le coach t'a exclu
Je bent erbij.|Tu en fais partie.
je bent geen ouder van deze persoon|tu n'es pas un parent de cette personne
je bent niet aangeduid voor deze wedstrijd|tu n'es pas désigné pour ce match
je bent niet meer aangemeld|tu n'es plus connecté
Je bent toegevoegd als ouder van {}|Tu as été ajouté comme parent de {}
Je berichten gaan nog altijd ook naar je ouders|Tes messages vont toujours aussi à tes parents
Je berichten gaan nu enkel nog naar jou|Tes messages ne vont plus qu'à toi
Je doet {} niet meer bij {}. {}|Tu ne fais plus {} à {}. {}
Je e-mailadres is gewijzigd|Ton adresse e-mail a été modifiée
Je eigen keuze.|Ton propre choix.
Je eigen kind telt mee in de plaatsen.|Ton propre enfant compte dans les places.
Je fluit {} om {} {}|Tu arbitres {} à {} {}
Je gaf door: {}|Tu as signalé : {}
je gaf vandaag al tien dingen door; morgen kan het weer|tu as déjà signalé dix choses aujourd'hui ; réessaie demain
je geboortedatum laat je door je ouder of de club aanpassen|demande à ton parent ou au club de modifier ta date de naissance
Je gebruikersnaam en wachtwoord bij de bond, versleuteld. Enkel als je ze zelf invult.|Ton nom d'utilisateur et ton mot de passe à la fédération, chiffrés. Seulement si tu les remplis toi-même.
je hebt al een taak bij deze wedstrijd|tu as déjà une tâche à ce match
Je hebt een taak bij deze wedstrijd. Lukt dat niet meer, meld het in de app.|Tu as une tâche à ce match. Si ça ne va plus, signale-le dans l'app.
Je hebt geantwoord|Tu as répondu
Je hebt geen rol in de club. Een speler of ouder heeft die ook niet nodig.|Tu n'as pas de rôle dans le club. Un joueur ou un parent n'en a pas besoin.
Je hebt meldingen voor deze site geblokkeerd. Zet ze terug aan in de instellingen van je browser, en kom dan hier terug.|Tu as bloqué les notifications de ce site. Réactive-les dans les réglages de ton navigateur, puis reviens ici.
Je hebt zelf geen trainingen, wedstrijden of taken. Wat je beheert, vind je in de andere tabbladen.|Tu n'as toi-même ni entraînements, ni matchs, ni tâches. Ce que tu gères se trouve dans les autres onglets.
Je hoeft dit niet in te vullen.|Tu n'es pas obligé de remplir ceci.
Je hun kalender tonen.|Te montrer leur calendrier.
Je idee, in één zin|Ton idée, en une phrase
Je kan dit nog wijzigen zolang je niet aangeduid bent.|Tu peux encore modifier tant que tu n'es pas désigné.
je kan enkel een plaats nemen voor jezelf of je kind|tu ne peux prendre une place que pour toi ou ton enfant
Je kan je nu aanmelden|Tu peux maintenant te connecter
Je kan voortaan terecht in TeamAssist, de app van {} voor trainingen, wedstrijden en officials.|Tu peux désormais utiliser TeamAssist, l'app de {} pour les entraînements, les matchs et les officiels.
je kijkt mee: dat kan je niet openen of wijzigen|tu regardes seulement : tu ne peux pas ouvrir ou modifier ceci
Je koos nog niet. Zolang je niets zegt, geldt dat niet als ja.|Tu n'as pas encore choisi. Tant que tu ne dis rien, ça ne vaut pas un oui.
Je krijgt een mail met een code. Typ ze in de app. Een wachtwoord is er niet.|Tu reçois un e-mail avec un code. Tape-le dans l'app. Il n'y a pas de mot de passe.
Je mag de code gebruiken, aanpassen en doorgeven, onder de voorwaarden van de Europese licentie EUPL-1.2.|Tu peux utiliser, adapter et transmettre le code, aux conditions de la licence européenne EUPL-1.2.
Je mag je gegevens inkijken, verbeteren, laten wissen en meenemen. Je mag ook vragen om ze minder te gebruiken, je verzetten tegen het gebruik, en een toestemming weer intrekken.|Tu peux consulter, corriger, faire effacer et emporter tes données. Tu peux aussi demander de les utiliser moins, t'opposer à leur utilisation et retirer une autorisation.
je mag niet namens deze persoon handelen|tu ne peux pas agir au nom de cette personne
je mag niet namens deze persoon invullen|tu ne peux pas répondre au nom de cette personne
Je meldt je voortaan aan met {}.|Tu te connectes désormais avec {}.
Je op de hoogte houden, en ze later kunnen nalezen.|Te tenir au courant, et pouvoir les relire plus tard.
Je ouder of kind, en de beheerders.|Ton parent ou ton enfant, et les gestionnaires.
je ploeg|ton équipe
Je ploeg|Ton équipe
Je rechten|Tes droits
Je rijdt niet meer? Wie bij jou meereed, krijgt daar bericht van.|Tu ne conduis plus ? Tes passagers en sont avertis.
Je staat er weer als beschikbaar.|Tu y es à nouveau noté comme disponible.
Je staat nu bij {}|Tu es maintenant lié à {}
Je staat op de selectie voor de wedstrijd van {}.{}|Tu es dans la sélection pour le match de {}.{}
Je staat weer als beschikbaar voor deze wedstrijd.|Tu es à nouveau noté comme disponible pour ce match.
Je staat weer als beschikbaar|Tu es à nouveau disponible
Je staat|Tu es
je stelde vandaag al drie vragen; de club antwoordt je|tu as déjà posé trois questions aujourd'hui ; le club te répondra
je stelde vandaag al vijf vragen; de club antwoordt je|tu as déjà posé cinq questions aujourd'hui ; le club te répondra
Je toont geen enkele ploeg. Kies ploegen met de knop hierboven.|Tu n'affiches aucune équipe. Choisis des équipes avec le bouton ci-dessus.
Je trainingen en wedstrijden in één keer afzeggen.|Annuler tes entraînements et matchs en une fois.
Je uitbetalen en de boekhouding.|Te payer, et la comptabilité.
Je veilig laten aanmelden zonder wachtwoord.|Te laisser te connecter en sécurité, sans mot de passe.
Je vergoeding als coach voor {}:|Ton indemnité de coach pour {} :
Je vergoeding als coach voor {}|Ton indemnité de coach pour {}
Je vergoeding voor {}|Ton indemnité pour {}
Je vindt dit ook terug in de app bij Mijn vergoeding.|Tu retrouves ceci aussi dans l'app sous Mon indemnité.
Je voornaam en naam|Ton prénom et ton nom
Je vraag|Ta question
je vroeg er vandaag al genoeg; probeer het morgen opnieuw|tu en as déjà demandé assez aujourd'hui ; réessaie demain
Je vroeg om ze uit te zetten: {}.|Tu as demandé de les désactiver : {}.
je wachtwoord klopt, maar Basketbal Vlaanderen vraagt nog iets, zoals nieuwe voorwaarden. Meld je eerst aan op hun website en probeer het daarna opnieuw|ton mot de passe est correct, mais Basketbal Vlaanderen demande encore quelque chose, comme de nouvelles conditions. Connecte-toi d'abord sur leur site, puis réessaie
Je wachtwoord wordt meteen getest bij Basketbal Vlaanderen en daarna versleuteld bewaard. Niemand krijgt het in de app te zien, en je kan het altijd wissen. Gebruik een wachtwoord dat je nergens anders gebruikt. Meld je je daar aan met Google, Apple, Facebook of Microsoft, dan kan dit niet.|Ton mot de passe est testé tout de suite auprès de Basketbal Vlaanderen, puis conservé chiffré. Personne ne le voit dans l'app et tu peux l'effacer à tout moment. Utilise un mot de passe que tu n'utilises nulle part ailleurs. Si tu te connectes là-bas avec Google, Apple, Facebook ou Microsoft, ce n'est pas possible.
Je zei nog niet of je komt:|Tu n'as pas encore dit si tu viens :
Je zei nog niet of je komt. Antwoorden kan meteen hier, zonder aan te melden:|Tu n'as pas encore dit si tu viens. Tu peux répondre directement ici, sans te connecter :
Je ziet eerst wie bericht krijgt. Er vertrekt nog niets.|Tu vois d'abord qui reçoit un message. Rien ne part encore.
Je ziet eerst wie het krijgt. Er vertrekt nog niets.|Tu vois d'abord qui le reçoit. Rien ne part encore.
Je|Tu
Jij doet {} bij deze wedstrijd? De ploeg ziet dan je naam.|Tu fais {} à ce match ? L'équipe verra ton nom.
Jij en de beheerders. Je naam, lidnummer en gsm ook de begeleiding van je ploeg; ben je ouder van een minderjarige speler, dan ziet zijn begeleiding je naam en gsm. Je naam ook je ploeggenoten en hun ouders.|Toi et les gestionnaires. Ton nom, ton numéro de membre et ton GSM : aussi le staff de ton équipe ; si tu es parent d'un joueur mineur, son staff voit ton nom et ton GSM. Ton nom : aussi tes coéquipiers et leurs parents.
Jij en de beheerders.|Toi et les gestionnaires.
Jij en je ouders. De begeleiding van de ploeg en de beheerders zien ze bij elke training en wedstrijd.|Toi et tes parents. Le staff de l'équipe et les gestionnaires les voient à chaque entraînement et match.
Jij rijdt|Tu conduis
Jij ziet je gebruikersnaam. Het wachtwoord toont de app aan niemand.|Toi, tu vois ton nom d'utilisateur. L'app ne montre le mot de passe à personne.
Jij, en je ouders als zij meelezen.|Toi, et tes parents s'ils lisent aussi.
jij|toi
jijzelf of je ouder|toi-même ou ton parent
Jouw rollen|Tes rôles
jouw@adres.be|ton@adresse.be
Kan het niet wachten, ga dan terug en vink|Si ça ne peut pas attendre, reviens en arrière et coche
Kan iemand van de ploeg inspringen — een ouder, of een speler met een scheidsrechterscursus? Laat het dan weten aan {}.|Quelqu'un de l'équipe peut-il dépanner — un parent, ou un joueur qui a suivi un cours d'arbitre ? Préviens alors {}.
Kan iemand van de ploeg inspringen — een ouder, of een speler met een scheidsrechterscursus?|Quelqu'un de l'équipe peut-il dépanner — un parent, ou un joueur avec une formation d'arbitre ?
Kan je niet, meld dat dan in de app bij deze wedstrijd — niet door gewoon niet te komen opdagen.|Si tu ne peux pas, signale-le dans l'app à ce match — ne te contente pas de ne pas venir.
kanaal|canal
kies een begin en een einde|choisis un début et une fin
kies een zaal of vul een plaats in|choisis une salle ou indique un lieu
Kies eerst een bestand.|Choisis d'abord un fichier.
Kies eerst een dag.|Choisis d'abord un jour.
kies eerst waarover het gaat|choisis d'abord de quoi il s'agit
kies hoe erg het is|choisis si c'est grave
kies hoe nuttig het is|choisis à quel point c'est utile
Kies je enkel meldingen, zet ze dan hieronder ook aan op je toestel. Komt er op geen enkel toestel een melding aan, dan krijg je het bericht toch per mail.|Si tu choisis seulement les notifications, active-les aussi ci-dessous sur ton appareil. Si aucune notification n'arrive sur aucun appareil, tu reçois quand même le message par e-mail.
kies je of je berichten per mail of als melding krijgt.|tu choisis de recevoir tes messages par e-mail ou en notification.
kies minstens een ploeg|choisis au moins une équipe
kies opnieuw als wie je wil werken|choisis à nouveau en tant que qui tu veux travailler
Kies|Choisis
Kijk eerst bij je ongewenste mail. Staat er niets, dan kent de club|Regarde d'abord dans tes courriers indésirables. S'il n'y a rien, le club ne connaît peut-être pas
Kijken als …|Voir comme …
Kijkt mee bij één ploeg, regelt haar instellingen en stuurt berichten. Geen selectie en geen aanwezigheden vaststellen.|Suit une équipe, gère ses réglages et envoie des messages. Pas de sélection ni de présences.
kind|enfant
Kinderen|Enfants
Klaar.|C'est fait.
Klaar|Terminé
Klad: enkel de begeleiding ziet dit tot je publiceert.|Brouillon : seul le staff voit ceci jusqu'à la publication.
Klein: het stoort|Léger : c'est gênant
Kom je, {}?|Tu viens, {} ?
Kom je? {} keer nog geen antwoord|Tu viens ? {} fois pas encore de réponse
Kom je? {}, {} om {}|Tu viens ? {}, {} à {}
Kom je? {}, {}|Tu viens ? {}, {}
Kom je?|Tu viens ?
Komt {}?|{} vient ?
Komt er een andere zaal of een ander uur, dan hoor je dat.|S'il y a une autre salle ou une autre heure, tu en seras averti.
Komt erbij:|S'ajoute :
komt niet{}|ne vient pas{}
Komt niet|Ne vient pas
komt van|vient de
Komt|Vient
Kopiëren lukte niet vanzelf. De link is geselecteerd: kopieer hem zelf.|La copie automatique a échoué. Le lien est sélectionné : copie-le toi-même.
Kort|En bref
krap bij {}, de komende twee weekends.|en manque chez {}, ces deux prochains week-ends.
krap bij de {} de komende twee weekends.|en manque chez les {} ces deux prochains week-ends.
Krijgt geen mail, want er is geen adres: {}.|Ne reçoit pas d'e-mail, faute d'adresse : {}.
Kwam er niets aan, kijk dan na of het adres juist is. Misschien staat het al bij iemand anders in de club.|Si rien n'arrive, vérifie l'adresse. Elle appartient peut-être déjà à quelqu'un d'autre au club.
Laat het dan weten aan {}.|Fais-le alors savoir à {}.
Laat het dan weten aan de club.|Fais-le alors savoir au club.
Laat weten of je komt|Dis si tu viens
laatst op {}|dernière fois le {}
Laatste dag (als het langer duurt)|Dernier jour (si ça dure plus longtemps)
Laden lukte niet ({}).|Le chargement a échoué ({}).
Laden lukte niet: {}|Le chargement a échoué : {}
Laden…|Chargement…
Langer weg? Dat geef je in één keer op bij|Absent plus longtemps ? Indique-le en une fois sous
Langer weg? Geef een periode op|Absent plus longtemps ? Indique une période
Langere afwezigheden|Absences prolongées
Langere afwezigheid opgeven|Signaler une absence prolongée
Langere afwezigheid sluiten|Fermer l'absence prolongée
Langere afwezigheid|Absence prolongée
Lastig: het lukt met een omweg|Embêtant : ça marche avec un détour
lees meer|lire plus
Let op: {}|Attention : {}
Let op: dit account heeft bij de bond een ander lidnummer dan jij in TeamAssist. Is het wel van jou?|Attention : ce compte a à la fédération un autre numéro de membre que toi dans TeamAssist. Est-ce bien le tien ?
Let op: dit is verplaatst. Hierboven staat het nieuwe moment.|Attention : ceci a été déplacé. Le nouveau moment figure ci-dessus.
Let op:|Attention :
Licht of donker|Clair ou foncé
licht|clair
Licht|Clair
lidnr. {}|n° de membre {}
Lidnummer bij Basketbal Vlaanderen: {}|Numéro de membre chez Basketbal Vlaanderen : {}
lidnummer|numéro de membre
Lidnummer|Numéro de membre
Liever de code intypen dan op de link klikken?|Tu préfères taper le code plutôt que cliquer sur le lien ?
Liever in de app? {}|Plutôt dans l'app ? {}
Lijst verversen|Actualiser la liste
lijst|liste
Lijst|Liste
Link kopiëren|Copier le lien
Link tonen|Afficher le lien
locatie volgt nog|lieu encore à préciser
locatie volgt|lieu à confirmer
Locatie|Lieu
Logboek|Journal
Losse training {}: {}, {}|Entraînement isolé {} : {}, {}
Maand|Mois
maandag|lundi
Mag voor één ploeg hetzelfde als een coach.|Peut faire la même chose qu'un coach pour une équipe.
mail die nog vertrekt|e-mail encore à envoyer
Mail: mislukt. De reden staat in het logboek van de beheerder.|E-mail : échec. La raison figure dans le journal du gestionnaire.
Mail: niet verstuurd, want de club heeft geen e-mailadres van je.|E-mail : pas envoyé, car le club n'a pas d'adresse e-mail de toi.
Mail: niet verstuurd, want je vroeg er al te veel. Probeer het over een uur opnieuw.|E-mail : pas envoyé, car tu en as déjà demandé trop. Réessaie dans une heure.
Mail: verstuurd, maar naar het testadres van de club. Berichten worden nog omgeleid.|E-mail : envoyé, mais à l'adresse de test du club. Les messages sont encore redirigés.
Mail: verstuurd. Kijk ook bij je ongewenste mail.|E-mail : envoyé. Regarde aussi dans tes courriers indésirables.
Mail: vertrekt later. Er zijn vandaag al bijna zoveel mails verstuurd als er kunnen.|E-mail : part plus tard. Presque tous les e-mails possibles aujourd'hui ont déjà été envoyés.
Mail|E-mail
Meer info|Plus d'infos
Meer lezen|Lire plus
MEER UITLEG|PLUS D'EXPLICATIONS
Meld je aan met {}:|Connecte-toi avec {} :
Melding op het toestel|Notification sur l'appareil
Melding: geen enkel toestel bereikbaar. Zet meldingen uit en opnieuw aan.|Notification : aucun appareil joignable. Désactive puis réactive les notifications.
Melding: geen enkel toestel ingeschreven. Tik eerst op Meldingen aanzetten.|Notification : aucun appareil inscrit. Touche d'abord Activer les notifications.
Melding: geweigerd door Apple of Google. De reden staat in het logboek van de beheerder.|Notification : refusée par Apple ou Google. La raison figure dans le journal du gestionnaire.
Melding: verstuurd naar {} toestel{}.|Notification : envoyée à {1} appareil(s).
meldingen aanzetten mislukt|l'activation des notifications a échoué
Meldingen aanzetten|Activer les notifications
Meldingen op dit toestel|Notifications sur cet appareil
Meldingen op je telefoon zet je aan bij "Mijn voorkeuren", onder je naam rechtsboven.|Tu actives les notifications sur ton téléphone dans « Mes préférences », sous ton nom en haut à droite.
Meldingen over de app|Signalements sur l'app
Meldingen staan aan op dit toestel.|Les notifications sont activées sur cet appareil.
Meldingen staan uit op dit toestel.|Les notifications sont désactivées sur cet appareil.
Meldingen sturen, als je dat aanzet.|Envoyer des notifications, si tu les actives.
Meldingen zijn op deze installatie nog niet ingesteld. Je krijgt alles per mail.|Les notifications ne sont pas encore configurées sur cette installation. Tu reçois tout par e-mail.
Meldt iemand zich aan met een e-mailadres dat we niet kennen, of vraagt iemand hulp bij het aanmelden, dan bewaren we dat adres, en de naam als die ingevuld is, tot {} dagen na de laatste poging. Van scheidsrechters die geen lid zijn, bewaren we enkel de naam bij hun wedstrijd, zoals de bond die doorgeeft.|Si quelqu'un se connecte avec une adresse e-mail que nous ne connaissons pas, ou demande de l'aide pour se connecter, nous conservons cette adresse, et le nom s'il est rempli, jusqu'à {} jours après la dernière tentative. Des arbitres qui ne sont pas membres, nous ne conservons que le nom lors de leur match, tel que la fédération le transmet.
Met dit adres meld je je aan. We sturen eerst een code naar het nieuwe adres; pas als je die intypt, verandert er iets.|Tu te connectes avec cette adresse. Nous envoyons d'abord un code à la nouvelle adresse ; rien ne change tant que tu ne l'as pas tapé.
mezelf|moi-même
Mijn agenda in je eigen agenda-app|Mon agenda dans ta propre app d'agenda
Mijn agenda|Mon agenda
Mijn auto aanpassen|Modifier ma voiture
Mijn berichten|Mes messages
Mijn club — {}|Mon club — {}
Mijn club|Mon club
Mijn gegevens|Mes données
Mijn gsm-nummer op de contactlijst van de ploeg|Mon numéro de GSM sur la liste de contacts de l'équipe
Mijn gsm-nummer tonen aan wie samen met mij fluit|Montrer mon numéro de GSM à la personne qui siffle avec moi
Mijn lidkaart|Ma carte de membre
Mijn naam bij de bond|Mon nom à la fédération
Mijn ploegen|Mes équipes
Mijn vergoeding|Mon indemnité
Mijn voorkeuren|Mes préférences
Mislukt|Échec
misschien niet. Vul je naam in, dan kijkt een beheerder het na. Je naam en adres verdwijnen na een maand uit die lijst.|. Indique ton nom et un gestionnaire vérifiera. Ton nom et ton adresse disparaissent de cette liste après un mois.
Moeten we iets herstellen, dan gebruiken we een reservekopie. Wie intussen gewist is, zetten we daarbij niet terug. Daarvoor houden we enkel een intern nummer bij, zonder naam. In een oude reservekopie zelf kunnen nog gegevens staan die in de app al weg zijn.|Si nous devons restaurer quelque chose, nous utilisons une copie de sauvegarde. Nous ne remettons pas les personnes effacées entre-temps. Pour cela, nous ne gardons qu'un numéro interne, sans nom. Une ancienne copie de sauvegarde peut encore contenir des données déjà supprimées de l'app.
morgen voor {}|demain avant {}
Morgen|Demain
Na het aanmelden kiezen als wie ik werk|Choisir après la connexion en tant que qui je travaille
naam komt van|nom fourni par
Naam, geboortedatum, lidnummer, e-mailadres, telefoon, adres en taal, of we foto's mogen gebruiken, en van een coach het trainersdiploma.|Nom, date de naissance, numéro de membre, adresse e-mail, téléphone, adresse et langue, si nous pouvons utiliser des photos, et pour un coach son diplôme d'entraîneur.
Naam, van en tot zijn verplicht.|Le nom, le début et la fin sont obligatoires.
naam|nom
Naam|Nom
naar Beschikbaarheden|vers Disponibilités
Naar de app|Vers l'app
Naar de inhoud|Aller au contenu
naar deze ploeg vertrokken vandaag al {} berichten. Probeer het morgen opnieuw|{} messages sont déjà partis à cette équipe aujourd'hui. Réessaie demain
naar het testadres|à l'adresse de test
Namen|Noms
Nee, geen foto's|Non, pas de photos
nee|non
Nee|Non
Neemt en herstelt een backup met alle persoonsgegevens. Kan enkel bij wie ook beheerder is.|Fait et restaure une sauvegarde avec toutes les données personnelles. Seulement pour qui est aussi gestionnaire.
Niemand anders.|Personne d'autre.
Niemand. Iedereen kwam de laatste weken minstens één keer.|Personne. Tout le monde est venu au moins une fois ces dernières semaines.
Niemand.|Personne.
niet aangemeld|pas connecté
Niet beschikbaar|Pas disponible
Niet bewaard: {}|Non enregistré : {}
niet elke opgegeven speler speelt in deze ploeg: {}|tous les joueurs indiqués ne jouent pas dans cette équipe : {}
Niet elke ouder gaf toestemming. Berichten van de club gaan dus nog altijd ook naar je ouders.|Tous les parents n'ont pas donné leur accord. Les messages du club vont donc toujours aussi à tes parents.
niet gekregen|pas reçu
Niet gelukt: de meldingen staan nog aan. {}. Probeer het nog eens.|Échec : les notifications sont toujours activées. {}. Réessaie.
niet geselecteerd|pas sélectionné
niet gevonden in een ploeg van deze persoon|introuvable dans une équipe de cette personne
Niet gewijzigd: {}|Pas modifié : {}
niet meer bij de bond|plus à la fédération
niet meer gevolgd|plus suivie
Niet opgeroepen|Pas convoqué
Niet tevreden met ons antwoord? Dan kan je een klacht indienen bij de Gegevensbeschermingsautoriteit, Drukpersstraat 35, 1000 Brussel, gegevensbeschermingsautoriteit.be.|Pas satisfait de notre réponse ? Tu peux introduire une plainte auprès de l'Autorité de protection des données, rue de la Presse 35, 1000 Bruxelles, autoriteprotectiondonnees.be.
Niet verstuurd: {}|Pas envoyé : {}
niet vragen|ne pas demander
Niet|Non
Niets aanvinken|Tout décocher
Niets bewaard.|Rien n'est conservé.
Niets gewijzigd.|Rien n'a été modifié.
niets ingevuld|rien rempli
niets om te bewaren|rien à enregistrer
nieuw|nouveau
nieuw e-mailadres|nouvelle adresse e-mail
Nieuw e-mailadres|Nouvelle adresse e-mail
Nieuw: {}|Nouveau : {}
Nieuw|Nouveau
Nieuwe link maken|Créer un nouveau lien
Nodig als de app op je beginscherm staat: de link opent dan in Safari, niet in de app zelf. Typ de zescijferige code uit de mail hier in.|Nécessaire si l'app est sur ton écran d'accueil : le lien s'ouvre alors dans Safari, pas dans l'app. Tape ici le code à six chiffres reçu par e-mail.
nog {} scheidsrechter{} nodig|encore {1} arbitre(s) nécessaire(s)
nog {} vrij|encore {} libre(s)
Nog een bericht|Encore un message
Nog geen aanwezigheden op training dit seizoen.|Pas encore de présences aux entraînements cette saison.
nog geen gsm-nummer|pas encore de numéro de GSM
Nog geen lidnummer bij Basketbal Vlaanderen.|Pas encore de numéro de membre chez Basketbal Vlaanderen.
Nog geen scheidsrechters voor {} wedstrijd(en)|Pas encore d'arbitres pour {} match(s)
Nog geen scheidsrechters voor {} wedstrijden|Pas encore d'arbitres pour {} matchs
Nog geen scheidsrechters: {} {}|Pas encore d'arbitres : {} {}
nog geen toegang|pas encore d'accès
Nog geen vervoer:|Encore sans transport :
nog geen|pas encore de
nog gezocht|encore recherché
Kan jij een taak doen? Tik erop.|Tu peux t'en charger ? Appuie dessus.
nog maar één scheidsrechter aangeduid{}|un seul arbitre désigné pour l'instant{}
Nog niemand koos of foto's mogen. Dat kan bij Mijn gegevens.|Personne n'a encore choisi si les photos sont permises. C'est possible dans Mes données.
Nog niemand.|Encore personne.
nog niemand|encore personne
nog niet afgesloten — kan nog wijzigen|pas encore clôturé — peut encore changer
nog niet afgesloten|pas encore clôturé
nog niet gekend|pas encore connu
nog niet gekozen|pas encore choisi
nog niet genoeg scheidsrechters:|pas encore assez d'arbitres :
Nog niets gefloten dit seizoen.|Encore rien sifflé cette saison.
Nog niets gekozen: {}. Vraag het eerst.|Rien choisi encore : {}. Demande d'abord.
Nog niets gekozen: je ziet je eigen ploegen, of alle als je aan geen enkele hangt.|Rien n'est encore choisi : tu vois tes propres équipes, ou toutes si tu n'es lié à aucune.
Nog te beantwoorden: weekend van {}|Encore à répondre : week-end du {}
nog te beantwoorden{}.|encore à répondre{}.
Nog te beantwoorden|Encore à répondre
nooit een echte persoon|jamais une vraie personne
nota|note
Nr.|N°
nu {} (was {}), nu in {} (was {})|maintenant {} (avant {}), maintenant à {} (avant {})
nu {} (was {})|maintenant {} (avant {})
nu {} om {} (was {} om {})|maintenant {} à {} (avant {} à {})
nu in {}|maintenant à {}
Nu op het beginscherm zetten|Mettre maintenant sur l'écran d'accueil
Nu staat er:|Réponse actuelle :
nummer {} staat bij {} en bij {}|le numéro {} est chez {} et chez {}
nummer|numéro
Nummer|Numéro
of een vrije locatie|ou un lieu libre
Of je komt, de reden als je niet komt, en of je er was.|Si tu viens, la raison si tu ne viens pas, et si tu étais là.
Of je naar een activiteit van de club of je ploeg komt.|Si tu viens à une activité du club ou de ton équipe.
Of je naar een uitwedstrijd rijdt, met hoeveel plaatsen, en wie er meerijdt.|Si tu conduis à un match en déplacement, avec combien de places, et qui part avec toi.
Of je tijdopnemer, 24 seconden, aantekenaar of ploegafgevaardigde bent. Je ploeg ziet je naam.|Si tu es chronométreur, opérateur des 24 secondes, marqueur ou délégué d'équipe. Ton équipe voit ton nom.
Of ouders de berichten van hun kind meelezen, hangt af van zijn leeftijd en van wat jullie samen in de app kiezen.|Que les parents lisent les messages de leur enfant dépend de son âge et de ce que vous choisissez ensemble dans l'app.
of|ou
Officiële regelwijzigingen, in het Engels, pdf|Modifications officielles des règles, en anglais, pdf
Oké|OK
Om {}: {} {}|À {} : {} {}
om aan te duiden wie er is. Valt het internet weg, dan werkt dat verder.|pour indiquer qui est là. Si internet est coupé, ça continue de fonctionner.
Om af te gelasten hoef je de dag, het uur en de zaal niet te wijzigen.|Pour annuler, tu n'as pas à modifier le jour, l'heure ou la salle.
Om na te kijken wat een official, coach of ouder ziet. Berichten gaan dan enkel naar de gekozen persoon, met [TEST] in het onderwerp.|Pour vérifier ce que voit un officiel, un coach ou un parent. Les messages vont alors uniquement à la personne choisie, avec [TEST] dans l'objet.
Omdat de club er een gerechtvaardigd belang bij heeft: het logboek, de beveiliging en de planning van scheidsrechters.|Parce que le club y a un intérêt légitime : le journal, la sécurité et la planification des arbitres.
Omdat de wet het vraagt: de boekhouding van de vergoedingen.|Parce que la loi le demande : la comptabilité des indemnités.
Omdat je het zelf kiest: meldingen op je toestel, en laten weten dat je ziek of gekwetst bent.|Parce que tu le choisis toi-même : les notifications sur ton appareil, et dire que tu es malade ou blessé.
Omdat je lid bent, of voor de club werkt: zonder je naam, ploeg en aanwezigheid kunnen we geen training of wedstrijd regelen.|Parce que tu es membre ou que tu travailles pour le club : sans ton nom, ton équipe et ta présence, nous ne pouvons organiser ni entraînement ni match.
onbekende fout|erreur inconnue
onbekende mededeling|annonce inconnue
onbekende of niet gevolgde ploeg: {}|équipe inconnue ou non suivie : {}
onbekende route|adresse inconnue
onbekende wedstrijd|match inconnu
Onderwerp|Objet
onderwerp|sujet
ongelezen|non lu
Ook je berichten komen dan in die taal. Wat een coach of de club zelf schrijft, blijft zoals het is.|Tes messages arrivent alors aussi dans cette langue. Ce qu'un coach ou le club écrit reste tel quel.
Ook naar mijn ouders sturen|Envoyer aussi à mes parents
op {} duidde iemand anders intussen al iets aan|quelqu'un d'autre a déjà indiqué quelque chose pour {} entre-temps
op {}|le {}
op de contactlijst van de ploeg|dans la liste de contacts de l'équipe
Op de hoogte|Me tenir au courant
Op dit adres staat geen club.|Il n'y a pas de club à cette adresse.
Op een iPhone kan dat enkel als TeamAssist op je beginscherm staat.|Sur un iPhone, ce n'est possible que si TeamAssist est sur ton écran d'accueil.
Op een iPhone krijg je ook enkel zo meldingen.|Sur un iPhone, c'est aussi la seule façon de recevoir des notifications.
op het terrein om {}|sur le terrain à {}
Op je beginscherm zetten|Mettre sur ton écran d'accueil
Open de app via dat icoon en meld je één keer aan, met de code uit je mail.|Ouvre l'app via cette icône et connecte-toi une fois, avec le code reçu par e-mail.
Open de app voortaan via dat icoon.|Ouvre désormais l'app via cette icône.
Open het menu van je browser: de drie puntjes.|Ouvre le menu de ton navigateur : les trois points.
Open je de app daarna via het icoon, meld je dan aan met de code uit de mail. Op een iPhone werkt de link daar niet.|Si tu ouvres ensuite l'app via l'icône, connecte-toi avec le code reçu par e-mail. Sur un iPhone, le lien n'y fonctionne pas.
Open TeamAssist in Safari, tik op het deelicoon (het vierkantje met de pijl omhoog), kies|Ouvre TeamAssist dans Safari, touche l'icône de partage (le carré avec la flèche vers le haut), choisis
Open TeamAssist in Safari.|Ouvre TeamAssist dans Safari.
Opgehaald bij Basketbal Vlaanderen: {}.|Récupéré chez Basketbal Vlaanderen : {}.
opgelost|résolu
Ophalen bij de bond|Récupérer à la fédération
Ophalen lukte niet: {}|Le chargement a échoué : {}
Ophalen…|Chargement…
Opkomst per maand|Présences par mois
Opkomst van al je ploegen|Présences de toutes tes équipes
opnieuw aanmelden|connecte-toi à nouveau
Opnieuw proberen|Réessayer
Opnieuw testen|Tester à nouveau
ouder die meeleest|parent qui lit aussi
Ouder of voogd|Parent ou tuteur
ouder|parent
ouders die meelezen|parents qui lisent aussi
Ouders in de app|Parents dans l'app
Ouders kunnen in hun agenda zelf een vrije taak opnemen. Jij kan ook iemand aanduiden of een taak weer vrijmaken; die persoon krijgt bericht.|Les parents peuvent prendre eux-mêmes une tâche libre dans leur agenda. Tu peux aussi désigner quelqu'un ou libérer une tâche ; cette personne reçoit un message.
Ouders laten antwoorden voor hun kind en berichten laten meelezen.|Laisser les parents répondre pour leur enfant et lire ses messages.
Ouders of voogden kunnen de gegevens van hun minderjarig kind bekijken en aanpassen, en antwoorden in zijn plaats.|Les parents ou tuteurs peuvent consulter et modifier les données de leur enfant mineur, et répondre à sa place.
Ouders samen laten rijden.|Permettre aux parents de faire du covoiturage.
Over de app|À propos de l'app
Over de club|À propos du club
Over een training, je ploeg of het lidgeld. Gaat naar de beheerders van je club.|Sur un entraînement, ton équipe ou la cotisation. Va aux gestionnaires de ton club.
over foto's beslist je ouder|ton parent décide pour les photos
Over je melding|À propos de ton signalement
Over TeamAssist|À propos de TeamAssist
Overslaan|Passer
Overzicht van je vergoeding voor {}:|Aperçu de ton indemnité pour {} :
Overzicht|Aperçu
Per mail: {}. Je krijgt binnen een maand antwoord.|Par e-mail : {}. Tu reçois une réponse dans le mois.
Periode|Période
personen kregen|personnes ont reçu
personen krijgen|personnes reçoivent
personen zijn|personnes sont
Personen|Personnes
persoon is|personne est
persoon kreeg|personne a reçu
persoon krijgt|personne reçoit
Plaats (niet verplicht)|Lieu (facultatif)
Plaats voor {}|Une place pour {}
Plaats voor mij|Une place pour moi
Plaats|Lieu
Plaatsen voor spelers|Places pour joueurs
plaatsen|places
Platformbeheer|Gestion de la plateforme
ploeg|équipe
Ploeg|Équipe
Ploegafgevaardigde|Délégué d'équipe
Ploegen kiezen|Choisir les équipes
Ploegen ophalen bij de bond|Récupérer les équipes à la fédération
Ploegen|Équipes
ploegverantwoordelijke|responsable d'équipe
Ploegverantwoordelijke|Responsable d'équipe
postcode|code postal
Postcode|Code postal
Privacyverklaring|Déclaration de confidentialité
Probleem gemeld — {}|Problème signalé — {}
Probleem gemeld bij de begeleiding.|Problème signalé au staff.
probleem gemeld|problème signalé
Probleem melden|Signaler un problème
Probleem met de app gemeld|Problème signalé avec l'app
Probleem met de app: {}|Problème avec l'app : {}
Programma|Programme
Ptn|Pts
Publiceren|Publier
punten in de rangschikking|points au classement
Rangschikking|Classement
Recht|Droit
Rechten|Droits
Reden (niet verplicht)|Raison (facultatif)
Reden voor uitsluiting (verplicht). De speler ziet ze.|Raison de l'exclusion (obligatoire). Le joueur la voit.
Reden: {}|Raison : {}
reden|raison
Reden|Raison
Reeks aangemaakt.|Série créée.
Reeks aanmaken|Créer la série
regel {}: {}|ligne {} : {}
Regio|Région
Reglementen, formulieren en richtlijnen van de bond|Règlements, formulaires et directives de la fédération
Resend: het versturen van mails.|Resend : l'envoi des e-mails.
rest van het seizoen|reste de la saison
Rijdt mee: {}|Passagers : {}
rijdt|conduit
rol|rôle
Rollen|Rôles
Rondleiding opnieuw bekijken|Revoir la visite guidée
rugnummer|numéro de maillot
Rugnummers bewaard.|Numéros de maillot enregistrés.
Rugnummers|Numéros de maillot
samen beantwoorden|répondre ensemble
Scheidsrechters aanduiden.|Désigner des arbitres.
Scheidsrechters gezocht voor {} wedstrijd(en)|Arbitres recherchés pour {} match(s)
Scheidsrechters gezocht voor {} wedstrijden|Arbitres recherchés pour {} matchs
Scheidsrechters gezocht: {} {}|Arbitres recherchés : {} {}
Scheidsrechters vinden.|Trouver des arbitres.
Scherm:|Écran :
Schermen|Écrans
Schrappen|Supprimer
schrijf een bericht|écris un message
schrijf eerst je vraag|écris d'abord ta question
schrijf eerst wat je wil laten verbeteren of wissen|écris d'abord ce que tu veux faire corriger ou effacer
Schrijf geen namen of gegevens van anderen. Je scherm, je toestel, je rol en de versie van de app gaan vanzelf mee. Wie de melding leest, ziet je naam niet.|N'écris pas de noms ni de données d'autres personnes. Ton écran, ton appareil, ton rôle et la version de l'app sont joints automatiquement. Celui qui lit le signalement ne voit pas ton nom.
schrijf kort waarom het niet lukt|écris brièvement pourquoi ça ne va pas
Seizoen {}|Saison {}
seizoen|saison
Seizoen|Saison
Selectie bekend — {}|Sélection connue — {}
Selectie|Sélection
Selecties|Sélections
Sjabloon downloaden|Télécharger le modèle
Sjabloon: e-mail, telefoon en adres|Modèle : e-mail, téléphone et adresse
Sluiten|Fermer
Soort|Type
Soort activiteit|Type d'activité
speler|joueur
Spelers en staf ophalen|Récupérer joueurs et staff
Spelers|Joueurs
Spelerslijst afdrukken|Imprimer la liste des joueurs
Spelerslijst van {}. {}|Liste des joueurs de {}. {}
Spelregels minibasketbal|Règles du jeu mini-basket (en néerlandais)
Spelregels U10|Règles du jeu U10
Spelregels U12|Règles du jeu U12
Spelregels U14|Règles du jeu U14
staan je spelers en al hun trainingen en wedstrijden. Tik daar op|se trouvent tes joueurs et tous leurs entraînements et matchs. Touche là
staat bij Aanmelden|se trouve sous Connexion
Staat bij elke wedstrijd. Op verplaatsing komt het uur van vertrek erbij, als de club de rijtijd kent.|Affiché à chaque match. En déplacement, l'heure de départ s'ajoute si le club connaît le temps de trajet.
staat bij Voorkeuren|se trouve sous Préférences
staat je agenda, ook die van je kinderen. Tik bij elke training of wedstrijd op|se trouve ton agenda, et celui de tes enfants. À chaque entraînement ou match, touche
status|statut
Stoppen of iemand anders|Arrêter ou quelqu'un d'autre
Stoppen|Arrêter
straat|rue
Straat|Rue
Stuur deze mail niet door: wie de links heeft, kan in jouw plaats antwoorden.|Ne transfère pas cet e-mail : qui a les liens peut répondre à ta place.
Stuur een code|Envoyer un code
Stuur me een link en een code|Envoie-moi un lien et un code
Stuurt een testbericht naar jezelf: per mail, en naar elk toestel waarop je meldingen aanzette.|Envoie un message de test à toi-même : par e-mail et sur chaque appareil où tu as activé les notifications.
Supabase: het aanmelden. Het kent je e-mailadres en wanneer je je aanmeldde, niet je naam. {}|Supabase : la connexion. Il connaît ton adresse e-mail et quand tu t'es connecté, pas ton nom. {}
taak bij een wedstrijd|tâche lors d'un match
Taak toegewezen — {}|Tâche attribuée — {}
Taak vervallen — {}|Tâche annulée — {}
Taak|Tâche
TAAK|TÂCHE
taak|tâche
Taal, uiterlijk en tabbladen|Langue, apparence et onglets
taal|langue
Taal|Langue
Tabbladen|Onglets
Taken bij de wedstrijd|Tâches du match
taken bij een wedstrijd|tâches lors d'un match
Taken bij een wedstrijd|Tâches lors d'un match
tarief voor {} met {}|tarif pour {} avec {}
Te laat|En retard
te veel spelers in één keer|trop de joueurs à la fois
te veel|trop
TeamAssist — testbericht|TeamAssist — message de test
TeamAssist heeft een nieuw adres:|TeamAssist a une nouvelle adresse :
TeamAssist houdt voor je club de trainingen, wedstrijden, aanwezigheden en officials bij.|TeamAssist gère pour ton club les entraînements, les matchs, les présences et les officiels.
TeamAssist werkt ook zonder.|TeamAssist fonctionne aussi sans.
tegen {}|contre {}
Tekst van de licentie|Texte de la licence
Telefoon|Téléphone
Ter plaatse om {}.{}|Sur place à {}.{}
Terug naar mijn eigen rollen|Retour à mes propres rôles
Terug|Retour
teruggeven kan niet meer. Meld een probleem, dan weet de begeleiding het|rendre n'est plus possible. Signale un problème, pour que le staff le sache
Teruggeven|Rendre
Testbericht sturen|Envoyer un message de test
Testen en bewaren|Tester et enregistrer
Testen en vervangen|Tester et remplacer
Testmail: dit werkt, maar er is niets bewaard.|E-mail de test : ça marche, mais rien n'a été enregistré.
thuis|domicile
Tijdopnemer|Chronométreur
tijdstip|moment
Tik in de app bij Mijn agenda op Aanwezig of Afwezig:|Dans l'app, sous Mon agenda, touche Présent ou Absent :
Tik op een dag met een stip.|Touche un jour avec un point.
Tik op het deelicoon: het vierkantje met de pijl omhoog.|Touche l'icône de partage : le carré avec la flèche vers le haut.
Tik rechtsboven op je naam. Daar staan je berichten en je gegevens. Bij|Touche ton nom en haut à droite. Tu y trouves tes messages et tes données. Sous
Toch anders? Kies hierboven opnieuw, tot {}.|Tu changes d'avis ? Choisis à nouveau ci-dessus, jusqu'à {}.
Toch laten doorgaan|Maintenir quand même
toegevoegd|ajouté
toegewezen|attribué
Toelichting (bij een andere reden, niet verplicht)|Précision (pour une autre raison, facultatif)
toelichting (bij een andere reden)|précision (pour une autre raison)
Toelichting (niet verplicht)|Précision (facultatif)
Toestellen voor meldingen|Appareils pour les notifications
toestemming gevraagd op|autorisation demandée le
toestemming voor foto's|autorisation pour les photos
Toestemmingen|Autorisations
Toevoegen aan startscherm|Ajouter à l'écran d'accueil
Toevoegen en verwittigen|Ajouter et avertir
Tonen|Afficher
Toon enkel deze en volgende maand|Afficher seulement ce mois et le suivant
Toon ook wat later komt ({})|Afficher aussi la suite ({})
Tot (niet verplicht)|Jusqu'à (facultatif)
Tot {} na het seizoen.|Jusqu'au {} après la saison.
tot {} uur ervoor|jusqu'à {} heures avant
tot {}|jusqu'à {}
tot 1 dag ervoor|jusqu'à 1 jour avant
tot 1 uur ervoor|jusqu'à 1 heure avant
tot 12 uur ervoor|jusqu'à 12 heures avant
Tot 180 dagen nadat de club je als vertrokken aanduidt.|Jusqu'à 180 jours après que le club t'a indiqué comme parti.
tot 2 dagen ervoor|jusqu'à 2 jours avant
tot 2 uur ervoor|jusqu'à 2 heures avant
tot 3 dagen ervoor|jusqu'à 3 jours avant
tot 6 uur ervoor|jusqu'à 6 heures avant
Tot dan.|À bientôt.
Tot een jaar nadat ze afgesloten is, of tot je vertrek. Daarna blijft ze zonder je naam bewaard.|Jusqu'à un an après la clôture, ou jusqu'à ton départ. Ensuite, conservé sans ton nom.
tot en met {}|jusqu'au {} inclus
Tot en met|Jusqu'au … inclus
tot het begint|jusqu'au début
Tot je de meldingen uitzet of het toestel ze weigert.|Jusqu'à ce que tu désactives les notifications ou que l'appareil les refuse.
Tot je het wist. Ben je geen lid meer, dan verdwijnt het binnen een dag.|Jusqu'à ce que tu l'effaces. Si tu n'es plus membre, il disparaît dans la journée.
Tot wanneer kan iemand antwoorden voor een training?|Jusqu'à quand peut-on répondre pour un entraînement ?
Tot|À
Totaal: {}|Total : {}
Training {}|Entraînement {}
Training afgelast: {}, {}|Entraînement annulé : {}, {}
Training en wedstrijd op hetzelfde uur: {}|Entraînement et match à la même heure : {}
Training gaat niet door: {}|L'entraînement n'a pas lieu : {}
Training gaat toch door: {}, {}|L'entraînement a quand même lieu : {}, {}
Training gaat toch door: {}|L'entraînement a quand même lieu : {}
Training toevoegen|Ajouter un entraînement
Training verplaatst: {}, nu {}|Entraînement déplacé : {}, maintenant {}
training|entraînement
Training|Entraînement
Trainingen en wedstrijden regelen.|Organiser les entraînements et les matchs.
Trainingen genereren|Générer les entraînements
Trainingen van de laatste {} weken. Wie niets invulde, telt niet mee.|Entraînements des {} dernières semaines. Ceux qui n'ont rien rempli ne comptent pas.
Trainingen|Entraînements
uit|déplacement
Uiterlijk en tabbladen|Apparence et onglets
uitgesloten{}|exclu{}
Uitleg (niet verplicht)|Explication (facultatif)
Uitleg staat in de|Tu trouves des explications dans le
Uitproberen|Essayer
Uitsluiten|Exclure
Uitsluiting terugdraaien|Annuler l'exclusion
Uitvoeren en verwittigen|Exécuter et avertir
Uitvoeren|Exécuter
Uitzetten kan pas als elke ouder toestemming geeft.|La désactivation n'est possible que si chaque parent donne son accord.
Uitzetten op dit toestel|Désactiver sur cet appareil
Uitzetten|Désactiver
uitzicht|apparence
uur|heure
Uur|Heure
Vaak nuttig|Souvent utile
Past moeilijk samen met {}. Laat de club weten als het niet lukt.|Difficile à combiner avec {}. Préviens le club si ça ne va pas.
van {} tot en met {}|du {} au {} inclus
van {}|de {}
Van Basketbal Vlaanderen: je naam, lidnummer, geboortedatum, ploeg, en de wedstrijden die je speelt of fluit.|De Basketbal Vlaanderen : ton nom, numéro de membre, date de naissance, équipe, et les matchs que tu joues ou siffles.
Van de club, bij je inschrijving.|Du club, lors de ton inscription.
van je club|de ton club
Van jezelf, of van je ouder of voogd.|De toi-même, ou de ton parent ou tuteur.
Van wanneer tot wanneer je er niet bent, met de reden.|De quand à quand tu n'es pas là, avec la raison.
Van wie is wat|Qui possède quoi
Van wie|De qui
Van|De
Vandaag|Aujourd'hui
Vast bedrag|Montant fixe
Vaste telefoon|Téléphone fixe
Vaste trainingen|Entraînements fixes
Vastgesteld: {}|Constaté : {}
Vergoeding als coach|Indemnité de coach
Vergoedingen|Indemnités
verloren|perdus
Verplaats of schrap de training bij je ploeg.|Déplace ou supprime l'entraînement dans ton équipe.
Verplaatsen|Déplacer
Verplaatst van {}.|Déplacé de {}.
verplaatst|déplacé
verschil tussen gemaakte en gekregen punten|différence entre points marqués et encaissés
Versie|Version
Versturen lukte niet: {}|L'envoi a échoué : {}
versturen mislukt|l'envoi a échoué
Versturen|Envoyer
Verstuurd met TeamAssist aan {}. Antwoorden op een mail van TeamAssist komt niet aan.|Envoyé avec TeamAssist à {}. Une réponse à un e-mail de TeamAssist n'arrive pas.
Verstuurd naar de beheerders van de club.|Envoyé aux gestionnaires du club.
Verstuurd naar de club. Je krijgt bericht zodra iemand beslist.|Envoyé au club. Tu reçois un message dès que quelqu'un décide.
Verstuurd om {}. Als je dit ziet, werken meldingen op dit toestel.|Envoyé à {}. Si tu vois ceci, les notifications fonctionnent sur cet appareil.
Verstuurd: {}|Envoyé : {}
Vertrek (niet verplicht)|Départ (facultatif)
vertrek|départ
Vertrekken om {} (ongeveer {} rijden).|Départ à {} (environ {} de route).
vervoer is er enkel bij een uitwedstrijd|le transport n'existe que pour un match en déplacement
Vervoer: {}|Transport : {}
Vervoer|Transport
Verwijderen lukte niet.|La suppression a échoué.
Verwijderen|Supprimer
verzonden|envoyé
Vink aan welke ploegen TeamAssist beheert. Een nieuwe ploeg staat standaard uit.|Coche les équipes que TeamAssist gère. Une nouvelle équipe est désactivée par défaut.
Voeg deze link toe als abonnement in Google Agenda, Apple Kalender of Outlook. Je agenda toont dan de wedstrijden die je fluit. Een agenda-app ververst zo'n abonnement pas na enkele uren, nooit meteen.|Ajoute ce lien comme abonnement dans Google Agenda, Calendrier Apple ou Outlook. Ton agenda affiche alors les matchs que tu siffles. Une app d'agenda n'actualise un tel abonnement qu'après quelques heures, jamais tout de suite.
Volgen|Suivre
Volgende|Suivant
volgens de API — de lijst van de bond volgt woensdag|selon l'API — la liste de la fédération suit mercredi
volgens de lijst van de bond|selon la liste de la fédération
Volgt de techniek op: geplande taken, mails, de backup zonder persoonsgegevens en technische instellingen. Ziet geen personen en geeft geen rollen.|Suit la technique : tâches planifiées, e-mails, sauvegarde sans données personnelles et réglages techniques. Ne voit pas les personnes et ne donne pas de rôles.
Volgt het toestel|Suit l'appareil
Volledige backup|Sauvegarde complète
voor {} is er intussen een nieuwer antwoord|pour {}, il y a entre-temps une réponse plus récente
voor {} om {}|avant {} à {}
Voor {} van het komende weekend zijn er|Pour {} du week-end prochain, il n'y a
Voor {}: {}|Pour {} : {}
Voor {}|Pour {}
Voor de zalen krijgt ook bericht: {}.|Pour les salles, reçoit aussi un message : {}.
voor deze activiteit hoef je niet te antwoorden|pour cette activité, tu ne dois pas répondre
Voor deze wedstrijd van het komende weekend zijn er nog niet genoeg scheidsrechters:|Il n'y a pas encore assez d'arbitres pour ce match du week-end prochain :
Voor deze wedstrijden van het komende weekend zijn er nog niet genoeg scheidsrechters:|Il n'y a pas encore assez d'arbitres pour ces matchs du week-end prochain :
Voor een vakantie of blessure. Alle trainingen en wedstrijden in die periode komen op afwezig, ook wat er later nog bijkomt.|Pour des vacances ou une blessure. Tous les entraînements et matchs de cette période passent à absent, y compris ce qui s'ajoute plus tard.
Voor het weekend van {} tot {} heb je nog niet aangegeven of je kan fluiten bij:|Pour le week-end du {} au {}, tu n'as pas encore indiqué si tu peux siffler pour :
Voor het weekend van {} tot {} heeft Basketbal Vlaanderen nog geen twee scheidsrechters aangeduid bij:|Pour le week-end du {} au {}, Basketbal Vlaanderen n'a pas encore désigné deux arbitres pour :
Voor wat je hier niet zelf kan aanpassen. Je vraag gaat naar de beheerders van de club; je krijgt binnen een maand antwoord.|Pour ce que tu ne peux pas modifier ici toi-même. Ta question va aux gestionnaires du club ; tu reçois une réponse dans le mois.
Voor welke wedstrijden je geselecteerd bent.|Pour quels matchs tu es sélectionné.
Voor wie|Pour qui
voor|pour
vooraf opgeven staat uit voor deze ploeg|répondre à l'avance est désactivé pour cette équipe
Voorbij|Passé
Voorkeuren|Préférences
voornaam en naam|prénom et nom
voornaam|prénom
Voornaam|Prénom
Vorige|Précédent
Vraag intrekken|Retirer la demande
Vraag van {}|Question de {}
Vraag, probleem of idee|Question, problème ou idée
Vragen om uit te zetten|Demander la désactivation
Vragen wie er komt|Demander qui vient
Vragen? Mail naar {}.|Des questions ? Écris à {}.
Vragen? Neem contact op met {}.|Des questions ? Contacte {}.
vrij|libre
vrijdag|vendredi
Vrije locatie|Lieu libre
Vroeg jij dit niet? Laat het meteen weten aan de club.|Tu n'as pas demandé cela ? Préviens tout de suite le club.
vul de eerste twee velden in|remplis les deux premiers champs
vul de voornaam, de achternaam en het e-mailadres in|indique le prénom, le nom et l'adresse e-mail
vul in waarover het gaat|indique de quoi il s'agit
Vul je e-mailadres in. Je krijgt een link én een cijfercode; een wachtwoord is er niet.|Indique ton adresse e-mail. Tu reçois un lien et un code ; il n'y a pas de mot de passe.
vul je gebruikersnaam en je wachtwoord in|indique ton nom d'utilisateur et ton mot de passe
vul je naam in|indique ton nom
wa|WA
Waar we je gegevens halen|D'où viennent tes données
Waar: {}|Où : {}
Waar|Où
Waarom we dat mogen|Pourquoi nous pouvons le faire
Waarom: {}|Pourquoi : {}
wacht nog op {}|attend encore {}
Wachtwoord bij Basketbal Vlaanderen|Mot de passe chez Basketbal Vlaanderen
Wanneer je kan fluiten.|Quand tu peux siffler.
Wanneer: {}|Quand : {}
Was jij dit niet? Laat het meteen weten aan de club.|Ce n'était pas toi ? Préviens tout de suite le club.
Was jij dit niet? Wijzig dan je wachtwoord bij Basketbal Vlaanderen en laat het weten aan de club.|Ce n'était pas toi ? Change ton mot de passe chez Basketbal Vlaanderen et préviens le club.
Was: {}|Avant : {}
Wat bewaren we?|Que conservons-nous ?
Wat de app je stuurde. Tik een bericht aan om het als gelezen te markeren en, waar dat kan, de volledige tekst te zien.|Ce que l'app t'a envoyé. Touche un message pour le marquer comme lu et, si possible, voir le texte complet.
Wat gebeurde er?|Que s'est-il passé ?
Wat is er aan de hand? De begeleiding krijgt dit te zien.|Que se passe-t-il ? Le staff verra ceci.
Wat is er aan de hand? De beheerders krijgen dit te zien.|Que se passe-t-il ? Les gestionnaires verront ceci.
Wat je als coach krijgt, volgens je functie en je diploma.|Ce que tu reçois comme coach, selon ta fonction et ton diplôme.
Wat je als scheidsrechter kreeg.|Ce que tu as reçu comme arbitre.
WAT JE ER DOET|CE QUE TU Y FAIS
Wat je in de app wijzigde, en wanneer.|Ce que tu as modifié dans l'app, et quand.
Wat je in de club doet, zoals coach of beheerder. Ben je een aanspreekpunt van de club, dan ook hoe leden je bereiken.|Ce que tu fais au club, comme coach ou gestionnaire. Si tu es une personne de contact du club, aussi comment les membres peuvent te joindre.
Wat je kiest, wordt meteen bewaard, behalve waar een knop Bewaren staat.|Ce que tu choisis est enregistré tout de suite, sauf là où il y a un bouton Enregistrer.
Wat je over de app doorgaf|Ce que tu as signalé sur l'app
Wat je uitvinkt, verdwijnt uit je tabbalk. Je mag er wel nog bij; Overzicht blijft altijd staan.|Ce que tu décoches disparaît de ta barre d'onglets. Tu y as toujours accès ; Aperçu reste toujours affiché.
Wat niet werkt of beter kan volgens jou, met het scherm, je toestel en je rol.|Ce qui ne marche pas ou peut être mieux selon toi, avec l'écran, ton appareil et ton rôle.
Wat we bewaren, waarom, wie het ziet en hoelang|Ce que nous conservons, pourquoi, qui le voit et combien de temps
Wat we met je gegevens doen, lees je op {}/privacy.html|Ce que nous faisons de tes données, tu le lis sur {}/privacy.html
Wat werkt er niet? In één zin|Qu'est-ce qui ne marche pas ? En une phrase
Wat wil je zien?|Que veux-tu voir ?
Wat wilde je doen?|Que voulais-tu faire ?
Wat zou je dan kunnen doen?|Que pourrais-tu faire alors ?
Wat: {}|Quoi : {}
wat|quoi
We bekijken dit.|Nous examinons cela.
We gebruiken je gegevens enkel om de club te laten werken: trainingen, wedstrijden en scheidsrechters.|Nous utilisons tes données uniquement pour faire fonctionner le club : entraînements, matchs et arbitres.
We verkopen niets, tonen geen reclame en volgen je niet op andere websites.|Nous ne vendons rien, ne montrons pas de publicité et ne te suivons pas sur d'autres sites.
We zoeken een oplossing bij onze Youth Officials. Je hoeft nu niets te doen. Is het tegen donderdagavond nog niet gelukt, dan laten we het je weten.|Nous cherchons une solution auprès de nos Youth Officials. Tu n'as rien à faire pour l'instant. Si ce n'est pas réglé jeudi soir, nous te le dirons.
Wedstrijd gewijzigd: {}, {}|Match modifié : {}, {}
Wedstrijd verplaatst: {}, nu {}|Match déplacé : {}, maintenant {}
wedstrijd|match
Wedstrijd|Match
wedstrijdblad ↗|feuille de match ↗
Wedstrijden ({})|Matchs ({})
Wedstrijden laten doorgaan.|Permettre aux matchs d'avoir lieu.
Wedstrijden van deze ploeg|Matchs de cette équipe
Wedstrijden|Matchs
Week|Semaine
Weekdag|Jour de la semaine
Weer ook naar de ouders sturen|Envoyer à nouveau aussi aux parents
Weergave|Affichage
Wegklikken|Masquer
Welke andere ploegen je volgt.|Quelles autres équipes tu suis.
Welke ploegen|Quelles équipes
Welke wedstrijden je fluit.|Quels matchs tu siffles.
Welkom bij TeamAssist|Bienvenue dans TeamAssist
Weten voor hoeveel mensen we iets organiseren.|Savoir pour combien de personnes nous organisons quelque chose.
Weten wie lid is en je kunnen bereiken.|Savoir qui est membre et pouvoir te joindre.
Wie afwezig meldde, komt op afwezig. Wat je al aantikte, blijft staan.|Ceux qui se sont excusés sont mis absents. Ce que tu as déjà coché reste.
Wie de activiteit maakte, de begeleiding van je ploeg en de beheerders.|La personne qui a créé l'activité, le staff de ton équipe et les gestionnaires.
Wie de techniek van de app opvolgt, zonder je naam.|La personne qui suit la technique de l'app, sans ton nom.
Wie deze link heeft, ziet waar en wanneer jullie trainen en spelen. Geef hem niet door. Is dat toch gebeurd, maak dan een nieuwe.|Quiconque a ce lien voit où et quand vous vous entraînez et jouez. Ne le transmets pas. Si c'est arrivé quand même, crée un nouveau lien.
Wie is verantwoordelijk|Qui est responsable
Wie je bent|Qui tu es
Wie je toevoegt, ziet de agenda van je kind en kan in zijn naam antwoorden. De club kijkt het eerst na.|La personne que tu ajoutes voit l'agenda de ton enfant et peut répondre en son nom. Le club vérifie d'abord.
Wie komt er?|Qui vient ?
Wie ons helpt|Qui nous aide
Wie ouder is van wie, en de toestemming om mee te lezen.|Qui est parent de qui, et l'autorisation de lire aussi les messages.
Wie ziet het: {}|Qui le voit : {}
Wie|Qui
Wij werken met een selectie voor wedstrijden|Nous travaillons avec une sélection pour les matchs
Wijzigen|Modifier
Wijzigingen reglement 2026|Modifications du règlement 2026
Wissen we je in de app, dan wist ze ook dat account.|Si nous t'effaçons dans l'app, elle efface aussi ce compte.
Wissen|Effacer
woensdag|mercredi
Wordt:|Devient :
Youth Official Plus|Youth Official Plus
Youth Official|Youth Official
zaal niet beschikbaar|salle non disponible
zaal|salle
Zaal|Salle
Zaalbeheer|Gestion des salles
Zaal Admin|Admin salles
zaterdag|samedi
Zeg in de app of je komt.|Dis dans l'app si tu viens.
Zeg in de app, bij Mijn agenda, of je komt.|Dis dans l'app, sous Mon agenda, si tu viens.
zeg je bij welke wedstrijden je kan helpen. Ben je aangeduid, dan staat het in je agenda en krijg je bericht.|tu dis pour quels matchs tu peux aider. Si tu es désigné, c'est dans ton agenda et tu reçois un message.
zelf toegevoegd|ajouté soi-même
Zet de app op je beginscherm|Mets l'app sur ton écran d'accueil
ZET DE APP OP JE TELEFOON|METS L'APP SUR TON TÉLÉPHONE
Zet je beschikbaar in de app als je kan.|Indique dans l'app que tu es disponible si tu peux.
Zet je beschikbaarheid in de app, ook als het nee is — dan weet de beheerder waar hij aan toe is.|Indique ta disponibilité dans l'app, même si c'est non — le gestionnaire sait alors à quoi s'en tenir.
Zet je meldingen aan, dan gaan die via de maker van je toestel of browser, zoals Apple, Google of Mozilla. De inhoud is versleuteld.|Si tu actives les notifications, elles passent par le fabricant de ton appareil ou navigateur, comme Apple, Google ou Mozilla. Le contenu est chiffré.
Zet op beginscherm|Sur l'écran d'accueil
ziek|malade
Ziek|Malade
Ziek of gekwetst|Malade ou blessé
Zo herkent de app je bij wedstrijden die de bond je geeft. Laat leeg als je naam klopt. Een andere naam werkt pas na de volgende nacht.|Ainsi l'app te reconnaît aux matchs que la fédération te donne. Laisse vide si ton nom est correct. Un autre nom ne fonctionne qu'après la nuit suivante.
zondag|dimanche
zonder eigen e-mailadres gaan de berichten altijd naar de ouders|sans adresse e-mail propre, les messages vont toujours aux parents
Zonder toestemming kunnen er geen meldingen komen.|Sans autorisation, aucune notification ne peut arriver.
Dit scherm kon niet laden. Kijk je verbinding na en tik er opnieuw op.|Cet écran n'a pas pu se charger. Vérifie ta connexion et touche-le à nouveau.
Ouder|Parent
Lid|Membre
dat bestand is te groot|ce fichier est trop volumineux
Melden|Signaler
Gaat niet door|Annuler
Ik doe het|Je m'en charge
Nieuwe link|Nouveau lien
Tonen:|Afficher :
zonder antwoord —|sans réponse —
zonder antwoord|sans réponse
te fluiten: kan je? —|à siffler : tu peux ? —
te fluiten: kan {}? —|à siffler : {} peut ? —
Wat je aan je ploeg schreef|Ce que tu as écrit à ton équipe
Ploeg van volgend seizoen|Équipe de la saison prochaine
De beheerders en de coördinatoren. Eens bekendgemaakt ook jij en je ouders.|Les administrateurs et les coordinateurs. Une fois annoncée, toi et tes parents aussi.
De begeleiding van de ploeg. Een nota ook de spelers en hun ouders.|L'encadrement de l'équipe. Une note, aussi les joueurs et leurs parents.
Tot {} na dat seizoen.|Jusqu'au {} après cette saison.
Berichten en nota's die je als begeleider schreef.|Les messages et notes que tu as écrits comme encadrant.
Ze nalezen en opnieuw gebruiken.|Les relire et les réutiliser.
In welke ploeg je volgend seizoen zou spelen.|Dans quelle équipe tu jouerais la saison prochaine.
Het nieuwe seizoen voorbereiden.|Préparer la nouvelle saison.
Dit staat niet meer in je agenda.|Ceci n'est plus dans votre agenda.
Nota:|Note :
Nota wijzigen|Modifier la note
Nota toevoegen|Ajouter une note
Toon in mijn agenda|Voir dans mon agenda
Wie op de mail antwoordt, schrijft naar jou: {}. De ploeg ziet dat adres dus.|Une réponse à l'e-mail vous parvient à {}. L'équipe voit donc cette adresse.
Verstuurd dit seizoen|Envoyés cette saison
Opnieuw gebruiken|Réutiliser
Verstuurd met TeamAssist aan {}. Een antwoord op deze mail gaat naar {}.|Envoyé avec TeamAssist à {}. Une réponse à cet e-mail parvient à {}.
Wie is er wanneer weg?|Qui est absent et quand ?
Er|Là
Laat|Tard
Tegelijk met|En même temps que
Alle wedstrijden van dit seizoen|Tous les matchs de cette saison
Er zijn nog geen wedstrijden bekend.|Aucun match n'est encore connu.
Al enkele keren niet gezien, zonder bericht:|Pas vu depuis plusieurs fois, sans nouvelles :
{}. Vraag eens hoe het gaat.|{}. Demandez comment ça va.
{} ({} keer na elkaar)|{} ({} fois de suite)
Niemand meldde zich af voor de komende weken.|Personne ne s'est désinscrit pour les prochaines semaines.
Volzet|Complet
Nog {} van {} plaatsen vrij|Encore {} places libres sur {}
Inschrijven kan tot en met {}|Inscription possible jusqu'au {} inclus
Inschrijven kan niet meer|Les inscriptions sont closes
Prijs: {}|Prix : {}
Prijs:|Prix :
Wachtlijst, nummer {}|Liste d'attente, numéro {}
Ingeschreven|Inscrit
Uitschrijven|Se désinscrire
Inschrijven|S'inscrire
Wachtlijst|Liste d'attente
Ik kom niet|Je ne viens pas
Van de wachtlijst voor {} gaan?|Quitter la liste d'attente pour {} ?
Uitschrijven voor {}? Je plaats gaat naar de volgende op de wachtlijst.|Se désinscrire de {} ? Ta place ira au suivant sur la liste d'attente.
Je schrijft je in voor {}. Prijs: {}. Betalen gebeurt niet in de app.|Tu t'inscris à {}. Prix : {}. Le paiement ne se fait pas dans l'app.
Je schrijft {} in voor {}. Prijs: {}. Betalen gebeurt niet in de app.|Tu inscris {} à {}. Prix : {}. Le paiement ne se fait pas dans l'app.
Je bent uitgeschreven.|Tu es désinscrit.
Je bent ingeschreven.|Tu es inscrit.
Alle plaatsen zijn weg. Je staat op de wachtlijst, nummer {}. Komt er een plaats vrij, dan krijg je een bericht.|Toutes les places sont prises. Tu es sur la liste d'attente, numéro {}. Si une place se libère, tu recevras un message.
Dat lukte niet: geen verbinding.|Ça n'a pas marché : pas de connexion.
inschrijven kan niet meer|les inscriptions sont closes
inschrijven doe je apart|l'inscription se fait séparément
Je hebt een plaats: {}, {}|Tu as une place : {}, {}
Je staat op de wachtlijst: {}, {}|Tu es sur la liste d'attente : {}, {}
Je hebt een plaats: {}, {} om {}|Tu as une place : {}, {} à {}
Je staat op de wachtlijst: {}, {} om {}|Tu es sur la liste d'attente : {}, {} à {}
Er is een plaats vrijgekomen voor {} op {}. Je staat niet meer op de wachtlijst.|Une place s'est libérée pour {} le {}. Tu n'es plus sur la liste d'attente.
Kan je niet meer? Zeg het dan in de app, bij Mijn agenda. Dan gaat de plaats naar de volgende.|Tu ne peux plus ? Dis-le dans l'app, sous Mon agenda. La place ira alors au suivant.
Voor {} op {} zijn er minder plaatsen dan eerst. Je staat nu op de wachtlijst. Komt er een plaats vrij, dan krijg je een bericht.|Pour {} le {}, il y a moins de places qu'avant. Tu es maintenant sur la liste d'attente. Si une place se libère, tu recevras un message.
Plaatsen: {}|Places : {}
Inschrijven: tot en met {}|Inscription : jusqu'au {} inclus
Prijs: {} (betalen gebeurt niet in de app)|Prix : {} (le paiement ne se fait pas dans l'app)
Inschrijven doe je in de app, bij Mijn agenda.|L'inscription se fait dans l'app, sous Mon agenda.
Volgend seizoen ({})|La saison prochaine ({})
Je speelt bij|Tu joues en
speelt bij|joue en
Ploeg voor volgend seizoen: {}|Équipe pour la saison prochaine : {}
Andere ploeg voor volgend seizoen: {}|Autre équipe pour la saison prochaine : {}
De ploegen voor {} zijn bekend. {} speelt dan bij {}.|Les équipes pour {} sont connues. {} jouera en {}.
De indeling voor {} is gewijzigd. {} speelt dan bij {}.|La répartition pour {} a changé. {} jouera en {}.
Vragen? Neem contact op met de club.|Des questions ? Contacte le club.
{} speelt volgend seizoen bij {}|{} jouera en {} la saison prochaine
Basketbal Vlaanderen aanvaardde dit account niet meer op {}. Lukt het aanmelden op hun website wel, klik dan op Opnieuw testen. Vul anders je wachtwoord opnieuw in.|Basketbal Vlaanderen n'acceptait plus ce compte le {}. Si la connexion fonctionne sur leur site, clique sur Tester à nouveau. Sinon, indique à nouveau ton mot de passe.
Verloop|Déroulement
Het verloop van een gespeelde wedstrijd zien? Vul bij Mijn gegevens je account van Basketbal Vlaanderen in. Het is niet verplicht.|Tu veux voir le déroulement d'un match joué ? Indique ton compte Basketbal Vlaanderen dans Mes données. Ce n'est pas obligatoire.
Basketbal Vlaanderen aanvaardde je account niet meer, dus het wedstrijdverloop is er even niet. Zet het recht bij Mijn gegevens.|Basketbal Vlaanderen n'acceptait plus ton compte, le déroulement des matchs n'est donc pas disponible pour l'instant. Corrige-le dans Mes données.
Verlenging {}|Prolongation {}
persoonlijke fout|faute personnelle
technische fout|faute technique
onsportieve fout|faute antisportive
fout|faute
1 vrije worp|1 lancer franc
{} vrije worpen|{} lancers francs
onbekend|inconnu
Punten|Points
Fouten|Fautes
Totaal|Total
Tegenstander|Adversaire
Fouten {}|Fautes {}
Van deze wedstrijd heeft Basketbal Vlaanderen geen verloop.|Basketbal Vlaanderen n'a pas de déroulement pour ce match.
Dit verloop komt uit op {}. De officiële uitslag is {}.|Ce déroulement donne {}. Le résultat officiel est {}.
Ophalen bij Basketbal Vlaanderen. Dat kan enkele seconden duren.|Demande à Basketbal Vlaanderen. Cela peut prendre quelques secondes.
Basketbal Vlaanderen aanvaardt de gebruikersnaam of het wachtwoord niet meer. Vul je account opnieuw in.|Basketbal Vlaanderen n'accepte plus le nom d'utilisateur ou le mot de passe. Indique à nouveau ton compte.
Basketbal Vlaanderen laat je account nu niet toe. Meld je eerst aan op hun website, en klik daarna op Opnieuw testen.|Basketbal Vlaanderen n'autorise pas ton compte pour l'instant. Connecte-toi d'abord sur leur site, puis clique sur Tester à nouveau.
Basketbal Vlaanderen vraagt nog iets, zoals nieuwe voorwaarden. Meld je eerst aan op hun website, en klik daarna op Opnieuw testen.|Basketbal Vlaanderen demande encore quelque chose, comme de nouvelles conditions. Connecte-toi d'abord sur leur site, puis clique sur Tester à nouveau.
je bewaarde account is niet meer te lezen. Vul het opnieuw in bij Mijn gegevens|ton compte conservé n'est plus lisible. Indique-le à nouveau dans Mes données
dat is genoeg voor vandaag, zodat de bond je account niet afsluit. Probeer het morgen opnieuw|c'est assez pour aujourd'hui, pour que la fédération ne bloque pas ton compte. Réessaie demain
Je account van Basketbal Vlaanderen werkt niet meer|Ton compte Basketbal Vlaanderen ne fonctionne plus
Je account van Basketbal Vlaanderen werkt niet meer. Kijk bij Mijn gegevens.|Ton compte Basketbal Vlaanderen ne fonctionne plus. Regarde dans Mes données.
Dat doe je in TeamAssist bij Mijn gegevens, onder je naam. Tot dan probeert TeamAssist het niet meer, zodat de bond je account niet afsluit. De rest van de app werkt gewoon verder.|Tu le fais dans TeamAssist, dans Mes données, sous ton nom. D'ici là, TeamAssist n'essaie plus, pour que la fédération ne bloque pas ton compte. Le reste de l'app continue de fonctionner.
je account van Basketbal Vlaanderen is daar niet gekoppeld aan een lidnummer. Dat regel je op hun website|ton compte Basketbal Vlaanderen n'y est pas lié à un numéro de membre. Cela se règle sur leur site
het opvragen bij Basketbal Vlaanderen werkt nu niet zoals verwacht. De beheerder kan het zien in het logboek|la demande à Basketbal Vlaanderen ne fonctionne pas comme prévu pour l'instant. L'administrateur peut le voir dans le journal
team of wedstrijd ontbreekt|équipe ou match manquant
die wedstrijd is er niet bij deze ploeg|ce match n'existe pas pour cette équipe
van deze wedstrijd is er geen verloop|il n'y a pas de déroulement pour ce match
vul eerst je account van Basketbal Vlaanderen in bij Mijn gegevens|indique d'abord ton compte Basketbal Vlaanderen dans Mes données
Basketbal Vlaanderen aanvaardde je account niet meer. Zet het eerst recht bij Mijn gegevens|Basketbal Vlaanderen n'acceptait plus ton compte. Corrige-le d'abord dans Mes données
Basketbal Vlaanderen toont dit verslag niet aan jouw account: het is bij de bond niet aangesloten bij deze club|Basketbal Vlaanderen ne montre pas ce rapport à ton compte : il n'est pas affilié à ce club auprès de la fédération
Wie niet scoorde en geen fout maakte, staat er niet bij. Van de tegenstander tonen we enkel rugnummers. Een groene streep is iets van de eigen ploeg.|Qui n'a pas marqué ni commis de faute n'est pas repris. De l'adversaire, nous ne montrons que les numéros. Un trait vert concerne ta propre équipe.
Mag de club foto's gebruiken op de site, op sociale media en in het clubblad? Kies je niets, dan geldt dat niet als ja. Je kan dit altijd wijzigen.|Le club peut-il utiliser des photos sur le site, sur les réseaux sociaux et dans le journal du club ? Si tu ne choisis rien, cela ne vaut pas comme un oui. Tu peux toujours changer d'avis.
Dit vragen we op dit toestel maar één keer. Overslaan mag: je vindt het later terug bij Mijn gegevens en Mijn voorkeuren.|Nous ne le demandons qu'une seule fois sur cet appareil. Tu peux passer : tu le retrouveras plus tard dans Mes données et Mes préférences.
Nog even aanvullen|Encore à compléter
Waarom zou je het wel doen? Basketbal Vlaanderen toont het verloop van jeugdwedstrijden enkel aan wie daar aangemeld is. Met jouw account vraagt TeamAssist dat in jouw naam op. Je ziet dan bij een gespeelde wedstrijd van je ploeg de knop Verloop: de score per periode, wie scoorde en de fouten. Voor de senioren heb je geen account nodig.|Pourquoi le faire quand même ? Basketbal Vlaanderen ne montre le déroulement des matchs de jeunes qu'aux personnes connectées. Avec ton compte, TeamAssist le demande en ton nom. Pour un match joué de ton équipe, tu vois alors le bouton Déroulement : le score par période, qui a marqué et les fautes. Pour les seniors, tu n'as pas besoin de compte.
Dan zie je meteen dat een training verplaatst is of dat je nog moet antwoorden. Je krijgt je mails ook nog.|Tu vois alors tout de suite qu'un entraînement est déplacé ou que tu dois encore répondre. Tu reçois toujours tes e-mails aussi.
Van jezelf|De toi-même
Voor de begeleiding van je ploeg (of die van je kind) en de beheerders, als er dringend iets is. Andere leden zien het niet, tenzij je dat zelf aanzet.|Pour l'encadrement de ton équipe (ou de celle de ton enfant) et les administrateurs, en cas d'urgence. Les autres membres ne le voient pas, sauf si tu l'actives toi-même.
Gelukt: de meldingen staan aan op dit toestel.|Réussi : les notifications sont activées sur cet appareil.
Vul je e-mailadres in. Je krijgt een mail met een code. Een wachtwoord is er niet.|Indique ton adresse e-mail. Tu reçois un e-mail avec un code. Il n'y a pas de mot de passe.
Stuur me een code|Envoie-moi un code
Kent de club|Si le club connaît
, dan is er een mail met een code onderweg. Dat kan een minuut duren.|, un e-mail avec un code est en route. Cela peut prendre une minute.
Tik niet op de link in die mail.|Ne touche pas le lien dans cet e-mail.
Die opent Safari in plaats van deze app, en daarna werkt de code niet meer. Typ de code hieronder.|Il ouvre Safari au lieu de cette app, et le code ne fonctionne plus ensuite. Tape le code ci-dessous.
Typ de code hieronder, of klik op de link in de mail.|Tape le code ci-dessous, ou clique sur le lien dans l'e-mail.
Kreeg je meer dan één mail? Enkel de code uit de laatste werkt. Een code blijft een uur geldig.|Tu as reçu plusieurs e-mails ? Seul le code du dernier fonctionne. Un code reste valable une heure.
kan over {} seconden|possible dans {} secondes
Je vroeg er al veel. Een nieuwe kan over {} minuten.|Tu en as déjà demandé beaucoup. Un nouveau dans {} minutes.
Dat waren te veel pogingen na elkaar. Wacht een minuut en probeer het dan opnieuw.|Trop d'essais à la suite. Attends une minute et réessaie.
Er kwam geen antwoord. Kijk of je internet hebt en probeer het opnieuw.|Pas de réponse. Vérifie ta connexion internet et réessaie.
Bezig met versturen …|Envoi en cours …
Bezig met aanmelden …|Connexion en cours …
Versturen lukte niet. Probeer het straks opnieuw.|L'envoi n'a pas fonctionné. Réessaie plus tard.
Nieuwe mail gevraagd. De code uit een vorige mail werkt niet meer.|Nouvel e-mail demandé. Le code d'un e-mail précédent ne fonctionne plus.
Die code klopt niet, of ze is niet meer geldig. Neem de code uit de laatste mail, of vraag een nieuwe mail.|Ce code n'est pas correct, ou il n'est plus valable. Prends le code du dernier e-mail, ou demande un nouvel e-mail.
die activiteit is al voorbij|cette activité est déjà passée
Eerder gebruikt op dit toestel|Déjà utilisé sur cet appareil
Vergeet {}|Oublier {}
probeer het straks opnieuw|réessaie plus tard
Er is een nieuwe versie van de app.|Il y a une nouvelle version de l'app.
Nu openen|Ouvrir maintenant
Je hebt meldingen voor TeamAssist geblokkeerd. Zet ze terug aan op je iPhone bij Instellingen, Meldingen, TeamAssist, en kom dan hier terug.|Tu as bloqué les notifications de TeamAssist. Réactive-les sur ton iPhone dans Réglages, Notifications, TeamAssist, puis reviens ici.
Niet gelukt: de meldingen staan nog uit. Het liep mis bij {}: {}. Sluit de app helemaal, open ze opnieuw en probeer het nog eens. De beheerder ziet dit in het logboek.|Échec : les notifications sont toujours désactivées. Problème lors de : {} : {}. Ferme complètement l'app, rouvre-la et réessaie. Le gestionnaire voit ceci dans le journal.
is je code voor TeamAssist|est ton code pour TeamAssist
Dit is je code om je aan te melden bij TeamAssist:|Voici ton code pour te connecter à TeamAssist :
Typ ze in de app of op de pagina waar je ze vroeg. Of tik hier:|Tape-le dans l'app ou sur la page où tu l'as demandé. Ou touche ici :
Met deze code bevestig je je nieuwe e-mailadres bij TeamAssist:|Avec ce code, tu confirmes ta nouvelle adresse e-mail chez TeamAssist :
Ze werkt een half uur, en één keer.|Il fonctionne pendant une demi-heure, et une seule fois.
Vroeg je dit niet zelf? Dan hoef je niets te doen. Geef de code aan niemand door, ook niet aan iemand van de club.|Tu n'as rien demandé ? Alors tu n'as rien à faire. Ne donne le code à personne, même pas à quelqu'un du club.
Aanmelden: {}|Se connecter : {}
Wil je je hier aanmelden als|Veux-tu te connecter ici en tant que
Vroeg je deze mail in de app op je beginscherm? Typ dan daar de code uit de mail. Vroeg je hem niet zelf, meld je dan niet aan.|Tu as demandé ce mail dans l'app sur ton écran d'accueil ? Tape alors le code du mail dans l'app. Tu ne l'as pas demandé toi-même ? Alors ne te connecte pas.
Hier aanmelden|Se connecter ici
Niet aanmelden|Ne pas se connecter
Zet de app eerst op je beginscherm.|Ajoute d'abord l'app à ton écran d'accueil.
Enkel zo krijg je op een iPhone of iPad meldingen. Meld je daarna in de app zelf aan, want die deelt niets met Safari.|Sur un iPhone ou un iPad, c'est la seule façon de recevoir des notifications. Connecte-toi ensuite dans l'app même, car elle ne partage rien avec Safari.
. Staat dat er niet, open deze pagina dan eerst in Safari zelf.|. Tu ne le vois pas ? Ouvre d'abord cette page dans Safari même.
Open TeamAssist via het icoon en meld je daar aan.|Ouvre TeamAssist via l'icône et connecte-toi là.
Staat ze er al, open ze dan via het icoon. Liever gewoon hier? Dat kan ook.|Elle y est déjà ? Ouvre-la via l'icône. Tu préfères rester ici ? C'est possible aussi.
Open deze pagina liever in Safari.|Ouvre plutôt cette page dans Safari.
Daar zet je de app op je beginscherm, en enkel zo krijg je op een iPhone of iPad meldingen.|Là, tu peux ajouter l'app à ton écran d'accueil. Sur un iPhone ou un iPad, c'est la seule façon de recevoir des notifications.
Open deze pagina liever in Chrome.|Ouvre plutôt cette page dans Chrome.
In dit venster blijf je misschien niet aangemeld.|Dans cette fenêtre, tu ne resteras peut-être pas connecté.
Adres kopiëren|Copier l'adresse
Typ de code hieronder.|Tape le code ci-dessous.
De link in die mail opent Safari, en niet deze app.|Le lien dans ce mail ouvre Safari, et pas cette app.
Een code werkt een half uur, en enkel op het toestel waar je ze vroeg.|Un code fonctionne pendant une demi-heure, et seulement sur l'appareil où tu l'as demandé.
Deze link werkt niet meer. Vraag een nieuwe mail.|Ce lien ne fonctionne plus. Demande un nouveau mail.
De app antwoordt even niet. Je blijft aangemeld; probeer het straks opnieuw.|L'app ne répond pas pour le moment. Tu restes connecté ; réessaie plus tard.
Er is een mail met een code onderweg naar {}. Typ de code hierboven.|Un mail avec un code est en route vers {}. Tape le code ci-dessus.
dat kan enkel vanuit de app zelf|c'est seulement possible depuis l'app même
Waar je aangemeld bent|Où tu es connecté
Tot je afmeldt, of tot je er meer dan een jaar niet langskomt. Een code een half uur.|Jusqu'à ce que tu te déconnectes, ou si tu n'y passes pas pendant plus d'un an. Un code, une demi-heure.
Op welke toestellen je aangemeld bent, en wanneer je de app daar laatst gebruikte.|Sur quels appareils tu es connecté, et quand tu y as utilisé l'app pour la dernière fois.
Je aangemeld houden, en je laten nakijken of het jouw toestellen zijn.|Te garder connecté, et te laisser vérifier que ce sont bien tes appareils.
Supabase: daar liep het aanmelden vroeger. Er staat enkel nog je e-mailadres en wanneer je je aanmeldde, tot we dat project sluiten.|Supabase : la connexion passait par là avant. Il n'y reste que ton adresse e-mail et quand tu t'es connecté, jusqu'à ce que nous fermions ce projet.
Resend: het versturen van mails, ook die met je aanmeldcode.|Resend : l'envoi des mails, y compris celui avec ton code de connexion.
Is dat adres bij ons bekend, dan is er een code onderweg.|Si nous connaissons cette adresse, un code est en route.
die code klopt niet, of ze is niet meer geldig|ce code n'est pas correct, ou il n'est plus valable
die code of link is niet meer geldig|ce code ou ce lien n'est plus valable
Waar ben je aangemeld?|Où es-tu connecté ?
Ben je een toestel kwijt, of was het niet van jou? Meld het hier af. Zie je iets wat je niet kent, meld het dan ook af en laat het weten aan de club.|Tu as perdu un appareil, ou il n'était pas à toi ? Déconnecte-le ici. Tu vois quelque chose que tu ne connais pas ? Déconnecte-le aussi et préviens le club.
Onbekend toestel|Appareil inconnu
onbekend toestel|appareil inconnu
(dit toestel)|(cet appareil)
Aangemeld op {}|Connecté le {}
Laatst gebruikt op {}|Dernière utilisation : {}
Krijgt meldingen|Reçoit des notifications
Overal elders afmelden|Déconnecter partout ailleurs
Dit toestel afmelden? Wie de app daar opent, moet zich opnieuw aanmelden. De meldingen stoppen er ook.|Déconnecter cet appareil ? Pour y ouvrir l'app, il faudra se reconnecter. Les notifications s'y arrêtent aussi.
Overal afmelden, behalve op dit toestel? De meldingen stoppen daar ook.|Déconnecter partout, sauf sur cet appareil ? Les notifications s'y arrêtent aussi.
Afgemeld.|Déconnecté.
welk toestel?|quel appareil ?
meldingen via {} kennen we niet|nous ne connaissons pas les notifications via {}
Met dit adres meld je je aan. We sturen eerst een code naar het nieuwe adres; pas als je die intypt, verandert er iets. Op je andere toestellen meld je je daarna opnieuw aan.|Tu te connectes avec cette adresse. Nous envoyons d'abord un code à la nouvelle adresse ; rien ne change tant que tu ne l'as pas tapé. Sur tes autres appareils, tu te reconnectes ensuite.
Link uitzetten|Désactiver le lien
De link uitzetten? Je agenda-app krijgt dan niets meer. Een nieuwe maken kan altijd.|Désactiver le lien ? Ton appli d'agenda ne recevra alors plus rien. Tu peux toujours en créer un nouveau.
De link werkt niet meer.|Le lien ne fonctionne plus.
De club haalde je adres van je fiche. Aanmelden met dit adres kan niet meer.|Le club a retiré ton adresse de ta fiche. Tu ne peux plus te connecter avec cette adresse.
De club wijzigde je adres. Aanmelden met dit adres kan niet meer.|Le club a modifié ton adresse. Tu ne peux plus te connecter avec cette adresse.
Aanmelden met dit adres kan niet meer.|Tu ne peux plus te connecter avec cette adresse.
je meldde vandaag al genoeg; spreek de club rechtstreeks aan|tu as déjà signalé assez aujourd'hui ; contacte directement le club
je meldde vandaag al genoeg; spreek de begeleiding rechtstreeks aan|tu as déjà signalé assez aujourd'hui ; contacte directement l'encadrement
je vroeg het vandaag al genoeg; probeer het morgen opnieuw|tu l'as déjà assez demandé aujourd'hui ; réessaie demain
er ging iets mis aan onze kant; probeer het zo meteen opnieuw|quelque chose s'est mal passé de notre côté ; réessaie dans un instant
Niet alles kon opgehaald worden. Dat ligt aan de app, niet aan jou.|Tout n'a pas pu être chargé. Cela vient de l'appli, pas de toi.
Selectie gewijzigd — {}|Sélection modifiée — {}
Je staat nu wel op de selectie voor de wedstrijd van {}.{}|Tu es maintenant dans la sélection pour le match de {}.{}
Je staat niet meer op de selectie voor de wedstrijd van {}.|Tu n'es plus dans la sélection pour le match de {}.
Toevoegen|Ajouter
Meer|Plus
al {} van de {} keer erbij|déjà {} fois sur {} dans la sélection
{} gekozen.{}|{} choisi(s).{}
Op het wedstrijdblad van de bond mogen er hoogstens {}.|Sur la feuille de match de la fédération, il en faut au maximum {}.
Gepubliceerd: elke speler kreeg bericht en ziet het in Mijn agenda. Wijzig je nog iets, dan krijgt enkel wie erbij komt of wegvalt bericht.|Publiée : chaque joueur a reçu un message et le voit dans Mon agenda. Si tu modifies encore quelque chose, seuls ceux qui s'ajoutent ou qui n'en sont plus reçoivent un message.
(al {} keer)|(déjà {} fois)
Andere leden|Autres membres
Er is niets veranderd.|Rien n'a changé.
Valt weg: {}.|N'en est plus : {}.
Komt erbij: {}.|S'ajoute : {}.
{} De rest van de ploeg krijgt geen bericht.|{} Le reste de l'équipe ne reçoit pas de message.
{} bericht.|{} un message.
Eén speler krijgt|Un joueur reçoit
{} spelers krijgen|{} joueurs reçoivent
Deze selectie van {} publiceren? Elke speler krijgt bericht of hij erbij is.{}|Publier cette sélection de {} ? Chaque joueur reçoit un message disant s'il en fait partie.{}
Let op: op het wedstrijdblad mogen er hoogstens {}.|Attention : sur la feuille de match, il en faut au maximum {}.
Wie was er?|Qui était là ?
Nog niet ingevuld: {}.|Pas encore rempli : {}.
Reden dit seizoen al:|Ont déjà conduit cette saison :
{} ({} keer)|{} ({} fois)
Je ploeg is gewijzigd: {}|Ton équipe a changé : {}
Nieuw bij {}: {}.|Nouveau dans {} : {}.
Niet meer bij {} volgens Basketbal Vlaanderen: {}. In de app blijft die naam staan.|Plus dans {} selon Basketbal Vlaanderen : {}. Dans l'app, ce nom reste affiché.
Niet meer bij {}: {}.|Plus dans {} : {}.
Klopt dat niet? Laat het weten aan een beheerder van de club.|Ce n'est pas correct ? Préviens un administrateur du club.
Leden|Membres
Geld|Argent
Instellen|Réglages
Scherm|Écran
Van de club|Du club
Voor coaches en ploegverantwoordelijken|Pour les coachs et les responsables d'équipe
Vertrouwelijk: je belt of mailt rechtstreeks. De beheerders zien dit niet.|Confidentiel : tu appelles ou écris directement. Les gestionnaires ne voient rien.
Bij wie kan je terecht?|À qui peux-tu t'adresser ?
Knoppen|Boutons
gekopieerd|copié
De beheerders zien je naam. Hun antwoord krijg je als bericht, en het staat hieronder.|Les responsables voient ton nom. Tu reçois leur réponse par message, et elle apparaît ci-dessous.
Wat je aan de club vroeg|Ce que tu as demandé au club
wacht op antwoord|en attente de réponse
beantwoord|répondu
afgehandeld|traité
Verstuurd naar de beheerders van de club. Hun antwoord komt hieronder te staan.|Envoyé aux responsables du club. Leur réponse apparaîtra ci-dessous.
Vragen aan de club|Questions au club
Face ID of vingerafdruk|Face ID ou empreinte
Tot je ze weghaalt, of tot je vertrek.|Jusqu’à ce que tu les supprimes, ou jusqu’à ton départ.
Jij en de beheerders van de club.|Toi et les responsables du club.
Tot een jaar na het antwoord, of tot je vertrek.|Jusqu’à un an après la réponse, ou jusqu’à ton départ.
Wat je aan de club vroeg, en het antwoord.|Ce que tu as demandé au club, et la réponse.
Je antwoorden, en weten dat het gebeurd is.|Te répondre, et savoir que c’est fait.
Een sleutel waarmee je toestel bewijst dat jij het bent. Je gezicht of vingerafdruk zelf komt nooit bij ons.|Une clé avec laquelle ton appareil prouve que c’est toi. Ton visage ou ton empreinte ne nous parvient jamais.
Je laten aanmelden zonder mail.|Te permettre de te connecter sans e-mail.
Stelde je Face ID of je vingerafdruk al in?|As-tu déjà configuré Face ID ou ton empreinte ?
Aanmelden met Face ID of vingerafdruk|Se connecter avec Face ID ou une empreinte
Dan heb je geen code uit een mail meer nodig. Je gezicht of vingerafdruk blijft op je toestel: de club krijgt die nooit.|Tu n’as alors plus besoin d’un code reçu par e-mail. Ton visage ou ton empreinte reste sur ton appareil : le club ne les reçoit jamais.
Instellen op dit toestel|Configurer sur cet appareil
Dit toestel of deze browser kan dat niet.|Cet appareil ou ce navigateur ne le permet pas.
Weghalen|Supprimer
Weggehaald.|Supprimé.
Dit is hier niet meer ingesteld. Meld je aan met een code, en stel het daarna opnieuw in bij Mijn voorkeuren.|Ce n’est plus configuré ici. Connecte-toi avec un code, puis configure-le à nouveau dans Mes préférences.
Niet aangemeld. Stelde je het nog niet in? Vraag dan een code.|Pas connecté. Tu ne l’as pas encore configuré ? Demande alors un code.
Aanmelden lukte niet. Vraag een code.|La connexion a échoué. Demande un code.
Deze link werkt niet meer. Een link werkt één keer, en een half uur lang. Vraag een nieuwe mail.|Ce lien ne fonctionne plus. Un lien fonctionne une seule fois, pendant une demi-heure. Demande un nouvel e-mail.
Ingesteld op {}|Configuré le {}
Niet gelukt: {}|Échec : {}
Ingesteld. De volgende keer kies je op het aanmeldscherm „Aanmelden met Face ID of vingerafdruk”.|Configuré. La prochaine fois, choisis « Se connecter avec Face ID ou une empreinte » sur l’écran de connexion.
Op dit toestel staat het al ingesteld.|C’est déjà configuré sur cet appareil.
Er is niets ingesteld. Je kan het opnieuw proberen.|Rien n’a été configuré. Tu peux réessayer.
Weghalen? Aanmelden doe je daar dan weer met een code uit een mail.|Supprimer ? Tu t’y connecteras alors à nouveau avec un code reçu par e-mail.
Antwoord op je vraag aan de club|Réponse à ta question au club
De club antwoordde op je vraag|Le club a répondu à ta question
Je vraag en dit antwoord staan in de app, onder je naam bij 'Vraag, probleem of idee'.|Ta question et cette réponse se trouvent dans l’application, sous ton nom, dans « Question, problème ou idée ».
je hebt geen e-mailadres in de app|tu n’as pas d’adresse e-mail dans l’application
dat waren te veel pogingen; probeer het over vijf minuten opnieuw|c’était trop d’essais ; réessaie dans cinq minutes
dat lukte niet; probeer het opnieuw|cela n’a pas fonctionné ; réessaie
dat kan niet: je hebt er al {}, of deze bestaat al. Haal er eerst een weg|impossible : tu en as déjà {}, ou celle-ci existe déjà. Supprime d’abord une clé
Aanmelden met Face ID of vingerafdruk staat aan|La connexion avec Face ID ou une empreinte est activée
Vanaf nu kan je je aanmelden met Face ID of een vingerafdruk{}.|Tu peux désormais te connecter avec Face ID ou une empreinte{}.
Was jij dit niet? Haal het dan weg in de app, bij Mijn voorkeuren, en laat het weten aan de club.|Ce n’était pas toi ? Supprime-le alors dans l’application, sous Mes préférences, et préviens le club.
Doorgaan|Continuer
Kiezen|Choisir
Nota|Note
Iedereen van de ploeg ziet dit in Mijn agenda, bij deze activiteit.|Toute l’équipe voit ceci dans Mon agenda, à cette activité.
Ook als bericht sturen|Envoyer aussi comme message
Nota weghalen|Supprimer la note
De nota is weg.|La note est supprimée.
Wisselschema U10|Schéma de rotation U10
Wisselschema|Schéma de rotation
Volgens het slangensysteem van de bond: vier op het veld, en één vervanging per quarter. Tik op wie je vervangt, dan schuift de rest mee. Het schema blijft op dit toestel en werkt verder als het internet wegvalt.|Selon le « système du serpent » de la fédération : quatre sur le terrain et un remplacement par quart-temps. Touche le joueur que tu remplaces, et la suite s'adapte. Le schéma reste sur cet appareil et continue de fonctionner si internet est coupé.
Volgorde en wie meespeelt|Ordre et qui joue
Neem dezelfde volgorde als op het wedstrijdblad.|Prends le même ordre que sur la feuille de match.
Opnieuw beginnen|Recommencer
Afdrukken|Imprimer
is de volgende in de slang. Hoelang speelt de invaller?|est le suivant dans le serpent. Combien de temps joue le remplaçant ?
Meer dan 2 minuten|Plus de 2 minutes
meer dan 2 minuten|plus de 2 minutes
2 minuten of minder|2 minutes ou moins
Er is niemand om in te vallen.|Il n'y a personne pour remplacer.
vervangen in periode {}|à remplacer en période {}
Toch niet vervangen|Ne pas remplacer
Speelt vanaf deze periode niet meer mee|Ne joue plus à partir de cette période
Quarter {}|Quart-temps {}
Periode {}|Période {}
S: speelt. V: valt in.|S : joue. V : remplaçant.
Speler|Joueur
Eerder|Plus tôt
Later|Plus tard
tot en met periode {}|jusqu'à la période {} incluse
Speelt weer mee|Rejoue
Er zijn minstens {} spelers nodig.|Il faut au moins {} joueurs.
Aantal periodes:|Nombre de périodes :
Het schema begint opnieuw.|Le schéma recommence.
Vrije zaaluren op {}|Heures de salle libres le {}
Geen enkele zaal is dan nog vrij.|Aucune salle n'est encore libre ce jour-là.
De dagen erna|Les jours suivants
nog {} van {} vrij|encore {} sur {} libre(s)
kies een dag|choisis un jour
Dit duurt langer dan gewoonlijk.|C'est plus long que d'habitude.
Nog bezig. Er komt nog geen antwoord.|Encore en cours. Il n'y a pas encore de réponse.
Er is niets ingesteld. Annuleerde je het niet zelf? Kijk dan op een iPhone bij Instellingen, je naam, iCloud, Wachtwoorden: dat moet aanstaan. Probeer het daarna opnieuw.|Rien n'a été configuré. Tu n'as pas annulé toi-même ? Sur un iPhone, regarde alors dans Réglages, ton nom, iCloud, Mots de passe : cela doit être activé. Réessaie ensuite.
Er kwam geen antwoord. Probeer het opnieuw.|Il n'y a pas eu de réponse. Réessaie.
openen duurde lang|l'ouverture a été longue
Face ID instellen mislukt|la configuration de Face ID a échoué
Dan heb je de volgende keer geen code uit een mail nodig. Je gezicht of vingerafdruk blijft op je toestel: de club krijgt die nooit.|La prochaine fois, tu n'auras pas besoin d'un code reçu par e-mail. Ton visage ou ton empreinte reste sur ton appareil : le club ne les reçoit jamais.
Vraagt je toestel om een passkey (toegangssleutel) te bewaren? Kies dan ja: daarmee meld je je hier aan.|Ton appareil demande d'enregistrer une clé d'accès (passkey) ? Accepte : c'est avec elle que tu te connectes ici.
Je ziet de gegevens van {}.|Tu vois les données de {}.
Vernieuwen …{}|Actualisation …{}
Vernieuwen lukt nog niet.{} De app blijft het proberen.|L'actualisation ne réussit pas encore.{} L'app continue d'essayer.
Geen verbinding met de app.|Pas de connexion avec l'app.
Dit duurt langer dan gewoonlijk. Je hoeft niets te doen.|C'est plus long que d'habitude. Tu ne dois rien faire.
Kies een scherm ({})|Choisis un écran ({})
wie {} doet, komt. Geef de taak eerst terug, of meld een probleem|qui fait {} vient. Rends d'abord la tâche, ou signale un problème
die persoon heeft al een andere taak bij deze wedstrijd|cette personne a déjà une autre tâche à ce match
Blijf je volgend seizoen?|Tu restes la saison prochaine ?
weet het nog niet|ne sait pas encore
Weet het nog niet|Pas encore décidé
Je blijft|Tu restes
Je stopt|Tu arrêtes
Je weet het nog niet|Tu ne sais pas encore
blijft|reste
stopt|arrête
Blijft|Reste
Stopt|Arrête
Ik blijf|Je reste
Ik stop|J'arrête
als coach|comme coach
als speler|comme joueur
Zo weet de club op tijd hoeveel ploegen ze kan maken. Wijzigen kan tot en met {}. Van de club zien enkel de beheerders en de coördinatoren je antwoord.|Ainsi, le club sait à temps combien d'équipes il peut former. Tu peux modifier jusqu'au {} inclus. Au club, seuls les administrateurs et les coordinateurs voient ta réponse.
Dat kan tot en met {}.|C'est possible jusqu'au {} inclus.
Nog geen antwoord: blijft {} volgend seizoen?|Pas encore de réponse : {} reste la saison prochaine ?
Blijft {} volgend seizoen?|{} reste la saison prochaine ?
De club bereidt {} voor en wil graag weten of {} blijft.|Le club prépare {} et aimerait savoir si {} reste.
Antwoord in de app, bij Overzicht: blijft, stopt of weet het nog niet. Dat kan tot en met {}.|Réponds dans l'app, sous Aperçu : reste, arrête ou ne sait pas encore. C'est possible jusqu'au {} inclus.
Zo weet de club op tijd hoeveel ploegen ze kan maken.|Ainsi, le club sait à temps combien d'équipes il peut former.
Blijft {} volgend seizoen? Antwoord tot en met {}|{} reste la saison prochaine ? Réponds jusqu'au {} inclus
Jij, je ouders, de beheerders en de coördinatoren.|Toi, tes parents, les administrateurs et les coordinateurs.
Tot {opkuis}, als dat seizoen begint.|Jusqu'au {opkuis}, quand cette saison commence.
Of je volgend seizoen blijft, stopt of het nog niet weet, als speler of als coach.|Si tu restes la saison prochaine, si tu arrêtes ou si tu ne sais pas encore, comme joueur ou comme coach.
Weten hoeveel ploegen we kunnen maken.|Savoir combien d'équipes nous pouvons former.
kies blijft, stopt of weet het nog niet|choisis reste, arrête ou pas encore décidé
dat kan enkel voor jezelf of je kind|c'est possible uniquement pour toi-même ou ton enfant
dat kan enkel vanuit het huidige seizoen|c'est possible uniquement depuis la saison en cours
antwoorden kan niet meer in de app; vraag het aan de club|il n'est plus possible de répondre dans l'app ; adresse-toi au club
die vraag is er niet voor deze persoon|cette question ne concerne pas cette personne
Competitie|Championnat
Beker|Coupe
Oefenwedstrijd|Match amical
Oefenwedstrijd of toernooi|Match amical ou tournoi
seconden|secondes
Ploegafg.|Délégué
Melding sluiten|Fermer le message
Mee met|Avec
{} auto|{} voiture
{} auto's|{} voitures
1 plaats vrij|1 place libre
{} plaatsen vrij|{} places libres
de club verstuurt nog geen berichten|le club n'envoie pas encore de messages
er is geen testadres ingevuld|aucune adresse de test n'est renseignée
Jij|Toi
{} personen kregen geen bericht{}: verwittig hen zelf.|{} personnes n'ont pas reçu de message{} : préviens-les toi-même.
{} persoon kreeg geen bericht{}: verwittig hen zelf.|{} personne n'a pas reçu de message{} : préviens-la toi-même.
{} personen kregen geen bericht{}.|{} personnes n'ont pas reçu de message{}.
{} persoon kreeg geen bericht{}.|{} personne n'a pas reçu de message{}.
fluiten om {}|siffler à {}
training om {}|entraînement à {}
wedstrijd om {}|match à {}
taak om {}|tâche à {}
seizoen {}|saison {}
Niets afgesproken.|Rien de convenu.
Ik|Moi
Voor je gezin|Pour ta famille
Voor de ploeg|Pour l'équipe
enkel jullie zien dit|vous seuls le voyez
iedereen van de ploeg ziet dit|toute l'équipe le voit
Tik nog eens op je keuze om ze weg te halen.|Touche encore ton choix pour le retirer.
Is er plaats voor andere spelers? Zet je auto dan hieronder, voor de ploeg.|Il y a de la place pour d'autres joueurs ? Ajoute ta voiture ci-dessous, pour l'équipe.
Vervoer in het gezin|Transport en famille
je kan dit enkel voor jezelf of je kind regelen|tu ne peux le faire que pour toi ou ton enfant
dat is geen ouder van dit kind|ce n'est pas un parent de cet enfant
dat is intussen al geregeld met een auto van de ploeg|c'est entre-temps déjà arrangé avec une voiture de l'équipe
nog {} plaatsen vrij|encore {} places libres
nog 1 plaats vrij|encore 1 place libre
vol|complet
uitgesteld, nieuwe datum nog niet gekend|reporté, nouvelle date pas encore connue
beide ploegen|les deux équipes
de tegenstander|l'adversaire
Uitgesteld: {}, {}|Reporté : {}, {}
Er is forfait gegeven door {}. De wedstrijd gaat niet door.|Forfait déclaré par {}. Le match n'a pas lieu.
Ze gaat niet door op dit moment. Een nieuwe datum is er nog niet: je krijgt bericht zodra Basketbal Vlaanderen er een doorgeeft.|Le match n'a pas lieu à ce moment-là. Il n'y a pas encore de nouvelle date : tu recevras un message dès que Basketbal Vlaanderen en communique une.
Basketbal Vlaanderen haalde deze wedstrijd van de kalender.|Basketbal Vlaanderen a retiré ce match du calendrier.
Er staat wel een andere op tegen dezelfde ploeg: {}.|Un autre match contre la même équipe y figure bien : {}.
Eerder kreeg je bericht dat ze niet doorging. Ze staat nu toch weer op de kalender.|Tu avais reçu un message disant qu'il n'avait pas lieu. Il est à nouveau au calendrier.
Kijk na of je antwoord nog klopt: {}|Vérifie si ta réponse est encore correcte : {}
Je taak bij deze wedstrijd telt dus opnieuw. Lukt dat niet, meld het in de app.|Ta tâche lors de ce match est donc de nouveau valable. Si tu ne peux pas, signale-le dans l'app.
Je aanduiding als official telt dus opnieuw. Lukt dat niet, meld het in de app.|Ta désignation comme officiel est donc de nouveau valable. Si tu ne peux pas, signale-le dans l'app.
Je taak bij deze wedstrijd vervalt.|Ta tâche lors de ce match est annulée.
Je hoeft niet te komen als official.|Tu ne dois pas venir comme officiel.
{} wedstrijden: gaan niet door of zijn uitgesteld|{} matchs : annulés ou reportés
UITGESTELD: {}|REPORTÉ : {}
Gaat toch door: {}|A quand même lieu : {}
staat niet meer op de kalender|n'est plus au calendrier
is uitgesteld, nieuwe datum nog niet gekend|est reporté, nouvelle date pas encore connue
gaat niet door, er is forfait gegeven|n'a pas lieu, forfait
Niets te beantwoorden als youth official|Rien à répondre comme youth official
Niets te beantwoorden voor {} als youth official|Rien à répondre pour {} comme youth official
Niets te beantwoorden als youth official — {}|Rien à répondre comme youth official — {}
Ziet de vergoedingen en sluit ze af. Beheert het lidgeld.|Voit les indemnités et les clôture. Gère la cotisation.
Lidgeld|Cotisation
Nog te betalen|À payer
Nog te betalen, {} is al betaald|À payer, {} déjà payé
Betaald|Payé
Betaald, en {} te veel. Neem contact op met de club.|Payé, et {} de trop. Prends contact avec le club.
Niets te betalen|Rien à payer
De club vulde nog geen bedrag in|Le club n'a pas encore indiqué de montant
Kopiëren|Copier
Er is nu geen lidgeld om te tonen.|Il n'y a pas de cotisation à afficher pour le moment.
Ben je jonger dan 18, dan zien je ouders het in hun app.|Si tu as moins de 18 ans, tes parents la voient dans leur app.
QR-code om te betalen|Code QR pour payer
Open je bankapp op een ander toestel, kies om een QR-code te scannen, en kijk na wat er staat voor je bevestigt. Betaal je op dit toestel, kopieer dan de gegevens.|Ouvre ton app bancaire sur un autre appareil, choisis de scanner un code QR et vérifie ce qui s'affiche avant de confirmer. Si tu paies sur cet appareil, copie les données.
Op naam van|Au nom de
Rekening|Compte
Rekening kopiëren|Copier le compte
Bedrag|Montant
Bedrag kopiëren|Copier le montant
Mededeling|Communication
Mededeling kopiëren|Copier la communication
Gebruik deze mededeling zoals ze er staat: zo weet de club voor wie je betaalt.|Utilise cette communication telle quelle : ainsi, le club sait pour qui tu paies.
Ontvangen|Reçu
Een betaling staat hier pas als de club ze verwerkt heeft. Dat kan enkele dagen duren: betaal dus geen tweede keer.|Un paiement n'apparaît ici qu'une fois traité par le club. Cela peut prendre quelques jours : ne paie donc pas une deuxième fois.
De app zet het rekeningnummer van de club nooit in een mail. Vertrouw een mail met een rekeningnummer niet, en kijk het hier na.|L'app ne met jamais le numéro de compte du club dans un e-mail. Ne te fie pas à un e-mail avec un numéro de compte, et vérifie-le ici.
Gekopieerd|Copié
Kopiëren lukte niet vanzelf. De tekst is geselecteerd: kopieer hem zelf.|La copie automatique n'a pas fonctionné. Le texte est sélectionné : copie-le toi-même.
Hoeveel lidgeld je moet betalen, en wat je wanneer betaalde. Nooit je rekeningnummer, en ook niet waarom een bedrag anders is.|Combien de cotisation tu dois payer, et ce que tu as payé et quand. Jamais ton numéro de compte, ni pourquoi un montant est différent.
Weten wie betaalde, en je tonen hoe je betaalt.|Savoir qui a payé, et te montrer comment payer.
Er is nog geen rangschikking voor je ploegen. Bij de U8, U10 en U12 houdt Basketbal Vlaanderen er geen bij.|Il n'y a pas encore de classement pour tes équipes. Pour les U8, U10 et U12, Basketbal Vlaanderen n'en tient pas.
nog niet begonnen|pas encore commencé
Nieuw seizoen|Nouvelle saison
Opvolging|Suivi
Kalender en zalen|Calendrier et salles
Leden en ploegen|Membres et équipes
Zalen|Salles
Financieel|Finances
Techniek|Technique
Thema's|Thèmes
Nog geen clubs om te volgen. Voeg ze toe bij YO → Instellingen → Regio.|Pas encore de clubs à suivre. Ajoute-les dans YO → Réglages → Région.
Als beheerder: alles voor de club staat in het tabblad "Beheer".|Comme gestionnaire : tout pour le club se trouve dans l'onglet « Gestion ».
Voor de vergoedingen: die staan in het tabblad "Beheer", bij "Vergoedingen".|Pour les indemnités : elles se trouvent dans l'onglet « Gestion », sous « Indemnités ».
Je vindt de melding in de app, bij Beheer, Techniek, onder 'Meldingen over de app'.|Tu trouves le signalement dans l'app, sous Beheer, Techniek, dans 'Meldingen over de app'.
Mail: niet verstuurd. Berichten worden omgeleid, maar er is geen testadres ingevuld. Een Club Admin vult het in bij Beheer, Club, Instellingen: Testadres.|E-mail : pas envoyé. Les messages sont redirigés, mais aucune adresse de test n'est indiquée. Un Admin club la remplit dans Gestion, Club, Réglages.
Iemand anders|Quelqu'un d'autre
Hoe gaat {}?|Comment va {} ?
Hoe ga je?|Comment y vas-tu ?
En terug?|Et le retour ?
En {} terug?|Et {} au retour ?
Dit geldt elke week op deze dag, in deze zaal.|Ceci vaut chaque semaine ce jour-là, dans cette salle.
Niet meer elke week|Plus chaque semaine
Anders dan gewoonlijk:|Différent de d'habitude :
Elke week op deze dag zo|Comme ça chaque semaine, ce jour-là
Altijd zo|Toujours comme ça
Zo gaat het bij elke training. Dat wijzig je in Mijn voorkeuren.|C'est ainsi à chaque entraînement. Tu modifies cela dans Mes préférences.
Zelf|Autonome
Heen en terug naar de training|Aller et retour pour l'entraînement
Terug op dezelfde manier|Retour de la même façon
Het gezin. Bij een wedstrijd ziet de begeleiding enkel dat het geregeld is, niet hoe.|La famille. Pour un match, l'encadrement voit seulement que c'est arrangé, pas comment.
Binnen het gezin afspreken hoe je gaat en wie rijdt.|Convenir en famille de la façon d'y aller et de qui conduit.
die training of wedstrijd bestaat niet|cet entraînement ou ce match n'existe pas
deze training gaat niet door|cet entraînement n'a pas lieu
deze training is voorbij|cet entraînement est terminé
deze wedstrijd is voorbij|ce match est terminé
zeg of het een training of een wedstrijd is|précise s'il s'agit d'un entraînement ou d'un match
kies heen of terug|choisis aller ou retour
zo kan je hier niet komen|ce moyen n'est pas possible ici
zeg of het elke week zo is|précise si c'est ainsi chaque semaine
kies eerst hoe het heen of terug gaat|choisis d'abord comment se fait l'aller ou le retour
heen|aller
terug|retour
Aangesloten bij een andere club?|Affilié à un autre club ?
Naam van de club|Nom du club
Lidnummer bewaren|Enregistrer le numéro
je lidnummer komt van de bond. Klopt het niet, vraag het dan aan de club|ton numéro de membre vient de la fédération. S'il n'est pas correct, demande au club
dat heeft de club ingevuld. Klopt het niet, vraag het dan aan de club|c'est le club qui l'a rempli. Si ce n'est pas correct, demande au club
vul ook je lidnummer in|indique aussi ton numéro de membre
dat lidnummer kan niet. Kijk het na, of vraag het aan de club|ce numéro de membre n'est pas possible. Vérifie-le, ou demande au club
Spelers zonder ploeg toevoegen|Ajouter des joueurs sans équipe
Spelers van deze leeftijd die bij de club aangesloten zijn en nog in geen enkele ploeg zitten. Zoek je iemand die jonger of ouder is, vraag het dan aan een beheerder.|Des joueurs de cet âge affiliés au club qui ne sont encore dans aucune équipe. Tu cherches quelqu'un de plus jeune ou de plus âgé ? Demande à un gestionnaire.
Er is niemand van deze leeftijd zonder ploeg.|Il n'y a personne de cet âge sans équipe.
Nog 1 speler kan enkel een beheerder toevoegen.|Encore 1 joueur que seul un gestionnaire peut ajouter.
Nog {} spelers kan enkel een beheerder toevoegen.|Encore {} joueurs que seul un gestionnaire peut ajouter.
Met de hand toegevoegd|Ajoutés à la main
Toevoegen aan mijn ploeg|Ajouter à mon équipe
Even laden…|Chargement…
Vink eerst minstens één speler aan.|Coche d'abord au moins un joueur.
1 speler heeft intussen een ploeg.|1 joueur a entre-temps une équipe.
{} spelers hebben intussen een ploeg.|{} joueurs ont entre-temps une équipe.
Niemand toegevoegd.|Personne n'a été ajouté.
1 speler toegevoegd.|1 joueur ajouté.
{} spelers toegevoegd.|{} joueurs ajoutés.
{} toevoegen aan {}?|Ajouter {} à {} ?
De coördinator of een beheerder krijgt bericht.|Le coordinateur ou un gestionnaire reçoit un message.
{} uit deze ploeg halen?|Retirer {} de cette équipe ?
{} is uit de ploeg gehaald.|{} a été retiré de l'équipe.
de app volgt deze ploeg niet. Vraag het aan een beheerder|l'app ne suit pas cette équipe. Demande à un gestionnaire
kies minstens één speler|choisis au moins un joueur
kies hoogstens {} spelers tegelijk|choisis au maximum {} joueurs à la fois
iemand anders voegde net ook spelers toe. Kijk de lijst opnieuw na|quelqu'un d'autre vient aussi d'ajouter des joueurs. Revois la liste
{} zette in {}: {}.|{} a mis dans {} : {}.
{} haalde uit {}: {}.|{} a retiré de {} : {}.
speler toegevoegd|joueur ajouté
speler weggehaald|joueur retiré
Klopt dat niet? Je ziet de spelers bij Ploegen.|Ce n'est pas correct ? Tu vois les joueurs sous Équipes.
Toon in Mijn agenda bij elke training hoe we gaan en terugkomen|Afficher dans Mon agenda, à chaque entraînement, comment nous y allons et revenons
Lijn {} om {}|Ligne {} à {}
Andere bus|Autre bus
Geen bus meer|Plus de bus
Met de bus?|En bus ?
met de bus|en bus
bv. Kerkplein Leuven|p. ex. Kerkplein Leuven
Zoek de halte waar je opstapt|Cherche l'arrêt où tu montes
Zoeken|Chercher
Eerder gekozen|Déjà choisi
Dicht bij de zaal|Près de la salle
Kies je halte|Choisis ton arrêt
Geen halte gevonden. Probeer het met de straat of de gemeente erbij.|Aucun arrêt trouvé. Essaie en ajoutant la rue ou la commune.
De Lijn heeft voor die dag nog geen uren aan deze halte. Probeer het bij een training die dichterbij is.|De Lijn n'a pas encore d'horaire pour ce jour à cet arrêt. Essaie avec un entraînement plus proche.
In de twee uur voor de training rijdt er hier geen bus.|Aucun bus ne passe ici dans les deux heures avant l'entraînement.
Na de training rijdt er hier geen bus.|Aucun bus ne passe ici après l'entraînement.
kies je bus|choisis ton bus
lijn {}|ligne {}
enkel het gewone uur, nog niets gemeld|seulement l'heure habituelle, rien de signalé pour l'instant
op tijd|à l'heure
rond {}|vers {}
1 minuut later|1 minute plus tard
{} minuten later|{} minutes plus tard
1 minuut vroeger|1 minute plus tôt
{} minuten vroeger|{} minutes plus tôt
rijdt niet|ne roule pas
rijdt waarschijnlijk niet|ne roule probablement pas
lijn {} van {}|ligne {} de {}
Kiest een gezin een bus naar de training, dan vraagt de app aan De Lijn de uren van die halte. Je naam gaat daar niet bij.|Si une famille choisit un bus pour l'entraînement, l'app demande à De Lijn les horaires de cet arrêt. Ton nom n'y est pas joint.
De Lijn antwoordt nu niet; probeer het later opnieuw|De Lijn ne répond pas pour l'instant ; réessaie plus tard
dit kan enkel het gezin zelf|seule la famille peut faire ceci
de club heeft de koppeling met De Lijn nog niet ingesteld|le club n'a pas encore configuré la liaison avec De Lijn
tik minstens drie letters van de halte|tape au moins trois lettres de l'arrêt
kies een halte|choisis un arrêt
een bus kies je enkel bij Zelf|un bus se choisit seulement avec Autonome
die bus rijdt die dag niet; kies een andere|ce bus ne roule pas ce jour-là ; choisis-en un autre
zeg of het aan of uit moet|dis si cela doit être activé ou désactivé
Hoe je naar een training of wedstrijd gaat en terugkomt, en welke ouder rijdt. Koos je een bus: ook je halte en het uur.|Comment tu vas à un entraînement ou à un match et comment tu en reviens, et quel parent conduit. Si tu as choisi un bus : aussi ton arrêt et l'heure.
De code die je kreeg|Le code que tu as reçu
Geen e-mailadres bij de club, en staat je gsm-nummer er wel?|Le club n'a pas ton adresse e-mail, mais bien ton numéro de GSM ?
Aanmelden met een sms|Se connecter avec un SMS
Stuur me een sms|Envoie-moi un SMS
Je gsm-nummer|Ton numéro de GSM
, dan is er een sms met een code onderweg. Typ die hieronder.|, un SMS avec un code est en route. Tape-le ci-dessous.
Meldde je je al eens aan met een e-mailadres of met Face ID, dan komt er geen sms: gebruik dat opnieuw. Ook met het nummer van je ouder kan je niet aanmelden. Komt er niets, vraag het dan aan de club.|Tu t'es déjà connecté avec une adresse e-mail ou Face ID ? Alors tu ne reçois pas de SMS : utilise-les à nouveau. Tu ne peux pas non plus te connecter avec le numéro de ton parent. Tu ne reçois rien ? Demande au club.
Wie ben je?|Qui es-tu ?
Dit nummer staat bij meer dan één persoon.|Plusieurs personnes ont ce numéro.
Nieuwe code vragen|Demander un nouveau code
Terug naar het begin|Retour au début
Zo weet de club dat je berichten bij jou aankomen. Het moet niet: alles werkt ook zonder.|Ainsi, le club sait que tes messages t'arrivent. Ce n'est pas obligatoire : tout fonctionne aussi sans.
Is dit e-mailadres van jou?|Cette adresse e-mail est-elle la tienne ?
TeamAssist — e-mailadres bevestigen|TeamAssist — confirmer l'adresse e-mail
Ja, dit is mijn adres|Oui, c'est mon adresse
Dit ben ik niet|Ce n'est pas moi
Ja, dit ben ik niet|Oui, ce n'est pas moi
Ben je zeker?|Es-tu sûr ?
De club stuurt dan niets meer naar dit adres, en aanmelden met dit adres kan niet meer.|Le club n'enverra alors plus rien à cette adresse, et il ne sera plus possible de se connecter avec elle.
Dat lukt nu even niet. Probeer het straks opnieuw.|Cela ne fonctionne pas pour le moment. Réessaie plus tard.
Deze link werkt niet meer, of je antwoordde al. Je hoeft niets te doen.|Ce lien ne fonctionne plus, ou tu as déjà répondu. Tu ne dois rien faire.
De club wil weten of ze je op dit adres bereikt. Ben jij dit?|Le club veut savoir s'il te joint à cette adresse. Est-ce toi ?
Dit is een voorbeeld: je antwoord wordt niet bewaard.|Ceci est un exemple : ta réponse n'est pas enregistrée.
Bedankt. Je adres is bevestigd.|Merci. Ton adresse est confirmée.
Bedankt. Er komen geen mails meer, en de club kijkt het na.|Merci. Tu ne recevras plus d'e-mails, et le club va vérifier.
Dat is geen gsm-nummer. Kijk het na.|Ce n'est pas un numéro de GSM. Vérifie-le.
Nieuwe code gevraagd.|Nouveau code demandé.
Die code klopt niet, of ze is niet meer geldig. Kijk ze na, of vraag een nieuwe code. Na vijf foute pogingen werkt een code niet meer.|Ce code est incorrect ou n'est plus valable. Vérifie-le, ou demande un nouveau code. Après cinq essais incorrects, un code ne fonctionne plus.
Je e-mailadres|Ton adresse e-mail
Dan meld je je de volgende keer aan met een mail, en krijg je ook de berichten van de club. Het moet niet. Je kan ook Face ID of je vingerafdruk instellen, of weer een sms vragen.|La prochaine fois, tu te connectes avec un e-mail, et tu reçois aussi les messages du club. Ce n'est pas obligatoire. Tu peux aussi configurer Face ID ou ton empreinte, ou redemander un SMS.
Er is een mail met een code onderweg. Kwam er niets aan, kijk dan na of het adres juist is.|Un e-mail avec un code est en route. Rien reçu ? Vérifie si l'adresse est correcte.
Bevestigd|Confirmé
Bevestigd.|Confirmé.
De club vraagt om dit te bevestigen|Le club te demande de confirmer ceci
Nog niet bevestigd|Pas encore confirmé
Er is een sms met een code onderweg. Typ de code hierboven.|Un SMS avec un code est en route. Tape le code ci-dessus.
Er is een mail met een code onderweg. Typ de code hierboven.|Un e-mail avec un code est en route. Tape le code ci-dessus.
Je e-mailadres of gsm-nummer, en wanneer je je aanmeldde.|Ton adresse e-mail ou ton numéro de GSM, et quand tu t'es connecté.
Of je e-mailadres en je gsm-nummer bevestigd zijn, en wanneer.|Si ton adresse e-mail et ton numéro de GSM sont confirmés, et depuis quand.
Weten of we de juiste persoon bereiken.|Savoir si nous joignons la bonne personne.
{}: het versturen van een code per sms. Ze krijgt enkel je nummer en de code.|{} : l'envoi d'un code par SMS. Cette société ne reçoit que ton numéro et le code.
{} is je code voor {}. Ze werkt een half uur. Geef ze aan niemand door.|{} est ton code pour {}. Il est valable une demi-heure. Ne le donne à personne.
Dit is je code voor TeamAssist.|Voici ton code pour TeamAssist.
{} vraagt of dit e-mailadres van jou is.|{} demande si cette adresse e-mail est la tienne.
Kreeg je deze mail per vergissing? Ook dat kan je daar zeggen. De link werkt zeven dagen, en één keer.|Tu as reçu cet e-mail par erreur ? Tu peux aussi le dire là. Le lien fonctionne pendant sept jours, et une seule fois.
Doe je niets, dan verandert er niets.|Si tu ne fais rien, rien ne change.
Klopt je gsm-nummer nog?|Ton numéro de GSM est-il toujours correct ?
{} vraagt of {} je gsm-nummer is.|{} demande si {} est ton numéro de GSM.
Open in de app Mijn gegevens en tik bij je nummer op Bevestigen. Je krijgt dan een sms met een code. Klopt het nummer niet, verbeter het dan eerst.|Ouvre Mes données dans l'app et touche Confirmer à côté de ton numéro. Tu reçois alors un SMS avec un code. Le numéro n'est pas correct ? Corrige-le d'abord.
aanmelden met een sms staat niet aan|la connexion par SMS n'est pas activée
dat is geen gsm-nummer|ce n'est pas un numéro de GSM
Hoort dat nummer bij iemand van de club, dan is er een code onderweg.|Si ce numéro appartient à quelqu'un du club, un code est en route.
kies een antwoord|choisis une réponse
dat kan hier niet. Laat het weten aan de club|ce n'est pas possible ici. Préviens le club
er vertrok net al een sms; wacht een minuut|un SMS vient déjà d'être envoyé ; attends une minute
dat waren al veel sms'en; probeer het morgen opnieuw|cela fait déjà beaucoup de SMS ; réessaie demain
vandaag vertrekken er geen sms'en meer; probeer het morgen opnieuw|plus aucun SMS ne part aujourd'hui ; réessaie demain
de sms kon niet vertrekken; probeer het straks opnieuw|le SMS n'a pas pu partir ; réessaie plus tard
een nummer bevestigen staat niet aan|la confirmation d'un numéro n'est pas activée
vul eerst je gsm-nummer in|indique d'abord ton numéro de GSM
je nummer is al bevestigd|ton numéro est déjà confirmé
met een sms naar {}|avec un SMS au {}
niet van deze persoon|pas de cette personne
Bevestigen: {}|Confirmer : {}
Enkel je gezin ziet dit. Wat je bij Altijd kiest, geldt bij elke training, tot je er bij een vaste training iets anders kiest. Is het één keer anders, kies dat dan in Mijn agenda bij die training.|Seule ta famille voit ceci. Ce que tu choisis sous Toujours vaut pour chaque entraînement, sauf si tu choisis autre chose pour un entraînement fixe. Une fois autrement ? Choisis-le alors dans Mon agenda, à cet entraînement.
Altijd|Toujours
Per training|Par entraînement
Zoals altijd|Comme toujours
Heen|Aller
dat trainingsmoment is er niet meer|ce moment d'entraînement n'existe plus
vanaf {}|à partir du {}
Zoek mijn lidnummer|Chercher mon numéro de membre
naam of gemeente|nom ou commune
De app zoekt bij Basketbal Vlaanderen op naam en geboortedatum. Van anderen bij die club bewaren we niets.|L'app cherche auprès de Basketbal Vlaanderen par nom et date de naissance. Nous ne gardons rien des autres membres de ce club.
Niet gevonden? Vul het nummer dan zelf in. De beheerders zien dat je dit zelf invulde. Maak de naam leeg om het weer te wissen.|Pas trouvé ? Indique alors le numéro toi-même. Les gestionnaires voient que tu l'as rempli toi-même. Vide le nom pour l'effacer.
Even zoeken bij de bond…|Recherche auprès de la fédération…
Gevonden en bewaard.|Trouvé et enregistré.
kies eerst een club|choisis d'abord un club
die club staat niet bij de bond. Kies ze uit de lijst, of vul het lidnummer zelf in|ce club n'est pas connu de la fédération. Choisis-le dans la liste, ou indique le numéro toi-même
niet gevonden bij die club. Kijk de naam en de geboortedatum na, of vul het lidnummer zelf in|pas trouvé dans ce club. Vérifie le nom et la date de naissance, ou indique le numéro toi-même
er zijn er meer met die naam en geboortedatum. Vul het lidnummer zelf in|il y en a plusieurs avec ce nom et cette date de naissance. Indique le numéro toi-même
de bond antwoordt nu niet. Probeer het later opnieuw, of vul het lidnummer zelf in|la fédération ne répond pas pour l'instant. Réessaie plus tard, ou indique le numéro toi-même
vul eerst de geboortedatum in: zonder kunnen we niet zeker zijn|indique d'abord la date de naissance : sans elle, nous ne pouvons pas être sûrs
dat was de laatste poging voor vandaag. Vul het lidnummer zelf in|c'était la dernière tentative pour aujourd'hui. Indique le numéro toi-même
Youth Official Mentor|Youth Official Mentor
Begeleidt een youth official bij een wedstrijd. Zegt zelf waar hij kan komen; de Youth Official Admin duidt aan. Fluit hij ook, geef dan ook die rol.|Accompagne un youth official lors d'un match. Indique lui-même où il peut venir ; le Youth Official Admin désigne. S'il siffle aussi, donne-lui aussi ce rôle.
Mentor|Mentor
MENTOR|MENTOR
Wat vul je in?|Que remplis-tu ?
Waar kan je een official begeleiden? De Youth Official Admin duidt daarna aan.|Où peux-tu accompagner un officiel ? Le Youth Official Admin désigne ensuite.
Deze wedstrijden begeleid je. Lukt het niet, meld dat dan.|Tu accompagnes lors de ces matchs. Si ça ne va pas, signale-le.
Waar kan je komen?|Où peux-tu venir ?
Aangeduid als mentor|Désigné comme mentor
nog geen 18|pas encore 18 ans
geen lidnummer|pas de numéro de membre
lid van een andere club|membre d'un autre club
Ben je al aangesloten, ook bij een andere club? Vul dan je lidnummer in bij Mijn gegevens.|Tu es déjà affilié, même dans un autre club ? Remplis ton numéro de membre dans Mes données.
Hoe sluit ik aan?|Comment m'affilier ?
Begeleiden als mentor|Accompagner comme mentor
Waar je een official kan begeleiden, en waar je dat doet.|Où tu peux accompagner un officiel, et où tu le fais.
Mentors aanduiden.|Désigner des mentors.
Je bent aangeduid als mentor. Lukt dat niet meer, meld het in de app.|Tu es désigné comme mentor. Si ça ne va plus, signale-le dans l'app.
Je aanduiding als mentor telt dus opnieuw. Lukt dat niet, meld het in de app.|Ta désignation comme mentor compte donc à nouveau. Si ça ne va pas, signale-le dans l'app.
Je hoeft niet te komen als mentor.|Tu ne dois pas venir comme mentor.
Als mentor: in het tabblad "Beschikbaarheden", bij Mentor, zeg je bij welke wedstrijden je een official kan begeleiden. Word je aangeduid, dan krijg je daar bericht van.|Comme mentor : dans l'onglet « Disponibilités », sous Mentor, tu indiques lors de quels matchs tu peux accompagner un officiel. Si tu es désigné, tu reçois un message.
Mentor: {}|Mentor : {}
{} is mentor bij deze wedstrijd|{} est mentor lors de ce match
Een ploegafgevaardigde moet minstens 18 jaar zijn. Ben je dat nog niet, laat het dan weten aan de begeleiding.|Un délégué d'équipe doit avoir au moins 18 ans. Si ce n'est pas ton cas, préviens le staff.
als mentor, op het terrein om {}|comme mentor, sur le terrain à {}
{} begeleid je een official:|{} tu accompagnes un officiel :
een ploegafgevaardigde moet minstens 18 jaar zijn|un délégué d'équipe doit avoir au moins 18 ans
voor deze taak moet je aangesloten zijn bij Basketbal Vlaanderen, en er staat bij jou geen lidnummer|pour cette tâche, tu dois être affilié à Basketbal Vlaanderen, et tu n'as pas de numéro de membre dans l'app
een ploegafgevaardigde moet aangesloten zijn bij onze club, en jij bent aangesloten bij een andere|un délégué d'équipe doit être affilié à notre club, et tu es affilié à un autre
een ploegafgevaardigde moet minstens 18 jaar zijn, en deze persoon is dat nog niet|un délégué d'équipe doit avoir au moins 18 ans, et ce n'est pas encore le cas de cette personne
deze persoon heeft geen lidnummer van Basketbal Vlaanderen en kan deze taak dus niet doen|cette personne n'a pas de numéro de membre de Basketbal Vlaanderen et ne peut donc pas faire cette tâche
een ploegafgevaardigde moet aangesloten zijn bij onze club, en deze persoon is aangesloten bij een andere|un délégué d'équipe doit être affilié à notre club, et cette personne est affiliée à un autre
Een ploegafgevaardigde moet minstens 18 jaar zijn. Je geboortedatum staat niet in de app: ben je nog geen 18, geef de taak dan terug.|Un délégué d'équipe doit avoir au moins 18 ans. Ta date de naissance n'est pas dans l'app : si tu n'as pas encore 18 ans, rends la tâche.
Een ploegafgevaardigde moet minstens 18 jaar zijn. Van deze persoon staat geen geboortedatum in de app.|Un délégué d'équipe doit avoir au moins 18 ans. La date de naissance de cette personne n'est pas dans l'app.
geen Youth Official Mentor|pas de Youth Official Mentor
je bent mentor bij deze wedstrijd; meld een probleem als het niet lukt|tu es mentor lors de ce match ; signale un problème si ça ne va pas
Je begeleidt als mentor de youth officials bij:|Comme mentor, tu accompagnes les youth officials lors de :
Wie er fluit, zie je in de app bij deze wedstrijd. Lukt het niet, meld dat dan daar.|Tu vois dans l'app qui siffle ce match. Si ça ne va pas, signale-le là.
Niet meer mentor: {} — {}|Plus mentor : {} — {}
Je bent niet langer mentor bij {}.|Tu n'es plus mentor lors de {}.
Medewerkers met extra rechten|Collaborateurs avec des droits supplémentaires
Vorige wedstrijden|Matchs précédents
Volgende wedstrijden|Matchs suivants
Huidige rangschikking|Classement actuel
Voorbije rangschikkingen|Classements précédents
Sofie heeft een kind in de U12 en een in de U14.|Sofie a un enfant en U12 et un en U14.
Tom is hoofdcoach van de U14 en assistent bij de U12.|Tom est coach principal des U14 et assistant chez les U12.
Jonas fluit, is mentor en speelt zelf bij de heren.|Jonas siffle, est mentor et joue lui-même chez les messieurs.
Beheerder|Administrateur
Els beheert de hele club.|Els gère tout le club.
Demo van TeamAssist|Démo de TeamAssist
Kijk rond in een club die niet bestaat. Alle namen, wedstrijden en berichten zijn verzonnen.|Découvre un club qui n'existe pas. Tous les noms, matchs et messages sont inventés.
Wachtwoord van de demo|Mot de passe de la démo
Verder|Continuer
Met welke rol wil je rondkijken?|Avec quel rôle veux-tu découvrir l'app ?
Je kan alles proberen. Er vertrekt geen enkele mail of melding, en elke nacht begint de demo opnieuw.|Tu peux tout essayer. Aucun e-mail ni notification ne part, et la démo recommence chaque nuit.
Wie op hetzelfde moment kijkt, ziet ook wat jij wijzigt.|Ceux qui regardent en même temps voient aussi ce que tu modifies.
Alles terugzetten zoals het was|Tout remettre comme avant
De demo is op dit moment gesloten.|La démo est fermée pour le moment.
De demo antwoordt even niet. Probeer het straks opnieuw.|La démo ne répond pas pour l'instant. Réessaie plus tard.
De demo staat weer zoals in het begin.|La démo est de nouveau comme au début.
Demo: verzonnen gegevens.|Démo : données inventées.
Je kijkt als|Tu regardes en tant que
Andere rol|Autre rôle
te veel pogingen; probeer het over een kwartier opnieuw|trop de tentatives ; réessaie dans un quart d'heure
dat wachtwoord klopt niet|ce mot de passe n'est pas correct
onbekende rol|rôle inconnu
de demo is gesloten|la démo est fermée
geef eerst het wachtwoord van de demo|donne d'abord le mot de passe de la démo
kies eerst een rol|choisis d'abord un rôle
dat kan niet in de demo|ce n'est pas possible dans la démo
`;
