// Interface copy only: country selection never changes work, payroll, attendance or auth.
export const CLEANER_MARKET_KEY = "cleanma-market";
export const CLEANER_MARKETS = [
  ["GB", "en-GB", "United Kingdom · English"], ["US", "en-US", "United States · English"],
  ["ES", "es-ES", "España · Español"], ["IT", "it-IT", "Italia · Italiano"],
  ["FR", "fr-FR", "France · Français"], ["DE", "de-DE", "Deutschland · Deutsch"],
  ["PL", "pl-PL", "Polska · Polski"], ["CH", "de-CH", "Schweiz · Deutsch"],
  ["DK", "da-DK", "Danmark · Dansk"], ["NL", "nl-NL", "Nederland · Nederlands"],
].map(([id, locale, name]) => ({id, locale, name}));
const markets = Object.fromEntries(CLEANER_MARKETS.map(market => [market.id, market]));
const baseMarket = {en:"GB", es:"ES", it:"IT", fr:"FR", de:"DE", pl:"PL", da:"DK", nl:"NL"};
const columns = {es:0, it:1, fr:2, de:3, pl:4, da:5, nl:6};
const phrases = {
  "Country and language": [
    "País e idioma",
    "Paese e lingua",
    "Pays et langue",
    "Land und Sprache",
    "Kraj i język",
    "Land og sprog",
    "Land en taal"
  ],
  "Welcome back": [
    "Te damos la bienvenida de nuevo",
    "Bentornato",
    "Bon retour",
    "Willkommen zurück",
    "Witaj ponownie",
    "Velkommen tilbage",
    "Welkom terug"
  ],
  "Sign in with your CleanMa employee account.": [
    "Inicia sesión con tu cuenta de empleado de CleanMa.",
    "Accedi con il tuo account dipendente CleanMa.",
    "Connectez-vous avec votre compte employé CleanMa.",
    "Melde dich mit deinem CleanMa-Mitarbeiterkonto an.",
    "Zaloguj się na swoje konto pracownika CleanMa.",
    "Log ind med din CleanMa-medarbejderkonto.",
    "Log in met je CleanMa-medewerkersaccount."
  ],
  "Email": [
    "Correo electrónico",
    "E-mail",
    "E-mail",
    "E-Mail",
    "Adres e-mail",
    "E-mail",
    "E-mailadres"
  ],
  "Password": [
    "Contraseña",
    "Password",
    "Mot de passe",
    "Passwort",
    "Hasło",
    "Adgangskode",
    "Wachtwoord"
  ],
  "Sign in": [
    "Iniciar sesión",
    "Accedi",
    "Se connecter",
    "Anmelden",
    "Zaloguj się",
    "Log ind",
    "Inloggen"
  ],
  "Sign out": [
    "Cerrar sesión",
    "Esci",
    "Se déconnecter",
    "Abmelden",
    "Wyloguj się",
    "Log ud",
    "Uitloggen"
  ],
  "Log out": [
    "Cerrar sesión",
    "Esci",
    "Se déconnecter",
    "Abmelden",
    "Wyloguj się",
    "Log ud",
    "Uitloggen"
  ],
  "Forgot your password?": [
    "¿Has olvidado tu contraseña?",
    "Hai dimenticato la password?",
    "Mot de passe oublié ?",
    "Passwort vergessen?",
    "Nie pamiętasz hasła?",
    "Glemt adgangskoden?",
    "Wachtwoord vergeten?"
  ],
  "Email me a sign-in link / code": [
    "Enviarme un enlace o código de acceso",
    "Inviami un link o un codice di accesso",
    "M’envoyer un lien ou un code de connexion",
    "Anmeldelink oder Code per E-Mail senden",
    "Wyślij mi link lub kod logowania",
    "Send mig et loginlink eller en kode",
    "Stuur me een inloglink of code"
  ],
  "Email verification code": [
    "Código de verificación",
    "Codice di verifica",
    "Code de vérification",
    "Bestätigungscode",
    "Kod weryfikacyjny",
    "Bekræftelseskode",
    "Verificatiecode"
  ],
  "Verify code": [
    "Verificar código",
    "Verifica il codice",
    "Vérifier le code",
    "Code prüfen",
    "Sprawdź kod",
    "Bekræft koden",
    "Code controleren"
  ],
  "Your manager must link your account to an active employee record.": [
    "Tu responsable debe vincular tu cuenta a una ficha de empleado activa.",
    "Il tuo responsabile deve collegare l’account a un profilo dipendente attivo.",
    "Votre responsable doit associer votre compte à une fiche employé active.",
    "Deine Leitung muss dein Konto mit einem aktiven Mitarbeitereintrag verknüpfen.",
    "Kierownik musi powiązać Twoje konto z aktywnym rekordem pracownika.",
    "Din leder skal knytte din konto til en aktiv medarbejderprofil.",
    "Je leidinggevende moet je account koppelen aan een actief medewerkersprofiel."
  ],
  "Set your new password": [
    "Establece tu nueva contraseña",
    "Imposta la nuova password",
    "Définir votre nouveau mot de passe",
    "Neues Passwort festlegen",
    "Ustaw nowe hasło",
    "Vælg din nye adgangskode",
    "Stel je nieuwe wachtwoord in"
  ],
  "Choose a new password to open your workspace. Use at least 12 characters.": [
    "Elige una contraseña nueva para acceder a tu espacio de trabajo. Usa al menos 12 caracteres.",
    "Scegli una nuova password per accedere alla tua area di lavoro. Usa almeno 12 caratteri.",
    "Choisissez un nouveau mot de passe d’au moins 12 caractères pour accéder à votre espace.",
    "Wähle ein neues Passwort mit mindestens 12 Zeichen für deinen Arbeitsbereich.",
    "Ustaw nowe hasło o długości co najmniej 12 znaków, aby otworzyć obszar roboczy.",
    "Vælg en ny adgangskode på mindst 12 tegn for at åbne dit arbejdsområde.",
    "Kies een nieuw wachtwoord van minstens 12 tekens voor je werkruimte."
  ],
  "New password": [
    "Nueva contraseña",
    "Nuova password",
    "Nouveau mot de passe",
    "Neues Passwort",
    "Nowe hasło",
    "Ny adgangskode",
    "Nieuw wachtwoord"
  ],
  "Confirm new password": [
    "Confirma la nueva contraseña",
    "Conferma la nuova password",
    "Confirmer le nouveau mot de passe",
    "Neues Passwort bestätigen",
    "Potwierdź nowe hasło",
    "Bekræft ny adgangskode",
    "Bevestig nieuw wachtwoord"
  ],
  "Passwords must match.": [
    "Las contraseñas deben coincidir.",
    "Le password devono coincidere.",
    "Les mots de passe doivent correspondre.",
    "Die Passwörter müssen übereinstimmen.",
    "Hasła muszą być identyczne.",
    "Adgangskoderne skal være ens.",
    "De wachtwoorden moeten overeenkomen."
  ],
  "Save new password": [
    "Guardar nueva contraseña",
    "Salva la nuova password",
    "Enregistrer le nouveau mot de passe",
    "Neues Passwort speichern",
    "Zapisz nowe hasło",
    "Gem ny adgangskode",
    "Nieuw wachtwoord opslaan"
  ],
  "Saving…": [
    "Guardando…",
    "Salvataggio…",
    "Enregistrement…",
    "Wird gespeichert…",
    "Zapisywanie…",
    "Gemmer…",
    "Opslaan…"
  ],
  "Today": [
    "Hoy",
    "Oggi",
    "Aujourd’hui",
    "Heute",
    "Dzisiaj",
    "I dag",
    "Vandaag"
  ],
  "This week": [
    "Esta semana",
    "Questa settimana",
    "Cette semaine",
    "Diese Woche",
    "W tym tygodniu",
    "Denne uge",
    "Deze week"
  ],
  "Month": [
    "Mes",
    "Mese",
    "Mois",
    "Monat",
    "Miesiąc",
    "Måned",
    "Maand"
  ],
  "Total": [
    "Total",
    "Totale",
    "Total",
    "Gesamt",
    "Razem",
    "I alt",
    "Totaal"
  ],
  "Hours": [
    "Horas",
    "Ore",
    "Heures",
    "Stunden",
    "Godziny",
    "Timer",
    "Uren"
  ],
  "Chat": [
    "Chat",
    "Chat",
    "Chat",
    "Chat",
    "Czat",
    "Chat",
    "Chat"
  ],
  "Profile": [
    "Perfil",
    "Profilo",
    "Profil",
    "Profil",
    "Profil",
    "Profil",
    "Profiel"
  ],
  "Notifications": [
    "Notificaciones",
    "Notifiche",
    "Notifications",
    "Benachrichtigungen",
    "Powiadomienia",
    "Notifikationer",
    "Meldingen"
  ],
  "No notifications yet.": [
    "Aún no hay notificaciones.",
    "Non ci sono ancora notifiche.",
    "Aucune notification pour l’instant.",
    "Noch keine Benachrichtigungen.",
    "Nie ma jeszcze powiadomień.",
    "Ingen notifikationer endnu.",
    "Nog geen meldingen."
  ],
  "Loading assigned jobs…": [
    "Cargando los trabajos asignados…",
    "Caricamento degli interventi assegnati…",
    "Chargement des interventions assignées…",
    "Zugewiesene Einsätze werden geladen…",
    "Wczytywanie przydzielonych zadań…",
    "Indlæser tildelte opgaver…",
    "Toegewezen opdrachten laden…"
  ],
  "No jobs assigned for today.": [
    "No hay trabajos asignados para hoy.",
    "Nessun intervento assegnato per oggi.",
    "Aucune intervention assignée pour aujourd’hui.",
    "Für heute sind keine Einsätze zugewiesen.",
    "Brak przydzielonych zadań na dziś.",
    "Ingen tildelte opgaver i dag.",
    "Geen opdrachten toegewezen voor vandaag."
  ],
  "Back to visits": [
    "Volver a las visitas",
    "Torna alle visite",
    "Retour aux visites",
    "Zurück zu den Einsätzen",
    "Wróć do wizyt",
    "Tilbage til besøg",
    "Terug naar bezoeken"
  ],
  "Navigate": [
    "Cómo llegar",
    "Indicazioni",
    "Itinéraire",
    "Route",
    "Wyznacz trasę",
    "Rutevejledning",
    "Route"
  ],
  "Contact": [
    "Contacto",
    "Contatto",
    "Contact",
    "Kontakt",
    "Kontakt",
    "Kontakt",
    "Contact"
  ],
  "Call": [
    "Llamar",
    "Chiama",
    "Appeler",
    "Anrufen",
    "Zadzwoń",
    "Ring",
    "Bellen"
  ],
  "Door code": [
    "Código de acceso",
    "Codice di accesso",
    "Code d’accès",
    "Türcode",
    "Kod do drzwi",
    "Dørkode",
    "Deurcode"
  ],
  "Copy": [
    "Copiar",
    "Copia",
    "Copier",
    "Kopieren",
    "Kopiuj",
    "Kopiér",
    "Kopiëren"
  ],
  "Copied": [
    "Copiado",
    "Copiato",
    "Copié",
    "Kopiert",
    "Skopiowano",
    "Kopieret",
    "Gekopieerd"
  ],
  "Copy unavailable": [
    "No se puede copiar",
    "Copia non disponibile",
    "Copie indisponible",
    "Kopieren nicht verfügbar",
    "Kopiowanie niedostępne",
    "Kan ikke kopiere",
    "Kopiëren niet beschikbaar"
  ],
  "Materials needed": [
    "Materiales necesarios",
    "Materiali necessari",
    "Matériel nécessaire",
    "Benötigtes Material",
    "Potrzebne materiały",
    "Nødvendige materialer",
    "Benodigde materialen"
  ],
  "CHECK-IN — I'm here": [
    "ENTRADA — Ya estoy aquí",
    "ENTRATA — Sono qui",
    "ARRIVÉE — Je suis sur place",
    "EINCHECKEN — Ich bin da",
    "ROZPOCZNIJ — Jestem na miejscu",
    "TJEK IND — Jeg er her",
    "INCHECKEN — Ik ben hier"
  ],
  "CHECK-OUT & Finish": [
    "Registrar salida y finalizar",
    "Registra l’uscita e termina",
    "Pointer le départ et terminer",
    "Auschecken und abschließen",
    "Zarejestruj wyjście i zakończ",
    "Tjek ud og afslut",
    "Uitchecken en afronden"
  ],
  "Cleaning Plan": [
    "Plan de limpieza",
    "Piano di pulizia",
    "Plan de nettoyage",
    "Reinigungsplan",
    "Plan sprzątania",
    "Rengøringsplan",
    "Schoonmaakplan"
  ],
  "Report Issue": [
    "Informar de un problema",
    "Segnala un problema",
    "Signaler un problème",
    "Problem melden",
    "Zgłoś problem",
    "Rapportér et problem",
    "Probleem melden"
  ],
  "Report an issue": [
    "Informar de un problema",
    "Segnala un problema",
    "Signaler un problème",
    "Problem melden",
    "Zgłoś problem",
    "Rapportér et problem",
    "Probleem melden"
  ],
  "Report Incident": [
    "Notificar un incidente",
    "Segnala un incidente",
    "Signaler un incident",
    "Vorfall melden",
    "Zgłoś incydent",
    "Rapportér en hændelse",
    "Incident melden"
  ],
  "Report incident": [
    "Notificar un incidente",
    "Segnala un incidente",
    "Signaler un incident",
    "Vorfall melden",
    "Zgłoś incydent",
    "Rapportér en hændelse",
    "Incident melden"
  ],
  "Confirm check-in": [
    "Confirmar entrada",
    "Conferma entrata",
    "Confirmer l’arrivée",
    "Einchecken bestätigen",
    "Potwierdź rozpoczęcie",
    "Bekræft indtjekning",
    "Inchecken bevestigen"
  ],
  "Check-in": [
    "Registro de entrada",
    "Registrazione entrata",
    "Pointage d’arrivée",
    "Einchecken",
    "Rozpoczęcie wizyty",
    "Indtjekning",
    "Inchecken"
  ],
  "Cancel": [
    "Cancelar",
    "Annulla",
    "Annuler",
    "Abbrechen",
    "Anuluj",
    "Annuller",
    "Annuleren"
  ],
  "Getting location…": [
    "Obteniendo ubicación…",
    "Ricerca della posizione…",
    "Recherche de la position…",
    "Standort wird ermittelt…",
    "Ustalanie lokalizacji…",
    "Henter placering…",
    "Locatie ophalen…"
  ],
  "Scan NFC tag (optional)": [
    "Escanear etiqueta NFC (opcional)",
    "Scansiona il tag NFC (facoltativo)",
    "Scanner le badge NFC (facultatif)",
    "NFC-Tag scannen (optional)",
    "Zeskanuj tag NFC (opcjonalnie)",
    "Scan NFC-tag (valgfrit)",
    "NFC-tag scannen (optioneel)"
  ],
  "Scan QR code (camera)": [
    "Escanear código QR (cámara)",
    "Scansiona codice QR (fotocamera)",
    "Scanner le code QR (caméra)",
    "QR-Code scannen (Kamera)",
    "Zeskanuj kod QR (aparat)",
    "Scan QR-kode (kamera)",
    "QR-code scannen (camera)"
  ],
  "NFC check-out (optional)": [
    "Registrar salida con NFC (opcional)",
    "Uscita con NFC (facoltativo)",
    "Pointer le départ par NFC (facultatif)",
    "NFC-Check-out (optional)",
    "Zarejestruj wyjście przez NFC (opcjonalnie)",
    "NFC-udtjekning (valgfrit)",
    "Uitchecken met NFC (optioneel)"
  ],
  "Job completed": [
    "Trabajo completado",
    "Intervento completato",
    "Intervention terminée",
    "Einsatz abgeschlossen",
    "Zadanie zakończone",
    "Opgave fuldført",
    "Opdracht voltooid"
  ],
  "Time worked": [
    "Tiempo trabajado",
    "Tempo lavorato",
    "Temps travaillé",
    "Arbeitszeit",
    "Czas pracy",
    "Arbejdstid",
    "Gewerkte tijd"
  ],
  "Checklist": [
    "Lista de tareas",
    "Lista di controllo",
    "Liste de contrôle",
    "Checkliste",
    "Lista kontrolna",
    "Tjekliste",
    "Checklist"
  ],
  "Photos": [
    "Fotos",
    "Foto",
    "Photos",
    "Fotos",
    "Zdjęcia",
    "Billeder",
    "Foto’s"
  ],
  "GPS attendance recorded": [
    "Asistencia GPS registrada",
    "Presenza GPS registrata",
    "Présence GPS enregistrée",
    "Anwesenheit per GPS erfasst",
    "Obecność GPS zapisana",
    "GPS-fremmøde registreret",
    "GPS-aanwezigheid opgeslagen"
  ],
  "Not checked in": [
    "Entrada no registrada",
    "Entrata non registrata",
    "Arrivée non pointée",
    "Nicht eingecheckt",
    "Nie rozpoczęto wizyty",
    "Ikke tjekket ind",
    "Niet ingecheckt"
  ],
  "Done • Back to Today": [
    "Listo • Volver a Hoy",
    "Fatto • Torna a Oggi",
    "Terminé • Retour à Aujourd’hui",
    "Fertig • Zurück zu Heute",
    "Gotowe • Wróć do Dzisiaj",
    "Færdig • Tilbage til I dag",
    "Klaar • Terug naar Vandaag"
  ],
  "Chat with Manager": [
    "Chat con el responsable",
    "Chat con il responsabile",
    "Échanger avec le responsable",
    "Mit der Leitung chatten",
    "Czat z kierownikiem",
    "Chat med leder",
    "Chat met leidinggevende"
  ],
  "Messages sync automatically": [
    "Los mensajes se sincronizan automáticamente",
    "I messaggi si sincronizzano automaticamente",
    "Les messages se synchronisent automatiquement",
    "Nachrichten werden automatisch synchronisiert",
    "Wiadomości synchronizują się automatycznie",
    "Beskeder synkroniseres automatisk",
    "Berichten synchroniseren automatisch"
  ],
  "No manager assigned": [
    "No hay responsable asignado",
    "Nessun responsabile assegnato",
    "Aucun responsable assigné",
    "Keine Leitung zugewiesen",
    "Nie przypisano kierownika",
    "Ingen leder tildelt",
    "Geen leidinggevende toegewezen"
  ],
  "Select manager": [
    "Seleccionar responsable",
    "Seleziona responsabile",
    "Choisir un responsable",
    "Leitung auswählen",
    "Wybierz kierownika",
    "Vælg leder",
    "Kies leidinggevende"
  ],
  "No messages yet. Start the conversation.": [
    "Aún no hay mensajes. Inicia la conversación.",
    "Nessun messaggio. Inizia la conversazione.",
    "Aucun message. Démarrez la conversation.",
    "Noch keine Nachrichten. Starte ein Gespräch.",
    "Brak wiadomości. Rozpocznij rozmowę.",
    "Ingen beskeder endnu. Start samtalen.",
    "Nog geen berichten. Start het gesprek."
  ],
  "Type your message...": [
    "Escribe tu mensaje...",
    "Scrivi il tuo messaggio...",
    "Saisissez votre message...",
    "Schreib deine Nachricht...",
    "Wpisz wiadomość...",
    "Skriv din besked...",
    "Typ je bericht..."
  ],
  "Message": [
    "Mensaje",
    "Messaggio",
    "Message",
    "Nachricht",
    "Wiadomość",
    "Besked",
    "Bericht"
  ],
  "Send message": [
    "Enviar mensaje",
    "Invia messaggio",
    "Envoyer le message",
    "Nachricht senden",
    "Wyślij wiadomość",
    "Send besked",
    "Bericht verzenden"
  ],
  "Hours Worked": [
    "Horas trabajadas",
    "Ore lavorate",
    "Heures travaillées",
    "Geleistete Stunden",
    "Przepracowane godziny",
    "Arbejdede timer",
    "Gewerkte uren"
  ],
  "Visit history": [
    "Historial de visitas",
    "Cronologia delle visite",
    "Historique des visites",
    "Einsatzverlauf",
    "Historia wizyt",
    "Besøgshistorik",
    "Bezoekgeschiedenis"
  ],
  "GPS tracked shifts • Visit history": [
    "Turnos registrados por GPS • Historial de visitas",
    "Turni tracciati con GPS • Cronologia visite",
    "Horaires suivis par GPS • Historique des visites",
    "GPS-erfasste Schichten • Einsatzverlauf",
    "Zmiany rejestrowane przez GPS • Historia wizyt",
    "GPS-registrerede vagter • Besøgshistorik",
    "GPS-registratie van diensten • Bezoekgeschiedenis"
  ],
  "No visits yet today": [
    "Aún no hay visitas hoy",
    "Ancora nessuna visita oggi",
    "Aucune visite aujourd’hui pour l’instant",
    "Heute noch keine Einsätze",
    "Brak wizyt w dniu dzisiejszym",
    "Ingen besøg endnu i dag",
    "Vandaag nog geen bezoeken"
  ],
  "Your profile": [
    "Tu perfil",
    "Il tuo profilo",
    "Votre profil",
    "Dein Profil",
    "Twój profil",
    "Din profil",
    "Je profiel"
  ],
  "Help & Support": [
    "Ayuda y soporte",
    "Aiuto e assistenza",
    "Aide et assistance",
    "Hilfe und Support",
    "Pomoc i wsparcie",
    "Hjælp og support",
    "Hulp en ondersteuning"
  ],
  "Help and support": [
    "Ayuda y soporte",
    "Aiuto e assistenza",
    "Aide et assistance",
    "Hilfe und Support",
    "Pomoc i wsparcie",
    "Hjælp og support",
    "Hulp en ondersteuning"
  ],
  "Absences / Time Off": [
    "Ausencias y permisos",
    "Assenze e permessi",
    "Absences et congés",
    "Abwesenheiten und Urlaub",
    "Nieobecności i urlopy",
    "Fravær og frihed",
    "Afwezigheid en verlof"
  ],
  "Absence type": [
    "Tipo de ausencia",
    "Tipo di assenza",
    "Type d’absence",
    "Art der Abwesenheit",
    "Rodzaj nieobecności",
    "Fraværstype",
    "Type afwezigheid"
  ],
  "Holiday": [
    "Vacaciones",
    "Ferie",
    "Congés",
    "Urlaub",
    "Urlop",
    "Ferie",
    "Vakantie"
  ],
  "Sickness": [
    "Enfermedad",
    "Malattia",
    "Maladie",
    "Krankheit",
    "Choroba",
    "Sygdom",
    "Ziekte"
  ],
  "Day off": [
    "Día libre",
    "Giorno libero",
    "Jour de repos",
    "Freier Tag",
    "Dzień wolny",
    "Fridag",
    "Vrije dag"
  ],
  "Absence": [
    "Ausencia",
    "Assenza",
    "Absence",
    "Abwesenheit",
    "Nieobecność",
    "Fravær",
    "Afwezigheid"
  ],
  "Start date": [
    "Fecha de inicio",
    "Data di inizio",
    "Date de début",
    "Startdatum",
    "Data rozpoczęcia",
    "Startdato",
    "Begindatum"
  ],
  "End date": [
    "Fecha de fin",
    "Data di fine",
    "Date de fin",
    "Enddatum",
    "Data zakończenia",
    "Slutdato",
    "Einddatum"
  ],
  "Reason": [
    "Motivo",
    "Motivo",
    "Motif",
    "Grund",
    "Powód",
    "Årsag",
    "Reden"
  ],
  "Request time off": [
    "Solicitar permiso",
    "Richiedi un permesso",
    "Demander un congé",
    "Urlaub beantragen",
    "Złóż wniosek o wolne",
    "Anmod om fri",
    "Verlof aanvragen"
  ],
  "Loading your workspace…": [
    "Cargando tu espacio de trabajo…",
    "Caricamento dell’area di lavoro…",
    "Chargement de votre espace de travail…",
    "Dein Arbeitsbereich wird geladen…",
    "Wczytywanie obszaru roboczego…",
    "Indlæser dit arbejdsområde…",
    "Je werkruimte laden…"
  ],
  "Retry": [
    "Reintentar",
    "Riprova",
    "Réessayer",
    "Erneut versuchen",
    "Spróbuj ponownie",
    "Prøv igen",
    "Opnieuw proberen"
  ],
  "Unable to display this screen": [
    "No se puede mostrar esta pantalla",
    "Impossibile visualizzare questa schermata",
    "Impossible d’afficher cet écran",
    "Diese Ansicht kann nicht angezeigt werden",
    "Nie można wyświetlić tego ekranu",
    "Skærmen kan ikke vises",
    "Dit scherm kan niet worden weergegeven"
  ],
  "Your saved data is safe. Please reload the workspace.": [
    "Tus datos guardados están a salvo. Vuelve a cargar el espacio de trabajo.",
    "I tuoi dati salvati sono al sicuro. Ricarica l’area di lavoro.",
    "Vos données enregistrées sont en sécurité. Rechargez l’espace de travail.",
    "Deine gespeicherten Daten sind sicher. Lade den Arbeitsbereich neu.",
    "Zapisane dane są bezpieczne. Przeładuj obszar roboczy.",
    "Dine gemte data er sikre. Genindlæs arbejdsområdet.",
    "Je opgeslagen gegevens zijn veilig. Laad de werkruimte opnieuw."
  ],
  "Reload workspace": [
    "Recargar espacio de trabajo",
    "Ricarica l’area di lavoro",
    "Recharger l’espace de travail",
    "Arbeitsbereich neu laden",
    "Przeładuj obszar roboczy",
    "Genindlæs arbejdsområdet",
    "Werkruimte opnieuw laden"
  ],
  "Good morning": [
    "Buenos días",
    "Buongiorno",
    "Bonjour",
    "Guten Morgen",
    "Dzień dobry",
    "Godmorgen",
    "Goedemorgen"
  ],
  "Good afternoon": [
    "Buenas tardes",
    "Buon pomeriggio",
    "Bonjour",
    "Guten Tag",
    "Dzień dobry",
    "God eftermiddag",
    "Goedemiddag"
  ],
  "Good evening": [
    "Buenas noches",
    "Buonasera",
    "Bonsoir",
    "Guten Abend",
    "Dobry wieczór",
    "Godaften",
    "Goedenavond"
  ],
  "Next": [
    "Siguiente",
    "Prossimo",
    "Suivant",
    "Nächster Einsatz",
    "Następna",
    "Næste",
    "Volgende"
  ],
  "Upcoming": [
    "Próxima",
    "In programma",
    "À venir",
    "Bevorstehend",
    "Nadchodząca",
    "Kommende",
    "Gepland"
  ],
  "In progress": [
    "En curso",
    "In corso",
    "En cours",
    "Läuft",
    "W toku",
    "I gang",
    "Bezig"
  ],
  "Completed": [
    "Completado",
    "Completato",
    "Terminé",
    "Abgeschlossen",
    "Zakończono",
    "Fuldført",
    "Voltooid"
  ],
  "Address not provided": [
    "Dirección no indicada",
    "Indirizzo non fornito",
    "Adresse non renseignée",
    "Keine Adresse angegeben",
    "Nie podano adresu",
    "Ingen adresse angivet",
    "Geen adres opgegeven"
  ],
  "Cleaner": [
    "Personal de limpieza",
    "Addetto alle pulizie",
    "Agent d’entretien",
    "Reinigungskraft",
    "Pracownik sprzątający",
    "Rengøringsmedarbejder",
    "Schoonmaker"
  ],
  "Issue type": [
    "Tipo de problema",
    "Tipo di problema",
    "Type de problème",
    "Art des Problems",
    "Typ problemu",
    "Problemtype",
    "Type probleem"
  ],
  "Incident type": [
    "Tipo de incidente",
    "Tipo di incidente",
    "Type d’incident",
    "Art des Vorfalls",
    "Rodzaj incydentu",
    "Hændelsestype",
    "Type incident"
  ],
  "Notes (optional)": [
    "Notas (opcional)",
    "Note (facoltative)",
    "Notes (facultatives)",
    "Notizen (optional)",
    "Uwagi (opcjonalnie)",
    "Noter (valgfrit)",
    "Notities (optioneel)"
  ],
  "Send alert to manager": [
    "Enviar aviso al responsable",
    "Invia un avviso al responsabile",
    "Envoyer l’alerte au responsable",
    "Meldung an die Leitung senden",
    "Wyślij alert do kierownika",
    "Send besked til leder",
    "Waarschuwing naar leidinggevende sturen"
  ],
  "Send to Manager": [
    "Enviar al responsable",
    "Invia al responsabile",
    "Envoyer au responsable",
    "An die Leitung senden",
    "Wyślij do kierownika",
    "Send til leder",
    "Naar leidinggevende sturen"
  ],
  "Describe what happened": [
    "Describe lo ocurrido",
    "Descrivi cosa è successo",
    "Décrivez ce qui s’est passé",
    "Beschreibe, was passiert ist",
    "Opisz, co się stało",
    "Beskriv, hvad der skete",
    "Beschrijf wat er is gebeurd"
  ],
  "Description": [
    "Descripción",
    "Descrizione",
    "Description",
    "Beschreibung",
    "Opis",
    "Beskrivelse",
    "Beschrijving"
  ],
  "Hide support": [
    "Ocultar ayuda",
    "Nascondi assistenza",
    "Masquer l’assistance",
    "Support ausblenden",
    "Ukryj pomoc",
    "Skjul support",
    "Ondersteuning verbergen"
  ],
  "Copy email": [
    "Copiar correo electrónico",
    "Copia e-mail",
    "Copier l’e-mail",
    "E-Mail kopieren",
    "Kopiuj adres e-mail",
    "Kopiér e-mail",
    "E-mailadres kopiëren"
  ],
  "Manager": [
    "Responsable",
    "Responsabile",
    "Responsable",
    "Leitung",
    "Kierownik",
    "Leder",
    "Leidinggevende"
  ],
  "You": [
    "Tú",
    "Tu",
    "Vous",
    "Du",
    "Ty",
    "Dig",
    "Jij"
  ],
  "Help & support": [
    "Ayuda y soporte",
    "Aiuto e assistenza",
    "Aide et assistance",
    "Hilfe und Support",
    "Pomoc i wsparcie",
    "Hjælp og support",
    "Hulp en ondersteuning"
  ],
  "Contact support": [
    "Contactar con soporte",
    "Contatta l’assistenza",
    "Contacter l’assistance",
    "Support kontaktieren",
    "Skontaktuj się z pomocą",
    "Kontakt support",
    "Neem contact op met ondersteuning"
  ],
  "Email copied.": [
    "Correo electrónico copiado.",
    "E-mail copiata.",
    "Adresse e-mail copiée.",
    "E-Mail kopiert.",
    "Skopiowano adres e-mail.",
    "E-mail kopieret.",
    "E-mailadres gekopieerd."
  ],
  "Copy the email address manually.": [
    "Copia manualmente la dirección de correo.",
    "Copia manualmente l’indirizzo e-mail.",
    "Copiez l’adresse e-mail manuellement.",
    "Kopiere die E-Mail-Adresse manuell.",
    "Skopiuj adres e-mail ręcznie.",
    "Kopiér e-mailadressen manuelt.",
    "Kopieer het e-mailadres handmatig."
  ],
  "Not provided": [
    "No indicado",
    "Non fornito",
    "Non renseigné",
    "Nicht angegeben",
    "Nie podano",
    "Ikke angivet",
    "Niet opgegeven"
  ],
  "Ask your manager": [
    "Pregunta a tu responsable",
    "Chiedi al tuo responsabile",
    "Demandez à votre responsable",
    "Frag deine Leitung",
    "Zapytaj kierownika",
    "Spørg din leder",
    "Vraag je leidinggevende"
  ],
  "No instructions recorded": [
    "No hay instrucciones registradas",
    "Nessuna istruzione registrata",
    "Aucune instruction enregistrée",
    "Keine Anweisungen hinterlegt",
    "Brak zapisanych instrukcji",
    "Ingen instruktioner registreret",
    "Geen instructies vastgelegd"
  ],
  "Distance unavailable": [
    "Distancia no disponible",
    "Distanza non disponibile",
    "Distance indisponible",
    "Entfernung nicht verfügbar",
    "Odległość niedostępna",
    "Afstand ikke tilgængelig",
    "Afstand niet beschikbaar"
  ],
  "Task": [
    "Tarea",
    "Attività",
    "Tâche",
    "Aufgabe",
    "Zadanie",
    "Opgave",
    "Taak"
  ],
  "Job": [
    "Trabajo",
    "Intervento",
    "Intervention",
    "Einsatz",
    "Zadanie",
    "Opgave",
    "Opdracht"
  ],
  "Before/After": [
    "Antes/Después",
    "Prima/Dopo",
    "Avant/Après",
    "Vorher/Nachher",
    "Przed/Po",
    "Før/Efter",
    "Voor/Na"
  ],
  "Complete all {count} tasks to check-out": [
    "Completa las {count} tareas para registrar la salida",
    "Completa tutte le {count} attività prima di uscire",
    "Terminez les {count} tâches pour pointer le départ",
    "Schließe alle {count} Aufgaben ab, um auszuchecken",
    "Wykonaj wszystkie zadania ({count}), aby zarejestrować wyjście",
    "Fuldfør alle {count} opgaver for at tjekke ud",
    "Rond alle {count} taken af om uit te checken"
  ],
  "Attendance and checklist changes are not available for this visit.": [
    "No se puede modificar la asistencia ni la lista de tareas de esta visita.",
    "Non è possibile modificare la presenza o la lista di controllo per questa visita.",
    "La présence et la liste de contrôle ne peuvent pas être modifiées pour cette visite.",
    "Bei diesem Einsatz lassen sich Anwesenheit und Checkliste nicht ändern.",
    "Nie można zmienić obecności ani listy kontrolnej dla tej wizyty.",
    "Fremmøde og tjekliste kan ikke ændres for dette besøg.",
    "Aanwezigheid en checklist kunnen voor dit bezoek niet worden gewijzigd."
  ],
  "{count} visits": [
    "Visitas: {count}",
    "Visite: {count}",
    "Visites : {count}",
    "Einsätze: {count}",
    "Wizyty: {count}",
    "Besøg: {count}",
    "Bezoeken: {count}"
  ],
  "Complete your first visit to see hours here. GPS tracked.": [
    "Completa tu primera visita para ver aquí tus horas. Se registran por GPS.",
    "Completa la prima visita per vedere qui le ore. Il rilevamento avviene via GPS.",
    "Terminez votre première visite pour voir les heures ici. Le suivi se fait par GPS.",
    "Schließe deinen ersten Einsatz ab, um hier GPS-erfasste Stunden zu sehen.",
    "Zakończ pierwszą wizytę, aby zobaczyć tutaj godziny rejestrowane przez GPS.",
    "Afslut dit første besøg for at se GPS-registrerede timer her.",
    "Rond je eerste bezoek af om hier je GPS-geregistreerde uren te zien."
  ],
  "GPS will be requested when you confirm. Check-in requires GPS within 200 metres, or a registered site NFC/QR tag.": [
    "Al confirmar se solicitará tu ubicación GPS. Para fichar debes estar a menos de 200 metros o usar una etiqueta NFC/QR registrada del centro.",
    "Alla conferma verrà richiesta la posizione GPS. Per registrare l’entrata devi essere entro 200 metri o usare un tag NFC/QR registrato per il sito.",
    "La position GPS sera demandée à la confirmation. Le pointage nécessite un GPS à moins de 200 mètres ou un badge NFC/QR enregistré pour le site.",
    "Beim Bestätigen wird dein GPS-Standort abgefragt. Zum Einchecken musst du innerhalb von 200 Metern sein oder ein registriertes NFC-/QR-Tag verwenden.",
    "Po potwierdzeniu aplikacja poprosi o GPS. Rozpoczęcie wymaga odległości do 200 metrów lub zarejestrowanego znacznika NFC/QR obiektu.",
    "Din GPS-position anmodes, når du bekræfter. Indtjekning kræver GPS inden for 200 meter eller et registreret NFC-/QR-mærke.",
    "Bij bevestiging vragen we je GPS-locatie op. Inchecken vereist GPS binnen 200 meter of een geregistreerde NFC-/QR-tag van de locatie."
  ],
  "Discard pending changes": [
    "Descartar cambios pendientes",
    "Scarta modifiche in sospeso",
    "Ignorer les modifications en attente",
    "Ausstehende Änderungen verwerfen",
    "Odrzuć oczekujące zmiany",
    "Kassér afventende ændringer",
    "Wijzigingen in afwachting verwerpen"
  ],
  "Discard unsynced checklist changes on this device?": [
    "¿Descartar los cambios de la lista de tareas que no se han sincronizado en este dispositivo?",
    "Scartare le modifiche non sincronizzate della lista di controllo su questo dispositivo?",
    "Ignorer les modifications non synchronisées de la liste de contrôle sur cet appareil ?",
    "Nicht synchronisierte Änderungen der Checkliste auf diesem Gerät verwerfen?",
    "Odrzucić niezsynchronizowane zmiany listy kontrolnej na tym urządzeniu?",
    "Kassér tjeklisteændringer på denne enhed, der ikke er synkroniseret?",
    "Niet-gesynchroniseerde wijzigingen van de checklist op dit apparaat verwerpen?"
  ],
  "Client absent": [
    "Cliente ausente",
    "Cliente assente",
    "Client absent",
    "Kunde nicht anwesend",
    "Nieobecny klient",
    "Kunde ikke til stede",
    "Klant afwezig"
  ],
  "Problem at site": [
    "Problema en el centro",
    "Problema sul posto",
    "Problème sur le site",
    "Problem vor Ort",
    "Problem w obiekcie",
    "Problem på stedet",
    "Probleem op locatie"
  ],
  "Missing materials": [
    "Faltan materiales",
    "Materiali mancanti",
    "Matériel manquant",
    "Fehlendes Material",
    "Brak materiałów",
    "Manglende materialer",
    "Ontbrekende materialen"
  ],
  "Accident": [
    "Accidente",
    "Incidente",
    "Accident",
    "Unfall",
    "Wypadek",
    "Ulykke",
    "Ongeval"
  ],
  "Damage": [
    "Daños",
    "Danni",
    "Dommages",
    "Schaden",
    "Szkoda",
    "Skade",
    "Schade"
  ],
  "Complaint": [
    "Queja",
    "Reclamo",
    "Réclamation",
    "Beschwerde",
    "Skarga",
    "Klage",
    "Klacht"
  ],
  "Other": [
    "Otro",
    "Altro",
    "Autre",
    "Sonstiges",
    "Inne",
    "Andet",
    "Anders"
  ],
  "Alert sent to your manager.": [
    "Aviso enviado a tu responsable.",
    "Avviso inviato al tuo responsabile.",
    "Alerte envoyée à votre responsable.",
    "Meldung an deine Leitung gesendet.",
    "Alert wysłano do kierownika.",
    "Besked sendt til din leder.",
    "Waarschuwing verzonden naar je leidinggevende."
  ]
};

