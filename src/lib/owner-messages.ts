// Owner application only. Columns: English key, es, it, fr, de, pl, da, nl.
const messages = [["Language and region","Idioma y región","Lingua e regione","Langue et région","Sprache und Region","Język i region","Sprog og område","Taal en regio"],
  ["Operations","Operaciones","Operazioni","Opérations","Betrieb","Operacje","Drift","Operaties"],
  ["CRM","CRM","CRM","CRM","CRM","CRM","CRM","CRM"],
  ["Finance","Finanzas","Finanze","Finances","Finanzen","Finanse","Økonomi","Financiën"],
  ["Quality","Calidad","Qualità","Qualité","Qualität","Jakość","Kvalitet","Kwaliteit"],
  ["Ops","Logística","Logistica","Logistique","Logistik","Logistyka","Logistik","Logistiek"],
  ["System","Sistema","Sistema","Système","System","System","System","Systeem"],
  ["Overview","Vista general","Panoramica","Vue d’ensemble","Übersicht","Przegląd","Overblik","Overzicht"],
  ["Jobs","Trabajos","Interventi","Interventions","Aufträge","Zlecenia","Opgaver","Opdrachten"],
  ["Scheduling","Planificación","Pianificazione","Planification","Einsatzplanung","Planowanie","Planlægning","Planning"],
  ["Check-in","Registro de entrada","Registrazione entrata","Pointage d’arrivée","Anwesenheit erfassen","Rejestracja wejścia","Registrering af fremmøde","Inchecken"],
  ["Customers","Clientes","Clienti","Clients","Kunden","Klienci","Kunder","Klanten"],
  ["Staff","Personal","Personale","Personnel","Personal","Personel","Personale","Personeel"],
  ["Cleaning Plans","Planes de limpieza","Piani di pulizia","Plans de nettoyage","Reinigungspläne","Plany sprzątania","Rengøringsplaner","Schoonmaakplannen"],
  ["Client Portal","Portal del cliente","Portale clienti","Portail client","Kundenportal","Portal klienta","Kundeportal","Klantportaal"],
  ["Safety & Compliance","Seguridad y cumplimiento","Sicurezza e conformità","Sécurité et conformité","Sicherheit und Compliance","Bezpieczeństwo i zgodność","Sikkerhed og overholdelse","Veiligheid en naleving"],
  ["Invoicing","Facturación","Fatturazione","Facturation","Rechnungsstellung","Fakturowanie","Fakturering","Facturatie"],
  ["Wages & Hours","Salarios y horas","Retribuzioni e ore","Salaires et heures","Löhne und Stunden","Wynagrodzenia i godziny","Løn og timer","Lonen en uren"],
  ["Payments","Pagos","Pagamenti","Paiements","Zahlungen","Płatności","Betalinger","Betalingen"],
  ["Reports","Informes","Report","Rapports","Berichte","Raporty","Rapporter","Rapporten"],
  ["Keys","Llaves","Chiavi","Clés","Schlüssel","Klucze","Nøgler","Sleutels"],
  ["Materials & Replenishment","Materiales y reposición","Materiali e rifornimenti","Matériel et réapprovisionnement","Material und Nachschub","Materiały i uzupełnienia","Materialer og genopfyldning","Materialen en bevoorrading"],
  ["Company Structure","Estructura de la empresa","Struttura aziendale","Structure de l’entreprise","Unternehmensstruktur","Struktura firmy","Virksomhedsstruktur","Bedrijfsstructuur"],
  ["Send Message","Enviar mensaje","Invia messaggio","Envoyer un message","Nachricht senden","Wyślij wiadomość","Send besked","Bericht sturen"],
  ["Work Hours","Horas de trabajo","Ore di lavoro","Heures de travail","Arbeitszeiten","Godziny pracy","Arbejdstimer","Werkuren"],
  ["Event Log","Registro de eventos","Registro attività","Journal d’activité","Aktivitätsprotokoll","Dziennik zdarzeń","Hændelseslog","Activiteitenlogboek"],
  ["Settings","Ajustes","Impostazioni","Paramètres","Einstellungen","Ustawienia","Indstillinger","Instellingen"],
  ["CleanMa logo","Logotipo de CleanMa","Logo CleanMa","Logo de CleanMa","CleanMa-Logo","Logo CleanMa","CleanMa-logo","CleanMa-logo"],
  ["Modern Cleaning Ops","Gestión de limpieza","Gestione delle pulizie","Gestion du nettoyage","Reinigungsmanagement","Zarządzanie sprzątaniem","Rengøringsstyring","Schoonmaakbeheer"],
  ["Upgrade to Scale","Cambiar al plan Scale","Passa a Scale","Passer à Scale","Auf Scale wechseln","Przejdź na Scale","Opgrader til Scale","Upgraden naar Scale"],
  ["Up to 20 active staff and 1,000 jobs per month.","Hasta 20 empleados activos y 1000 trabajos al mes.","Fino a 20 dipendenti attivi e 1.000 interventi al mese.","Jusqu’à 20 employés actifs et 1 000 interventions par mois.","Bis zu 20 aktive Mitarbeitende und 1.000 Aufträge pro Monat.","Do 20 aktywnych pracowników i 1000 zleceń miesięcznie.","Op til 20 aktive medarbejdere og 1.000 opgaver om måneden.","Tot 20 actieve medewerkers en 1.000 opdrachten per maand."],
  ["View Plans","Ver planes","Vedi i piani","Voir les offres","Tarife ansehen","Zobacz plany","Se abonnementer","Bekijk abonnementen"],
  ["Loading…","Cargando…","Caricamento…","Chargement…","Wird geladen…","Wczytywanie…","Indlæser…","Bezig met laden…"],
  ["Signed out","Sesión cerrada","Disconnessione effettuata","Déconnecté","Abgemeldet","Wylogowano","Logget ud","Uitgelogd"],
  ["Workspace account","Cuenta del espacio de trabajo","Account dell’area di lavoro","Compte de l’espace de travail","Arbeitsbereichskonto","Konto obszaru roboczego","Konto til arbejdsområdet","Werkruimteaccount"],
  ["Log out","Cerrar sesión","Esci","Se déconnecter","Abmelden","Wyloguj się","Log ud","Uitloggen"],
  ["Open menu","Abrir menú","Apri menu","Ouvrir le menu","Menü öffnen","Otwórz menu","Åbn menu","Menu openen"],
  ["Close menu","Cerrar menú","Chiudi menu","Fermer le menu","Menü schliessen","Zamknij menu","Luk menu","Menu sluiten"],
  ["Help & support","Ayuda y soporte","Guida e supporto","Aide et assistance","Hilfe und Support","Pomoc i wsparcie","Hjælp og support","Hulp en ondersteuning"],
  ["Contact support","Contactar con soporte","Contatta l’assistenza","Contacter l’assistance","Support kontaktieren","Skontaktuj się z pomocą","Kontakt support","Contact opnemen met support"],
  ["Copy email","Copiar correo electrónico","Copia indirizzo e-mail","Copier l’adresse e-mail","E-Mail-Adresse kopieren","Skopiuj adres e-mail","Kopiér mailadresse","E-mailadres kopiëren"],
  ["Email copied.","Correo electrónico copiado.","Indirizzo e-mail copiato.","Adresse e-mail copiée.","E-Mail-Adresse kopiert.","Skopiowano adres e-mail.","Mailadressen er kopieret.","E-mailadres gekopieerd."],
  ["Copy the email address manually.","Copia la dirección de correo manualmente.","Copia l’indirizzo e-mail manualmente.","Copiez l’adresse e-mail manuellement.","E-Mail-Adresse manuell kopieren.","Skopiuj adres e-mail ręcznie.","Kopiér mailadressen manuelt.","Kopieer het e-mailadres handmatig."],
  ["Sign out","Cerrar sesión","Esci","Se déconnecter","Abmelden","Wyloguj się","Log ud","Uitloggen"],
  ["Search workspace (Ctrl or Command K)","Buscar en el espacio de trabajo (Ctrl o Comando K)","Cerca nell’area di lavoro (Ctrl o Comando K)","Rechercher dans l’espace de travail (Ctrl ou Cmd K)","Arbeitsbereich durchsuchen (Strg oder Cmd K)","Przeszukaj obszar roboczy (Ctrl lub Cmd K)","Søg i arbejdsområdet (Ctrl eller Cmd K)","Werkruimte doorzoeken (Ctrl of Cmd K)"],
  ["Search customers, jobs, staff, settings…","Buscar clientes, trabajos, personal, ajustes…","Cerca clienti, interventi, personale, impostazioni…","Rechercher des clients, interventions, employés, paramètres…","Kunden, Aufträge, Personal, Einstellungen suchen…","Szukaj klientów, zleceń, pracowników, ustawień…","Søg efter kunder, opgaver, medarbejdere, indstillinger…","Zoek klanten, opdrachten, personeel, instellingen…"],
  ["Search your workspace · Ctrl / ⌘ K","Busca en tu espacio de trabajo · Ctrl / ⌘ K","Cerca nell’area di lavoro · Ctrl / ⌘ K","Rechercher dans votre espace de travail · Ctrl / ⌘ K","Arbeitsbereich durchsuchen · Strg / ⌘ K","Przeszukaj obszar roboczy · Ctrl / ⌘ K","Søg i dit arbejdsområde · Ctrl / ⌘ K","Doorzoek je werkruimte · Ctrl / ⌘ K"],
  ["Searching…","Buscando…","Ricerca in corso…","Recherche en cours…","Suche läuft…","Wyszukiwanie…","Søger…","Bezig met zoeken…"],
  ["Records could not be loaded.","No se pudieron cargar los registros.","Impossibile caricare i dati.","Impossible de charger les données.","Einträge konnten nicht geladen werden.","Nie udało się wczytać rekordów.","Posterne kunne ikke indlæses.","Gegevens konden niet worden geladen."],
  ["Try again","Reintentar","Riprova","Réessayer","Erneut versuchen","Spróbuj ponownie","Prøv igen","Opnieuw proberen"],
  ["No results found.","No se encontraron resultados.","Nessun risultato.","Aucun résultat.","Keine Ergebnisse gefunden.","Nie znaleziono wyników.","Ingen resultater fundet.","Geen resultaten gevonden."],
  ["Search results","Resultados de búsqueda","Risultati della ricerca","Résultats de recherche","Suchergebnisse","Wyniki wyszukiwania","Søgeresultater","Zoekresultaten"],
  ["Notifications","Notificaciones","Notifiche","Notifications","Benachrichtigungen","Powiadomienia","Notifikationer","Meldingen"],
  ["Notifications, unread: {n}","Notificaciones sin leer: {n}","Notifiche non lette: {n}","Notifications non lues : {n}","Ungelesene Benachrichtigungen: {n}","Nieprzeczytane powiadomienia: {n}","Ulæste notifikationer: {n}","Ongelezen meldingen: {n}"],
  ["Notification loading error","Error al cargar las notificaciones","Errore di caricamento delle notifiche","Erreur de chargement des notifications","Fehler beim Laden der Benachrichtigungen","Błąd wczytywania powiadomień","Fejl ved indlæsning af notifikationer","Meldingen konden niet worden geladen"],
  ["Loading notifications…","Cargando notificaciones…","Caricamento delle notifiche…","Chargement des notifications…","Benachrichtigungen werden geladen…","Wczytywanie powiadomień…","Indlæser notifikationer…","Meldingen laden…"],
  ["Unread","Sin leer","Non letta","Non lue","Ungelesen","Nieprzeczytane","Ulæst","Ongelezen"],
  ["No notifications yet.","Todavía no hay notificaciones.","Non ci sono ancora notifiche.","Aucune notification pour le moment.","Noch keine Benachrichtigungen.","Brak powiadomień.","Ingen notifikationer endnu.","Nog geen meldingen."],
  ["Previous","Anterior","Indietro","Précédent","Zurück","Poprzednia","Forrige","Vorige"],
  ["Next","Siguiente","Avanti","Suivant","Weiter","Następna","Næste","Volgende"],
  ["Sign in to your workspace","Inicia sesión en tu espacio de trabajo","Accedi all’area di lavoro","Connectez-vous à votre espace de travail","Im Arbeitsbereich anmelden","Zaloguj się do obszaru roboczego","Log ind på dit arbejdsområde","Inloggen op je werkruimte"],
  ["Sign in","Iniciar sesión","Accedi","Se connecter","Anmelden","Zaloguj się","Log ind","Inloggen"],
  ["Loading records…","Cargando registros…","Caricamento dei dati…","Chargement des données…","Einträge werden geladen…","Wczytywanie rekordów…","Indlæser poster…","Gegevens laden…"],
  ["Records couldn't be loaded","No se pudieron cargar los registros","Impossibile caricare i dati","Impossible de charger les données","Einträge konnten nicht geladen werden","Nie udało się wczytać rekordów","Posterne kunne ikke indlæses","Gegevens konden niet worden geladen"],
  ["Page not found","Página no encontrada","Pagina non trovata","Page introuvable","Seite nicht gefunden","Nie znaleziono strony","Siden blev ikke fundet","Pagina niet gevonden"],
  ["Operations Overview","Resumen de operaciones","Panoramica operativa","Vue d’ensemble des opérations","Betriebsübersicht","Przegląd operacji","Driftsoverblik","Operationeel overzicht"],
  ["Loading operations overview…","Cargando el resumen de operaciones…","Caricamento della panoramica operativa…","Chargement de la vue des opérations…","Betriebsübersicht wird geladen…","Wczytywanie przeglądu operacji…","Indlæser driftsoverblik…","Operationeel overzicht laden…"],
  ["Couldn't load operations overview: {error}","No se pudo cargar el resumen de operaciones: {error}","Impossibile caricare la panoramica operativa: {error}","Impossible de charger la vue des opérations : {error}","Betriebsübersicht konnte nicht geladen werden: {error}","Nie udało się wczytać przeglądu operacji: {error}","Driftsoverblikket kunne ikke indlæses: {error}","Operationeel overzicht kon niet worden geladen: {error}"],
  ["Workspace unavailable.","Espacio de trabajo no disponible.","Area di lavoro non disponibile.","Espace de travail indisponible.","Arbeitsbereich nicht verfügbar.","Obszar roboczy jest niedostępny.","Arbejdsområdet er ikke tilgængeligt.","Werkruimte niet beschikbaar."],
  ["Your workspace could not be loaded.","No se pudo cargar tu espacio de trabajo.","Impossibile caricare l’area di lavoro.","Impossible de charger votre espace de travail.","Dein Arbeitsbereich konnte nicht geladen werden.","Nie udało się wczytać obszaru roboczego.","Dit arbejdsområde kunne ikke indlæses.","Je werkruimte kon niet worden geladen."],
  ["Scheduled time has passed","Ha pasado la hora prevista","L’orario programmato è trascorso","L’heure prévue est passée","Geplante Uhrzeit überschritten","Planowana godzina minęła","Det planlagte tidspunkt er passeret","Geplande tijd is verstreken"],
  ["Check-out is overdue","Registro de salida atrasado","Registrazione uscita in ritardo","Pointage de départ en retard","Abmeldung überfällig","Rejestracja wyjścia jest spóźniona","Udtjekning er forsinket","Uitchecken is te laat"],
  ["Jobs Today","Trabajos de hoy","Interventi di oggi","Interventions du jour","Aufträge heute","Dzisiejsze zlecenia","Dagens opgaver","Opdrachten vandaag"],
  ["Scheduled","Programados","Programmato","Prévus","Geplant","Zaplanowane","Planlagt","Gepland"],
  ["In progress","En curso","In corso","En cours","In Bearbeitung","W toku","I gang","In uitvoering"],
  ["Completed","Completados","Completato","Terminés","Abgeschlossen","Zakończone","Afsluttet","Voltooid"],
  ["Customers & Staff","Clientes y personal","Clienti e personale","Clients et personnel","Kunden und Personal","Klienci i personel","Kunder og personale","Klanten en personeel"],
  ["Active staff","Personal activo","Personale attivo","Personnel actif","Aktives Personal","Aktywni pracownicy","Aktive medarbejdere","Actief personeel"],
  ["Linked cleaner accounts","Cuentas de personal vinculadas","Account degli addetti collegati","Comptes d’agents associés","Verknüpfte Reinigungskonten","Powiązane konta pracowników sprzątających","Tilknyttede rengøringskonti","Gekoppelde schoonmakersaccounts"],
  ["Upcoming Work","Próximos trabajos","Interventi in arrivo","Interventions à venir","Anstehende Aufträge","Nadchodzące zlecenia","Kommende opgaver","Komende opdrachten"],
  ["Next 7 days","Próximos 7 días","Prossimi 7 giorni","7 prochains jours","Nächste 7 Tage","Najbliższe 7 dni","Næste 7 dage","Komende 7 dagen"],
  ["Unassigned","Sin asignar","Non assegnato","Non attribué","Nicht zugewiesen","Nieprzydzielone","Ikke tildelt","Niet toegewezen"],
  ["Awaiting check-in","Pendiente de registro de entrada","In attesa di registrazione entrata","En attente du pointage d’arrivée","Anmeldung ausstehend","Oczekiwanie na rejestrację wejścia","Afventer indtjekning","Wacht op inchecken"],
  ["Materials","Materiales","Materiali","Matériel","Material","Materiały","Materialer","Materialen"],
  ["Items tracked","Artículos controlados","Articoli monitorati","Articles suivis","Erfasste Artikel","Monitorowane pozycje","Registrerede varer","Bijgehouden artikelen"],
  ["Out of stock","Agotado","Esaurito","En rupture de stock","Nicht vorrätig","Brak w magazynie","Udsolgt","Niet op voorraad"],
  ["Live status of your cleaning operations","Estado en tiempo real de las operaciones de limpieza","Stato in tempo reale delle attività di pulizia","État en temps réel de vos opérations de nettoyage","Live-Status deiner Reinigungseinsätze","Bieżący stan operacji sprzątania","Status for rengøringsopgaver i realtid","Livestatus van je schoonmaakwerk"],
  ["Export jobs","Exportar trabajos","Esporta interventi","Exporter les interventions","Aufträge exportieren","Eksportuj zlecenia","Eksportér opgaver","Opdrachten exporteren"],
  ["View Daily Tasks","Ver tareas del día","Vedi le attività giornaliere","Voir les tâches du jour","Tagesaufgaben ansehen","Pokaż zadania na dziś","Se dagens opgaver","Bekijk de dagtaken"],
  ["Operations summaries","Resúmenes de operaciones","Riepiloghi operativi","Synthèse des opérations","Betriebszusammenfassungen","Zestawienia operacji","Driftsoversigter","Operationele samenvattingen"],
  ["New feature · Stripe & GoCardless","Nueva función · Stripe y GoCardless","Nuova funzione · Stripe e GoCardless","Nouvelle fonctionnalité · Stripe et GoCardless","Neue Funktion · Stripe und GoCardless","Nowa funkcja · Stripe i GoCardless","Ny funktion · Stripe og GoCardless","Nieuwe functie · Stripe en GoCardless"],
  ["Collect from clients. Pay your team.","Cobra a tus clientes. Paga a tu equipo.","Incassa dai clienti. Paga il tuo team.","Encaissez vos clients. Payez votre équipe.","Kundenzahlungen annehmen. Dein Team bezahlen.","Przyjmuj płatności od klientów i wypłacaj wynagrodzenia zespołowi.","Opkræv betaling fra kunder. Betal dit team.","Ontvang betalingen van klanten. Betaal je team."],
  ["Try payment links with QR codes and simulated team payouts. The demo includes a 1% CleanMa fee plus an illustrative gateway fee.","Prueba los enlaces de pago con código QR y las transferencias simuladas al equipo. La demostración incluye una comisión de CleanMa del 1 % y una comisión ilustrativa de la pasarela de pago.","Prova i link di pagamento con codici QR e i pagamenti simulati al team. La demo include una commissione CleanMa dell’1% e una commissione indicativa del gestore dei pagamenti.","Testez les liens de paiement avec des codes QR et des versements simulés à l’équipe. La démo inclut des frais CleanMa de 1 % et des frais indicatifs du prestataire de paiement.","Teste Zahlungslinks mit QR-Codes und simulierte Auszahlungen ans Team. Die Demo enthält 1 % CleanMa-Gebühr plus eine beispielhafte Zahlungsanbietergebühr.","Wypróbuj linki płatnicze z kodami QR i symulowane wypłaty dla zespołu. W demonstracji uwzględniono 1% opłaty CleanMa oraz przykładową opłatę operatora płatności.","Prøv betalingslinks med QR-koder og simulerede udbetalinger til teamet. Demoen omfatter et CleanMa-gebyr på 1 % samt et vejledende betalingsgebyr.","Probeer betaallinks met QR-codes en gesimuleerde uitbetalingen aan je team. De demo toont 1% CleanMa-kosten plus indicatieve kosten van de betaalprovider."],
  ["Open Payments","Abrir pagos","Apri pagamenti","Ouvrir les paiements","Zahlungen öffnen","Otwórz płatności","Åbn betalinger","Betalingen openen"],
  ["Company Snapshot","Resumen de la empresa","Riepilogo aziendale","Aperçu de l’entreprise","Unternehmen auf einen Blick","Firma w skrócie","Virksomheden kort fortalt","Bedrijf in één oogopslag"],
  ["Company records","Registros de la empresa","Anagrafiche aziendali","Dossiers de l’entreprise","Unternehmensdaten","Rekordy firmy","Virksomhedens poster","Bedrijfsgegevens"],
  ["Enabled staff records","Registros de personal activos","Schede del personale attive","Dossiers du personnel actifs","Aktive Personal-Einträge","Aktywne rekordy pracowników","Aktive medarbejderposter","Actieve personeelsgegevens"],
  ["Scheduled for today","Programados para hoy","In programma per oggi","Prévus pour aujourd’hui","Für heute geplant","Zaplanowane na dziś","Planlagt til i dag","Gepland voor vandaag"],
  ["Tracked items","Artículos controlados","Articoli monitorati","Articles suivis","Erfasste Artikel","Monitorowane pozycje","Registrerede varer","Bijgehouden artikelen"],
  ["Company-scoped records","Registros de tu empresa","Dati limitati alla tua azienda","Données limitées à votre entreprise","Auf dein Unternehmen beschränkte Daten","Dane ograniczone do Twojej firmy","Poster afgrænset til din virksomhed","Gegevens van je eigen bedrijf"],
  ["Live job updates","Actualizaciones de trabajos en tiempo real","Aggiornamenti degli interventi in tempo reale","Interventions mises à jour en direct","Live-Auftragsupdates","Aktualizacje zleceń na żywo","Opgaveopdateringer i realtid","Live updates over opdrachten"],
  ["Jobs with check-in and check-out today: {n}","Trabajos de hoy con entrada y salida registradas: {n}","Interventi di oggi con entrata e uscita registrate: {n}","Interventions du jour avec arrivée et départ pointés : {n}","Heutige Aufträge mit An- und Abmeldung: {n}","Dzisiejsze zlecenia z rejestracją wejścia i wyjścia: {n}","Dagens opgaver med ind- og udtjekning: {n}","Opdrachten met inchecken en uitchecken vandaag: {n}"],
  ["Proof of Service","Justificante del servicio","Prova del servizio","Preuve de prestation","Leistungsnachweis","Potwierdzenie wykonania usługi","Dokumentation for arbejdet","Bewijs van dienstverlening"],
  ["Track each assigned job.","Sigue cada trabajo asignado.","Monitora ogni intervento assegnato.","Suivez chaque intervention attribuée.","Verfolge jeden zugewiesenen Auftrag.","Śledź każde przydzielone zlecenie.","Følg hver tildelt opgave.","Volg elke toegewezen opdracht."],
  ["Check-in and check-out timestamps, GPS coordinates and job status are recorded from the cleaner app.","La aplicación del personal registra las horas de entrada y salida, las coordenadas GPS y el estado del trabajo.","L’app degli addetti registra gli orari di entrata e uscita, le coordinate GPS e lo stato dell’intervento.","L’application des agents enregistre les heures d’arrivée et de départ, les coordonnées GPS et l’état de l’intervention.","Die Reinigungs-App erfasst An- und Abmeldezeitpunkte, GPS-Koordinaten und den Auftragsstatus.","Aplikacja pracownika zapisuje godziny wejścia i wyjścia, współrzędne GPS oraz status zlecenia.","Rengøringsappen registrerer tidspunkter for ind- og udtjekning, GPS-koordinater og opgavestatus.","De app voor schoonmakers registreert incheck- en uitchecktijden, gps-coördinaten en de opdrachtstatus."],
  ["Jobs completed today","Trabajos completados hoy","Interventi completati oggi","Interventions terminées aujourd’hui","Heute abgeschlossene Aufträge","Zlecenia zakończone dziś","Opgaver afsluttet i dag","Vandaag voltooide opdrachten"],
  ["Awaiting check-out","Pendiente de registro de salida","In attesa di registrazione uscita","En attente du pointage de départ","Abmeldung ausstehend","Oczekiwanie na rejestrację wyjścia","Afventer udtjekning","Wacht op uitchecken"],
  ["Open Reports","Abrir informes","Apri report","Ouvrir les rapports","Berichte öffnen","Otwórz raporty","Åbn rapporter","Rapporten openen"],
  ["Active staff check-ins","Entradas activas del personal","Registrazioni attive del personale","Pointages actifs du personnel","Aktive Personalanmeldungen","Aktywne rejestracje wejścia","Aktive indtjekninger","Actieve check-ins van personeel"],
  ["Relative plot of current GPS points","Representación relativa de los puntos GPS actuales","Posizione relativa dei punti GPS attuali","Position relative des points GPS actuels","Relative Darstellung aktueller GPS-Punkte","Względny układ bieżących punktów GPS","Relativ visning af aktuelle GPS-punkter","Relatieve weergave van huidige gps-punten"],
  ["Active: {n}","Activos: {n}","Attivi: {n}","Actifs : {n}","Aktiv: {n}","Aktywne: {n}","Aktive: {n}","Actief: {n}"],
  ["No active jobs with GPS coordinates.","No hay trabajos activos con coordenadas GPS.","Nessun intervento attivo con coordinate GPS.","Aucune intervention active avec des coordonnées GPS.","Keine aktiven Aufträge mit GPS-Koordinaten.","Brak aktywnych zleceń ze współrzędnymi GPS.","Ingen aktive opgaver med GPS-koordinater.","Geen actieve opdrachten met gps-coördinaten."],
  ["Relative position • GPS from active jobs","Posición relativa • GPS de trabajos activos","Posizione relativa • GPS degli interventi attivi","Position relative • GPS des interventions actives","Relative Position • GPS aktiver Aufträge","Pozycja względna • GPS aktywnych zleceń","Relativ placering • GPS fra aktive opgaver","Relatieve positie • gps van actieve opdrachten"],
  ["Recent Check-ins — Today","Registros recientes de entrada de hoy","Registrazioni di entrata recenti di oggi","Pointages récents du jour","Aktuelle Anmeldungen heute","Ostatnie dzisiejsze rejestracje wejścia","Seneste indtjekninger i dag","Recente check-ins van vandaag"],
  ["GPS recorded","GPS registrado","GPS registrato","GPS enregistré","GPS erfasst","GPS zapisany","GPS registreret","Gps geregistreerd"],
  ["GPS unavailable","GPS no disponible","GPS non disponibile","GPS indisponible","GPS nicht verfügbar","GPS niedostępny","GPS ikke tilgængelig","Gps niet beschikbaar"],
  ["No check-ins recorded today.","Hoy no hay registros de entrada.","Nessuna entrata registrata oggi.","Aucune arrivée pointée aujourd’hui.","Heute wurden keine Anmeldungen erfasst.","Nie zarejestrowano dziś wejść.","Ingen indtjekninger er registreret i dag.","Vandaag zijn geen check-ins geregistreerd."],
  ["View all check-ins","Ver todos los registros de entrada","Vedi tutte le registrazioni di entrata","Voir tous les pointages","Alle Anmeldungen ansehen","Pokaż wszystkie rejestracje wejścia","Se alle indtjekninger","Bekijk alle check-ins"],
  ["Jobs completed — last 7 days","Trabajos completados en los últimos 7 días","Interventi completati negli ultimi 7 giorni","Interventions terminées sur les 7 derniers jours","Abgeschlossene Aufträge der letzten 7 Tage","Zlecenia zakończone w ostatnich 7 dniach","Opgaver afsluttet de seneste 7 dage","Voltooide opdrachten in de afgelopen 7 dagen"],
  ["Completed jobs: {n}","Trabajos completados: {n}","Interventi completati: {n}","Interventions terminées : {n}","Abgeschlossene Aufträge: {n}","Zakończone zlecenia: {n}","Afsluttede opgaver: {n}","Voltooide opdrachten: {n}"],
  ["Compared with the previous 7 days: {n}","En comparación con los 7 días anteriores: {n}","Rispetto ai 7 giorni precedenti: {n}","Par rapport aux 7 jours précédents : {n}","Im Vergleich zu den 7 Tagen davor: {n}","W porównaniu z poprzednimi 7 dniami: {n}","Sammenlignet med de foregående 7 dage: {n}","Vergeleken met de 7 dagen ervoor: {n}"],
  ["Completed jobs per day","Trabajos completados por día","Interventi completati per giorno","Interventions terminées par jour","Abgeschlossene Aufträge pro Tag","Zlecenia zakończone w ciągu dnia","Afsluttede opgaver pr. dag","Voltooide opdrachten per dag"],
  ["No completed jobs in this period.","No hay trabajos completados en este periodo.","Nessun intervento completato in questo periodo.","Aucune intervention terminée sur cette période.","Keine abgeschlossenen Aufträge in diesem Zeitraum.","Brak zakończonych zleceń w tym okresie.","Ingen opgaver afsluttet i denne periode.","Geen voltooide opdrachten in deze periode."],
  ["Jobs needing attention — {n}","Trabajos que requieren atención: {n}","Interventi che richiedono attenzione: {n}","Interventions à surveiller : {n}","Aufträge mit Handlungsbedarf: {n}","Zlecenia wymagające uwagi: {n}","Opgaver, der kræver opmærksomhed: {n}","Opdrachten die aandacht vragen: {n}"],
  ["No jobs need attention.","Ningún trabajo requiere atención.","Nessun intervento richiede attenzione.","Aucune intervention ne nécessite d’attention.","Keine Aufträge mit Handlungsbedarf.","Żadne zlecenie nie wymaga uwagi.","Ingen opgaver kræver opmærksomhed.","Geen opdrachten vragen aandacht."],
  ["Review job reports","Revisar informes de trabajos","Consulta i report degli interventi","Consulter les rapports d’intervention","Auftragsberichte prüfen","Sprawdź raporty zleceń","Gennemgå opgaverapporter","Bekijk opdrachtrapporten"],
  ["High","Alta","Alta","Haute","Hoch","Wysoki","Høj","Hoog"],
  ["Medium","Media","Media","Moyenne","Mittel","Średni","Middel","Gemiddeld"],
  ["Cancellations","Cancelaciones","Annullamenti","Annulations","Stornierungen","Anulowane zlecenia","Aflysninger","Annuleringen"],
  ["In total","En total","In totale","Au total","Insgesamt","Łącznie","I alt","In totaal"],
  ["Later","Más adelante","Più avanti","Plus tard","Später","Później","Senere","Later"],
  ["Cancelled jobs by scheduled date","Trabajos cancelados por fecha prevista","Interventi annullati per data programmata","Interventions annulées par date prévue","Stornierte Aufträge nach geplanten Datum","Anulowane zlecenia według planowanej daty","Aflyste opgaver efter planlagt dato","Geannuleerde opdrachten op geplande datum"],
  ["Active Work Settings","Trabajos activos","Interventi attivi","Interventions actives","Aktive Aufträge","Aktywne zlecenia","Aktive opgaver","Actieve opdrachten"],
  ["Scheduled and in-progress jobs","Trabajos programados y en curso","Interventi programmati e in corso","Interventions prévues et en cours","Geplante und laufende Aufträge","Zlecenia zaplanowane i w toku","Planlagte og igangværende opgaver","Geplande en lopende opdrachten"],
  ["Key Returns","Devoluciones de llaves","Restituzioni chiavi","Retours de clés","Schlüsselrückgaben","Zwroty kluczy","Nøgleafleveringer","Sleutelteruggaven"],
  ["Today","Hoy","Oggi","Aujourd’hui","Heute","Dzisiaj","I dag","Vandaag"],
  ["Past","En el pasado","Passati","Passé","Vergangen","Wcześniej","Tidligere","Eerder"],
  ["Recorded returns by return date","Devoluciones registradas por fecha de devolución","Restituzioni registrate per data","Retours enregistrés par date de retour","Erfasste Rückgaben nach Rückgabedatum","Zarejestrowane zwroty według daty zwrotu","Registrerede afleveringer efter dato","Geregistreerde teruggaven op teruggavedatum"],
  ["Product Requests","Solicitudes de productos","Richieste di prodotti","Demandes de produits","Produktanfragen","Zapytania o produkty","Produktanmodninger","Productaanvragen"],
  ["To be sent","Por enviar","Da inviare","À envoyer","Zu versenden","Do wysłania","Skal sendes","Te verzenden"],
  ["Global","Global","Globale","Global","Gesamt","Globalnie","Samlet","Totaal"],
  ["Open, approved awaiting fulfilment, and all company requests","Solicitudes abiertas, aprobadas pendientes de envío y todas las de la empresa","Richieste aperte, approvate in attesa di evasione e tutte le richieste aziendali","Demandes ouvertes, approuvées en attente de traitement et ensemble des demandes de l’entreprise","Offene, genehmigte noch nicht erfüllte und alle Unternehmensanfragen","Otwarte, zatwierdzone oczekujące na realizację oraz wszystkie wnioski firmy","Åbne, godkendte afventende opfyldelse og alle virksomhedens anmodninger","Openstaande, goedgekeurde nog te verwerken en alle bedrijfsaanvragen"],
  ["Loading operation metrics…","Cargando indicadores de operaciones…","Caricamento degli indicatori operativi…","Chargement des indicateurs opérationnels…","Betriebskennzahlen werden geladen…","Wczytywanie wskaźników operacyjnych…","Indlæser driftsnøgletal…","Operationele statistieken laden…"],
  ["Could not refresh operation metrics.","No se pudieron actualizar los indicadores de operaciones.","Impossibile aggiornare gli indicatori operativi.","Impossible d’actualiser les indicateurs opérationnels.","Betriebskennzahlen konnten nicht aktualisiert werden.","Nie udało się odświeżyć wskaźników operacyjnych.","Driftsnøgletallene kunne ikke opdateres.","Operationele statistieken konden niet worden vernieuwd."],
  ["Check-in / Out","Entrada / salida","Entrata / uscita","Arrivée / départ","An- / Abmeldung","Wejście / wyjście","Ind- / udtjekning","In- / uitchecken"],
  ["Internal customer job records. Customer access is not enabled.","Registros internos de trabajos de clientes. El acceso para clientes no está habilitado.","Registri interni degli interventi. L’accesso dei clienti non è attivo.","Dossiers internes des interventions clients. L’accès client n’est pas activé.","Interne Kundenaufträge. Der Kundenzugriff ist nicht aktiviert.","Wewnętrzne rejestry zleceń klientów. Dostęp dla klientów jest wyłączony.","Interne kundeopgaver. Kundeadgang er ikke aktiveret.","Interne klantopdrachten. Toegang voor klanten is niet ingeschakeld."],
  ["Jobs: {n}","Trabajos: {n}","Interventi: {n}","Interventions : {n}","Aufträge: {n}","Zlecenia: {n}","Opgaver: {n}","Opdrachten: {n}"],
  ["Task checklists for scheduled jobs.","Listas de tareas para trabajos programados.","Liste di controllo per gli interventi programmati.","Listes de tâches pour les interventions planifiées.","Aufgabenchecklisten für geplante Aufträge.","Listy zadań dla planowanych zleceń.","Tjeklister til planlagte opgaver.","Takenchecklists voor geplande opdrachten."],
  ["Job creation and recorded attendance times. Historical changes are not tracked.","Creación de trabajos y horarios de asistencia registrados. No se guarda un historial de cambios.","Creazione degli interventi e orari di presenza registrati. Le modifiche passate non vengono tracciate.","Création des interventions et horaires de présence enregistrés. Les modifications passées ne sont pas suivies.","Auftragserstellung und erfasste Anwesenheitszeiten. Frühere Änderungen werden nicht erfasst.","Utworzenie zleceń i zarejestrowane godziny obecności. Historia zmian nie jest zapisywana.","Oprettelse af opgaver og registreret fremmøde. Historiske ændringer registreres ikke.","Aanmaken van opdrachten en geregistreerde aanwezigheidstijden. Eerdere wijzigingen worden niet bijgehouden."],
  ["Elapsed time between check-in and check-out; breaks are not deducted.","Tiempo transcurrido entre entrada y salida; no se descuentan las pausas.","Tempo trascorso tra entrata e uscita; le pause non vengono sottratte.","Durée entre l’arrivée et le départ pointés, sans déduction des pauses.","Zeit zwischen An- und Abmeldung; Pausen werden nicht abgezogen.","Czas między rejestracją wejścia i wyjścia; przerwy nie są odejmowane.","Tiden mellem ind- og udtjekning; pauser fratrækkes ikke.","Verstreken tijd tussen in- en uitchecken; pauzes worden niet afgetrokken."],
  ["Job","Trabajo","Intervento","Intervention","Auftrag","Zlecenie","Opgave","Opdracht"],
  ["Customer / Staff","Cliente / Personal","Cliente / Personale","Client / Personnel","Kunde / Personal","Klient / Pracownik","Kunde / Medarbejder","Klant / Personeel"],
  ["Status","Estado","Stato","État","Status","Status","Status","Status"],
  ["Created","Creado","Creato","Créé","Erstellt","Utworzono","Oprettet","Aangemaakt"],
  ["Recorded hours","Horas registradas","Ore registrate","Heures enregistrées","Erfasste Stunden","Zarejestrowane godziny","Registrerede timer","Geregistreerde uren"],
  ["Tasks","Tareas","Attività","Tâches","Aufgaben","Zadania","Opgaver","Taken"],
  ["No notes recorded","No hay notas registradas","Nessuna nota registrata","Aucune note enregistrée","Keine Notizen erfasst","Brak zapisanych notatek","Ingen noter registreret","Geen notities vastgelegd"],
  ["Done","Hecho","Fatto","Terminé","Erledigt","Gotowe","Udført","Klaar"],
  ["Pending","Pendiente","In attesa","En attente","Ausstehend","Oczekujące","Afventer","In afwachting"],
  ["No customer","Sin cliente","Nessun cliente","Aucun client","Kein Kunde","Brak klienta","Ingen kunde","Geen klant"],
  ["No completed jobs yet.","Todavía no hay trabajos completados.","Nessun intervento completato.","Aucune intervention terminée pour le moment.","Noch keine abgeschlossenen Aufträge.","Brak zakończonych zleceń.","Ingen afsluttede opgaver endnu.","Nog geen voltooide opdrachten."],
  ["No jobs recorded.","No hay trabajos registrados.","Nessun intervento registrato.","Aucune intervention enregistrée.","Keine Aufträge erfasst.","Brak zarejestrowanych zleceń.","Ingen opgaver registreret.","Geen opdrachten geregistreerd."],
  ["Cancelled","Cancelado","Annullato","Annulé","Storniert","Anulowane","Aflyst","Geannuleerd"],
  ["Skipped","Omitido","Saltato","Ignoré","Übersprungen","Pominięte","Sprunget over","Overgeslagen"],
  ["Send Message","Enviar mensaje","Invia messaggio","Envoyer un message","Nachricht senden","Wyślij wiadomość","Send besked","Bericht versturen"],
] as const;
const columns = { es: 1, it: 2, fr: 3, de: 4, pl: 5, da: 6, nl: 7 } as const;