export function chooseCleanerMarket(preference, languages = []) {
  if (Object.hasOwn(markets, preference)) return preference;
  for (const language of languages) {
    try {
      const locale = new Intl.Locale(language);
      if (Object.hasOwn(markets, locale.region)) return locale.region;
      if (Object.hasOwn(baseMarket, locale.language)) return baseMarket[locale.language];
    } catch { /* Malformed locale: try next preference. */ }
  }
  return "GB";
}

const browserLocales = () => globalThis.navigator?.languages || [globalThis.navigator?.language].filter(Boolean);
export function readCleanerMarket() {
  let saved;
  try { saved = globalThis.localStorage?.getItem(CLEANER_MARKET_KEY); } catch { /* Offline/restricted storage. */ }
  return chooseCleanerMarket(saved, browserLocales());
}
let market = readCleanerMarket();

export function useCleanerMarket(react) {
  const [, renderMarket] = react.useState(market);
  react.useEffect(() => {
    const refresh = () => {
      market = readCleanerMarket();
      document.documentElement.lang = cleanerLocale();
      renderMarket(market);
    };
    const onStorage = event => { if (!event.key || event.key === CLEANER_MARKET_KEY) refresh(); };
    window.addEventListener("storage", onStorage);
    document.documentElement.lang = cleanerLocale();
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return [market, value => {
    if (!Object.hasOwn(markets, value)) return;
    market = value;
    try { localStorage.setItem(CLEANER_MARKET_KEY, value); } catch { /* Keep this session usable. */ }
    document.documentElement.lang = cleanerLocale();
    renderMarket(market);
  }];
}
export function cleanerLocale() { return markets[market]?.locale || "en-GB"; }

export function translateCleaner(source, values = {}, selectedMarket = market) {
  if (typeof source !== "string") return source;
  const language = (markets[selectedMarket]?.locale || "en-GB").split("-")[0];
  const translation = Object.hasOwn(phrases, source) ? phrases[source][columns[language]] : undefined;
  return (translation || source).replace(/\{(\w+)\}/g,
    (raw, key) => Object.hasOwn(values, key) ? String(values[key]) : raw);
}
const statusCopy = {NEXT:"Next", UPCOMING:"Upcoming", IN_PROGRESS:"In progress", COMPLETED:"Completed"};
export const cleanerJobStatus = (code, englishOriginal = code) =>
  cleanerLocale().startsWith("en-") ? englishOriginal : translateCleaner(statusCopy[code] || englishOriginal);
export function displayCleanerDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || cleanerLocale() === "en-GB") return day;
  const value = new Date(day + "T12:00:00Z");
  return Number.isFinite(value.getTime())
    ? new Intl.DateTimeFormat(cleanerLocale(), {timeZone:"Europe/London", dateStyle:"medium"}).format(value)
    : day;
}