export type OwnerMessage = (typeof messages)[number][0];
export const ownerMarkets = [
  { market: "GB", title: "United Kingdom", locale: "en-GB" },
  { market: "US", title: "United States", locale: "en-US" },
  { market: "ES", title: "España", locale: "es-ES" },
  { market: "IT", title: "Italia", locale: "it-IT" },
  { market: "FR", title: "France", locale: "fr-FR" },
  { market: "DE", title: "Deutschland", locale: "de-DE" },
  { market: "PL", title: "Polska", locale: "pl-PL" },
  { market: "CH", title: "Schweiz / Suisse / Svizzera", locale: "de-CH" },
  { market: "DK", title: "Danmark", locale: "da-DK" },
  { market: "NL", title: "Nederland", locale: "nl-NL" },
] as const;
export type OwnerMarket = (typeof ownerMarkets)[number]["market"];
export const OWNER_MARKET_KEY = "cleanma-market";
export const OWNER_MARKET_EVENT = "cleanma:market-change";

export function normalizeOwnerMarket(value: unknown): OwnerMarket | undefined {
  const candidate = typeof value === "string" ? value.toUpperCase().trim() : "";
  return ownerMarkets.find(({ market }) => candidate === market)?.market;
}
const marketsByLanguage: Readonly<Partial<Record<string, OwnerMarket>>> = {
  en: "GB", es: "ES", it: "IT", fr: "FR", de: "DE", pl: "PL", da: "DK", nl: "NL",
};
export function resolveOwnerMarket(selected: unknown, languages: readonly string[] = []): OwnerMarket {
  const manual = normalizeOwnerMarket(selected);
  if (manual) return manual;
  for (const value of languages) {
    try {
      const locale = new Intl.Locale(value);
      const market = normalizeOwnerMarket(locale.region) ?? (!locale.region ? marketsByLanguage[locale.language] : undefined);
      if (market) return market;
    } catch { /* Skip invalid locale tags. */ }
  }
  return "GB";
}

export function resolveOwnerLocale(market: OwnerMarket, languages: readonly string[] = []): string {
  if (market === "CH") {
    for (const value of languages) {
      try {
        const { language } = new Intl.Locale(value);
        if (language === "de" || language === "fr" || language === "it") return `${language}-CH`;
      } catch { /* Skip invalid locale tags. */ }
    }
  }
  return ownerMarkets.find((entry) => entry.market === market)?.locale ?? "en-GB";
}

const byKey = new Map<string, (typeof messages)[number]>(messages.map((row) => [row[0], row]));
export function hasOwnerMessage(message: string): message is OwnerMessage {
  return byKey.has(message);
}
type Replacements = Readonly<Partial<Record<string, string | number>>>;
export function translateOwner(locale: string, message: string, values: Replacements = {}): string {
  const suffix = message.endsWith(":") ? ":" : "";
  const key = suffix ? message.slice(0, -1) : message;
  const lang = locale.split("-")[0] ?? "en";
  const row = byKey.get(key);
  const index = Object.hasOwn(columns, lang) ? columns[lang as keyof typeof columns] : undefined;
  let translation = (index !== undefined ? row?.[index] : undefined) ?? key;
  // Swiss standard German does not use the eszett.
  if (row && locale === "de-CH") translation = translation.replaceAll("ß", "ss");
  if (suffix) translation += lang === "fr" ? "\u00a0:" : suffix;
  return translation.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = Object.hasOwn(values, name) ? values[name] : undefined;
    return value === undefined ? match : String(value);
  });
}
