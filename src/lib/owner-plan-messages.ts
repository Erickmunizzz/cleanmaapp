// Interface only; these strings are never used as Stripe identifiers, prices or state.
const localeColumns = {es:0,it:1,fr:2,de:3,pl:4,da:5,nl:6} as const;
const phrases: Record<string, string[]> = {
  "Plans": [
    "Planes",
    "Piani",
    "Offres",
    "Tarife",
    "Plany",
    "Abonnementer",
    "Abonnementen"
  ],
  "Your CleanMa subscription": [
    "Tu suscripción a CleanMa",
    "Il tuo abbonamento a CleanMa",
    "Votre abonnement CleanMa",
    "Ihr CleanMa-Abonnement",
    "Twoja subskrypcja CleanMa",
    "Dit CleanMa-abonnement",
    "Je CleanMa-abonnement"
  ],
  "Choose a plan for the next stage of your cleaning business.": [
    "Elige un plan para la siguiente etapa de tu negocio de limpieza.",
    "Scegli un piano per la prossima fase della tua impresa di pulizie.",
    "Choisissez une offre adaptée à la prochaine étape de votre entreprise de nettoyage.",
    "Wählen Sie einen Tarif für den nächsten Schritt Ihres Reinigungsunternehmens.",
    "Wybierz plan na kolejny etap rozwoju firmy sprzątającej.",
    "Vælg et abonnement til næste skridt for din rengøringsvirksomhed.",
    "Kies een abonnement voor de volgende stap van je schoonmaakbedrijf."
  ],
  "Monthly": [
    "Mensual",
    "Mensile",
    "Mensuel",
    "Monatlich",
    "Miesięcznie",
    "Månedligt",
    "Maandelijks"
  ],
  "Annual": [
    "Anual",
    "Annuale",
    "Annuel",
    "Jährlich",
    "Rocznie",
    "Årligt",
    "Jaarlijks"
  ],
  "month": [
    "mes",
    "mese",
    "mois",
    "Monat",
    "miesiąc",
    "måned",
    "maand"
  ],
  "year": [
    "año",
    "anno",
    "an",
    "Jahr",
    "rok",
    "år",
    "jaar"
  ],
  "Most popular": [
    "Más popular",
    "Più popolare",
    "Le plus populaire",
    "Am beliebtesten",
    "Najpopularniejszy",
    "Mest populær",
    "Populairst"
  ],
  "Your selected plan": [
    "Tu plan seleccionado",
    "Il piano selezionato",
    "Votre offre sélectionnée",
    "Ihr gewählter Tarif",
    "Wybrany plan",
    "Dit valgte abonnement",
    "Je gekozen abonnement"
  ],
  "Save {amount}": [
    "Ahorra {amount}",
    "Risparmia {amount}",
    "Économisez {amount}",
    "{amount} sparen",
    "Oszczędzasz {amount}",
    "Spar {amount}",
    "Bespaar {amount}"
  ],
  "Opening Stripe…": [
    "Abriendo Stripe…",
    "Apertura di Stripe…",
    "Ouverture de Stripe…",
    "Stripe wird geöffnet…",
    "Otwieranie Stripe…",
    "Åbner Stripe…",
    "Stripe openen…"
  ],
  "Manage billing": [
    "Gestionar la facturación",
    "Gestisci la fatturazione",
    "Gérer la facturation",
    "Abrechnung verwalten",
    "Zarządzaj rozliczeniami",
    "Administrer fakturering",
    "Facturering beheren"
  ],
  "Choose plan": [
    "Elegir plan",
    "Scegli piano",
    "Choisir l’offre",
    "Tarif wählen",
    "Wybierz plan",
    "Vælg abonnement",
    "Kies abonnement"
  ],
  "Check again": [
    "Volver a comprobar",
    "Controlla di nuovo",
    "Vérifier à nouveau",
    "Erneut prüfen",
    "Sprawdź ponownie",
    "Tjek igen",
    "Opnieuw controleren"
  ],
  "Return to dashboard": [
    "Volver al panel",
    "Torna al pannello",
    "Retour au tableau de bord",
    "Zurück zur Übersicht",
    "Wróć do panelu",
    "Tilbage til oversigten",
    "Terug naar het dashboard"
  ],
  "* Automated operational emails are not yet available.": [
    "* Los correos operativos automáticos aún no están disponibles.",
    "* Le email operative automatiche non sono ancora disponibili.",
    "* Les e-mails opérationnels automatisés ne sont pas encore disponibles.",
    "* Automatische E-Mails für den Betrieb sind noch nicht verfügbar.",
    "* Automatyczne wiadomości operacyjne nie są jeszcze dostępne.",
    "* Automatiske driftsmails er endnu ikke tilgængelige.",
    "* Automatische operationele e-mails zijn nog niet beschikbaar."
  ],
  "Existing Stripe subscriptions are managed in the Stripe billing portal.": [
    "Las suscripciones de Stripe existentes se gestionan en su portal de facturación.",
    "Gli abbonamenti Stripe esistenti si gestiscono nel portale di fatturazione Stripe.",
    "Les abonnements Stripe existants se gèrent dans le portail de facturation Stripe.",
    "Bestehende Stripe-Abonnements werden im Stripe-Abrechnungsportal verwaltet.",
    "Istniejącymi subskrypcjami Stripe zarządza się w portalu rozliczeniowym Stripe.",
    "Eksisterende Stripe-abonnementer administreres i Stripes faktureringsportal.",
    "Bestaande Stripe-abonnementen beheer je in het factureringsportaal van Stripe."
  ],
  "Automated email notifications & history*": [
    "Notificaciones automáticas por correo e historial*",
    "Notifiche email automatiche e cronologia*",
    "Notifications automatiques par e-mail et historique*",
    "Automatische E-Mail-Benachrichtigungen und Verlauf*",
    "Automatyczne powiadomienia e-mail i historia*",
    "Automatiske mailnotifikationer og historik*",
    "Automatische e-mailmeldingen en geschiedenis*"
  ],
  "Payments via QR code with Stripe Connect": [
    "Pagos mediante código QR con Stripe Connect",
    "Pagamenti tramite codice QR con Stripe Connect",
    "Paiements par QR code avec Stripe Connect",
    "Zahlungen per QR-Code mit Stripe Connect",
    "Płatności kodem QR przez Stripe Connect",
    "Betalinger via QR-kode med Stripe Connect",
    "Betalingen via QR-code met Stripe Connect"
  ],
  "Payment has not been confirmed yet. Check again before starting another payment.": [
    "El pago aún no se ha confirmado. Compruébalo de nuevo antes de iniciar otro pago.",
    "Il pagamento non è ancora confermato. Controlla prima di avviarne un altro.",
    "Le paiement n’est pas encore confirmé. Vérifiez de nouveau avant de lancer un autre paiement.",
    "Die Zahlung wurde noch nicht bestätigt. Prüfen Sie den Status, bevor Sie erneut bezahlen.",
    "Płatność nie została jeszcze potwierdzona. Sprawdź ponownie przed rozpoczęciem kolejnej płatności.",
    "Betalingen er endnu ikke bekræftet. Tjek igen, før du starter en ny betaling.",
    "De betaling is nog niet bevestigd. Controleer dit voordat je opnieuw betaalt."
  ],
  "Could not check Stripe payment status. Please try again.": [
    "No se pudo consultar el estado del pago en Stripe. Vuelve a intentarlo.",
    "Non è stato possibile verificare lo stato del pagamento su Stripe. Riprova.",
    "Impossible de vérifier le paiement dans Stripe. Réessayez.",
    "Der Zahlungsstatus konnte in Stripe nicht geprüft werden. Versuchen Sie es erneut.",
    "Nie udało się sprawdzić statusu płatności w Stripe. Spróbuj ponownie.",
    "Kunne ikke tjekke betalingsstatus i Stripe. Prøv igen.",
    "De betaalstatus in Stripe kon niet worden gecontroleerd. Probeer het opnieuw."
  ],
  "Your owner workspace is not ready. Verify your email and try again.": [
    "Tu espacio de gestión no está listo. Verifica tu correo e inténtalo de nuevo.",
    "L’area di gestione non è pronta. Verifica la tua email e riprova.",
    "Votre espace de gestion n’est pas prêt. Vérifiez votre adresse e-mail et réessayez.",
    "Ihr Verwaltungsbereich ist noch nicht bereit. Bestätigen Sie Ihre E-Mail-Adresse und versuchen Sie es erneut.",
    "Panel właściciela nie jest jeszcze gotowy. Potwierdź adres e-mail i spróbuj ponownie.",
    "Dit administrationsområde er ikke klar. Bekræft din mailadresse, og prøv igen.",
    "Je beheeromgeving is nog niet klaar. Verifieer je e-mailadres en probeer het opnieuw."
  ],
  "Could not verify workspace access. Please try again.": [
    "No se pudo comprobar el acceso al espacio de trabajo. Vuelve a intentarlo.",
    "Non è stato possibile verificare l’accesso all’area di lavoro. Riprova.",
    "Impossible de vérifier l’accès à l’espace de travail. Réessayez.",
    "Der Zugriff auf den Arbeitsbereich konnte nicht überprüft werden. Versuchen Sie es erneut.",
    "Nie udało się sprawdzić dostępu do obszaru roboczego. Spróbuj ponownie.",
    "Kunne ikke bekræfte adgang til arbejdsområdet. Prøv igen.",
    "De toegang tot de werkruimte kon niet worden gecontroleerd. Probeer het opnieuw."
  ],
  "Could not verify your sign-in. Please try again.": [
    "No se pudo verificar el inicio de sesión. Vuelve a intentarlo.",
    "Non è stato possibile verificare l’accesso. Riprova.",
    "Impossible de vérifier votre connexion. Réessayez.",
    "Die Anmeldung konnte nicht überprüft werden. Versuchen Sie es erneut.",
    "Nie udało się zweryfikować logowania. Spróbuj ponownie.",
    "Kunne ikke bekræfte dit login. Prøv igen.",
    "Je aanmelding kon niet worden geverifieerd. Probeer het opnieuw."
  ],
  "Your paid CleanMa subscription is active. You can return to your dashboard.": [
    "Tu suscripción de pago a CleanMa está activa. Ya puedes volver al panel.",
    "Il tuo abbonamento a pagamento di CleanMa è attivo. Puoi tornare al pannello.",
    "Votre abonnement payant CleanMa est actif. Vous pouvez revenir au tableau de bord.",
    "Ihr kostenpflichtiges CleanMa-Abonnement ist aktiv. Sie können zur Übersicht zurückkehren.",
    "Twoja płatna subskrypcja CleanMa jest aktywna. Możesz wrócić do panelu.",
    "Dit betalte CleanMa-abonnement er aktivt. Du kan gå tilbage til oversigten.",
    "Je betaalde CleanMa-abonnement is actief. Je kunt terug naar het dashboard."
  ],
  "Waiting for payment confirmation from Stripe. A Checkout return does not confirm payment.": [
    "Estamos esperando la confirmación del pago de Stripe. Volver de la página de pago no confirma el pago.",
    "In attesa della conferma di pagamento da Stripe. Il ritorno dalla pagina di pagamento non conferma il pagamento.",
    "En attente de la confirmation de Stripe. Le retour depuis la page de paiement ne confirme pas le règlement.",
    "Wir warten auf die Zahlungsbestätigung von Stripe. Die Rückkehr von der Zahlungsseite bestätigt die Zahlung nicht.",
    "Czekamy na potwierdzenie płatności od Stripe. Powrót ze strony płatności nie oznacza jej potwierdzenia.",
    "Vi afventer betalingsbekræftelse fra Stripe. At vende tilbage fra betalingssiden bekræfter ikke betalingen.",
    "We wachten op betaalbevestiging van Stripe. Terugkeren vanaf de betaalpagina bevestigt de betaling niet."
  ],
  "Your payment is being confirmed. Check your access before starting another payment.": [
    "Se está confirmando tu pago. Comprueba tu acceso antes de iniciar otro pago.",
    "Il pagamento è in fase di conferma. Verifica l’accesso prima di avviarne un altro.",
    "Votre paiement est en cours de confirmation. Vérifiez votre accès avant de lancer un autre paiement.",
    "Ihre Zahlung wird bestätigt. Prüfen Sie Ihren Zugriff, bevor Sie erneut bezahlen.",
    "Trwa potwierdzanie płatności. Sprawdź dostęp przed rozpoczęciem kolejnej płatności.",
    "Din betaling er ved at blive bekræftet. Tjek din adgang, før du starter en ny betaling.",
    "Je betaling wordt bevestigd. Controleer je toegang voordat je opnieuw betaalt."
  ],
  "Checkout is updating. Please choose your plan again.": [
    "La página de pago se está actualizando. Vuelve a elegir tu plan.",
    "La pagina di pagamento si sta aggiornando. Scegli di nuovo il piano.",
    "La page de paiement se met à jour. Choisissez de nouveau votre offre.",
    "Die Zahlungsseite wird aktualisiert. Wählen Sie Ihren Tarif erneut.",
    "Strona płatności jest aktualizowana. Wybierz plan ponownie.",
    "Betalingssiden opdateres. Vælg dit abonnement igen.",
    "De betaalpagina wordt bijgewerkt. Kies je abonnement opnieuw."
  ],
  "A subscription already exists. Refresh this page and try again to manage it in Stripe.": [
    "Ya existe una suscripción. Actualiza la página e inténtalo de nuevo para gestionarla en Stripe.",
    "Esiste già un abbonamento. Aggiorna la pagina e riprova a gestirlo in Stripe.",
    "Un abonnement existe déjà. Actualisez la page et réessayez pour le gérer dans Stripe.",
    "Es besteht bereits ein Abonnement. Laden Sie die Seite neu und versuchen Sie erneut, es in Stripe zu verwalten.",
    "Subskrypcja już istnieje. Odśwież stronę i spróbuj zarządzać nią w Stripe.",
    "Der findes allerede et abonnement. Opdater siden, og prøv at administrere det i Stripe igen.",
    "Er bestaat al een abonnement. Vernieuw de pagina en probeer het opnieuw in Stripe te beheren."
  ],
  "Stripe billing is not configured correctly. Please contact CleanMa support.": [
    "La facturación de Stripe no está configurada correctamente. Contacta con el soporte de CleanMa.",
    "La fatturazione Stripe non è configurata correttamente. Contatta il supporto CleanMa.",
    "La facturation Stripe n’est pas correctement configurée. Contactez l’assistance CleanMa.",
    "Die Stripe-Abrechnung ist nicht korrekt eingerichtet. Wenden Sie sich an den CleanMa-Support.",
    "Rozliczenia Stripe nie są poprawnie skonfigurowane. Skontaktuj się z pomocą CleanMa.",
    "Stripe-faktureringen er ikke konfigureret korrekt. Kontakt CleanMa-support.",
    "Stripe-facturering is niet goed ingesteld. Neem contact op met CleanMa-support."
  ],
  "Checkout unavailable.": [
    "No se puede abrir la página de pago.",
    "Pagina di pagamento non disponibile.",
    "La page de paiement est indisponible.",
    "Die Zahlungsseite ist nicht verfügbar.",
    "Strona płatności jest niedostępna.",
    "Betalingssiden er ikke tilgængelig.",
    "De betaalpagina is niet beschikbaar."
  ],
  "Opening Stripe for {name}": [
    "Abriendo Stripe para {name}",
    "Apertura di Stripe per {name}",
    "Ouverture de Stripe pour {name}",
    "Stripe für {name} wird geöffnet",
    "Otwieranie Stripe dla {name}",
    "Åbner Stripe for {name}",
    "Stripe openen voor {name}"
  ],
  "Manage Stripe billing from {name} plan": [
    "Gestionar en Stripe la facturación del plan {name}",
    "Gestisci su Stripe la fatturazione del piano {name}",
    "Gérer la facturation Stripe de l’offre {name}",
    "Stripe-Abrechnung für den Tarif {name} verwalten",
    "Zarządzaj rozliczeniami planu {name} w Stripe",
    "Administrer Stripe-fakturering for {name}",
    "Stripe-facturering voor {name} beheren"
  ],
  "Choose {name} plan": [
    "Elegir el plan {name}",
    "Scegli il piano {name}",
    "Choisir l’offre {name}",
    "Tarif {name} wählen",
    "Wybierz plan {name}",
    "Vælg abonnementet {name}",
    "Kies abonnement {name}"
  ],
  "Could not verify your workspace. Please try again.": [
    "No se pudo comprobar el acceso al espacio de trabajo. Vuelve a intentarlo.",
    "Non è stato possibile verificare l’accesso all’area di lavoro. Riprova.",
    "Impossible de vérifier l’accès à l’espace de travail. Réessayez.",
    "Der Zugriff auf den Arbeitsbereich konnte nicht überprüft werden. Versuchen Sie es erneut.",
    "Nie udało się sprawdzić dostępu do obszaru roboczego. Spróbuj ponownie.",
    "Kunne ikke bekræfte adgang til arbejdsområdet. Prøv igen.",
    "De toegang tot de werkruimte kon niet worden gecontroleerd. Probeer het opnieuw."
  ],
  "For small cleaning businesses getting started.": [
    "Para pequeñas empresas de limpieza que están empezando.",
    "Per piccole imprese di pulizie che muovono i primi passi.",
    "Pour les petites entreprises de nettoyage qui se lancent.",
    "Für kleine Reinigungsunternehmen, die gerade beginnen.",
    "Dla małych firm sprzątających na początku działalności.",
    "Til mindre rengøringsvirksomheder, der er ved at komme i gang.",
    "Voor kleine schoonmaakbedrijven die net beginnen."
  ],
  "Up to 5 staff members": [
    "Hasta 5 empleados",
    "Fino a 5 addetti",
    "Jusqu’à 5 collaborateurs",
    "Bis zu 5 Mitarbeitende",
    "Do 5 pracowników",
    "Op til 5 medarbejdere",
    "Tot 5 medewerkers"
  ],
  "Smart job scheduling & calendar dispatch": [
    "Planificación inteligente y asignación de trabajos en el calendario",
    "Pianificazione intelligente e assegnazione degli interventi sul calendario",
    "Planification des missions et affectation dans le calendrier",
    "Intelligente Terminplanung und Auftragszuweisung im Kalender",
    "Inteligentne planowanie zleceń i przydzielanie ich w kalendarzu",
    "Intelligent planlægning og tildeling af opgaver i kalenderen",
    "Slim plannen en opdrachten toewijzen via de agenda"
  ],
  "Client & cleaner mobile apps (iOS & Android)": [
    "Aplicaciones móviles para clientes y personal de limpieza (iOS y Android)",
    "App mobili per clienti e addetti alle pulizie (iOS e Android)",
    "Applications mobiles pour les clients et les agents (iOS et Android)",
    "Mobile Apps für Kunden und Reinigungskräfte (iOS und Android)",
    "Aplikacje mobilne dla klientów i osób sprzątających (iOS i Android)",
    "Mobilapps til kunder og rengøringspersonale (iOS og Android)",
    "Mobiele apps voor klanten en schoonmakers (iOS en Android)"
  ],
  "Real-time GPS clock-in & check-out": [
    "Fichaje de entrada y salida por GPS en tiempo real",
    "Timbratura di entrata e uscita con GPS in tempo reale",
    "Pointage GPS en temps réel à l’arrivée et au départ",
    "GPS-Zeiterfassung in Echtzeit bei Ankunft und Abfahrt",
    "Rejestracja rozpoczęcia i zakończenia pracy z GPS w czasie rzeczywistym",
    "GPS-ind- og -udtjekning i realtid",
    "Realtime in- en uitchecken met gps"
  ],
  "Basic financial & hours reporting": [
    "Informes básicos de finanzas y horas",
    "Report di base su finanze e ore lavorate",
    "Rapports de base sur les finances et les heures travaillées",
    "Grundlegende Finanz- und Arbeitszeitberichte",
    "Podstawowe raporty finansowe i raporty czasu pracy",
    "Grundlæggende rapporter om økonomi og arbejdstimer",
    "Basisrapportages over financiën en werkuren"
  ],
  "For growing cleaning teams.": [
    "Para equipos de limpieza en crecimiento.",
    "Per squadre di pulizie in crescita.",
    "Pour les équipes de nettoyage en pleine croissance.",
    "Für wachsende Reinigungsteams.",
    "Dla rozwijających się zespołów sprzątających.",
    "Til rengøringsteam i vækst.",
    "Voor groeiende schoonmaakteams."
  ],
  "Up to 12 staff members": [
    "Hasta 12 empleados",
    "Fino a 12 addetti",
    "Jusqu’à 12 collaborateurs",
    "Bis zu 12 Mitarbeitende",
    "Do 12 pracowników",
    "Op til 12 medarbejdere",
    "Tot 12 medewerkers"
  ],
  "Everything in Starter, plus:": [
    "Todo lo de Starter, más:",
    "Tutto ciò che offre Starter, più:",
    "Tout ce qui est inclus dans Starter, avec en plus :",
    "Alles aus Starter, zusätzlich:",
    "Wszystko z planu Starter, a dodatkowo:",
    "Alt fra Starter, plus:",
    "Alles van Starter, plus:"
  ],
  "Live job issue reporting with photo proof": [
    "Comunicación de incidencias en tiempo real con pruebas fotográficas",
    "Segnalazione in tempo reale dei problemi sugli interventi con prove fotografiche",
    "Signalement des incidents en temps réel avec preuve photo",
    "Problemmeldungen in Echtzeit mit Fotonachweis",
    "Bieżące zgłaszanie problemów ze zdjęciami dokumentującymi zdarzenie",
    "Løbende indberetning af problemer med fotodokumentation",
    "Meld problemen tijdens opdrachten direct, met fotobewijs"
  ],
  "Smart inventory & cleaning materials tracker": [
    "Control inteligente de inventario y materiales de limpieza",
    "Controllo intelligente dell’inventario e dei materiali di pulizia",
    "Suivi des stocks et du matériel de nettoyage",
    "Intelligente Bestands- und Materialverwaltung",
    "Inteligentne zarządzanie zapasami i ewidencja środków czystości",
    "Intelligent lagerstyring og registrering af rengøringsmaterialer",
    "Slim beheer van voorraad en schoonmaakmaterialen"
  ],
  "Built-in team chat & time-off management": [
    "Chat del equipo y gestión de permisos integrados",
    "Chat di squadra e gestione delle assenze integrate",
    "Messagerie d’équipe et gestion des absences intégrées",
    "Integrierter Teamchat und Abwesenheitsverwaltung",
    "Wbudowany czat zespołowy i zarządzanie nieobecnościami",
    "Indbygget teamchat og håndtering af fravær",
    "Ingebouwde teamchat en verlofbeheer"
  ],
  "Priority support & faster sync times": [
    "Asistencia prioritaria y sincronización más rápida",
    "Assistenza prioritaria e sincronizzazione più rapida",
    "Assistance prioritaire et synchronisation plus rapide",
    "Bevorzugter Support und schnellere Synchronisierung",
    "Priorytetowa pomoc techniczna i szybsza synchronizacja",
    "Prioriteret support og hurtigere synkronisering",
    "Voorrang bij ondersteuning en sneller synchroniseren"
  ],
  "For teams managing multiple locations.": [
    "Para equipos que gestionan varias ubicaciones.",
    "Per squadre che gestiscono più sedi.",
    "Pour les équipes qui gèrent plusieurs sites.",
    "Für Teams, die mehrere Standorte betreuen.",
    "Dla zespołów zarządzających wieloma lokalizacjami.",
    "Til teams, der administrerer flere adresser.",
    "Voor teams die meerdere locaties beheren."
  ],
  "Up to 20 staff members": [
    "Hasta 20 empleados",
    "Fino a 20 addetti",
    "Jusqu’à 20 collaborateurs",
    "Bis zu 20 Mitarbeitende",
    "Do 20 pracowników",
    "Op til 20 medarbejdere",
    "Tot 20 medewerkers"
  ],
  "Everything in Starter & Growth, plus:": [
    "Todo lo de Starter y Growth, más:",
    "Tutto ciò che offrono Starter e Growth, più:",
    "Tout ce qui est inclus dans Starter et Growth, avec en plus :",
    "Alles aus Starter und Growth, zusätzlich:",
    "Wszystko z planów Starter i Growth, a dodatkowo:",
    "Alt fra Starter og Growth, plus:",
    "Alles van Starter en Growth, plus:"
  ],
  "Multi-location branch & team management": [
    "Gestión de sedes y equipos en varias ubicaciones",
    "Gestione multisede di filiali e squadre",
    "Gestion des sites, des agences et des équipes",
    "Standortübergreifende Niederlassungs- und Teamverwaltung",
    "Zarządzanie oddziałami i zespołami w wielu lokalizacjach",
    "Administration af afdelinger og teams på flere adresser",
    "Beheer van vestigingen en teams op meerdere locaties"
  ],
  "Advanced digital cleaning checklists & quality audits": [
    "Listas de comprobación digitales avanzadas y auditorías de calidad",
    "Checklist digitali avanzate per le pulizie e audit di qualità",
    "Listes de contrôle numériques avancées et audits qualité",
    "Erweiterte digitale Reinigungschecklisten und Qualitätsaudits",
    "Zaawansowane cyfrowe listy kontrolne sprzątania i audyty jakości",
    "Avancerede digitale rengøringstjeklister og kvalitetskontroller",
    "Geavanceerde digitale schoonmaakchecklists en kwaliteitscontroles"
  ],
  "Comprehensive revenue & payroll analytics": [
    "Análisis detallado de ingresos y nóminas",
    "Analisi approfondita di ricavi e buste paga",
    "Analyses détaillées du chiffre d’affaires et de la paie",
    "Umfassende Umsatz- und Lohnanalysen",
    "Kompleksowe analizy przychodów i wynagrodzeń",
    "Omfattende analyser af omsætning og lønudgifter",
    "Uitgebreide analyses van omzet en loonadministratie"
  ],
  "Custom workflow automations": [
    "Automatizaciones personalizadas de flujos de trabajo",
    "Automazioni personalizzate dei flussi di lavoro",
    "Automatisations personnalisées des processus",
    "Individuelle Automatisierung von Arbeitsabläufen",
    "Niestandardowe automatyzacje procesów",
    "Tilpasset automatisering af arbejdsgange",
    "Automatisering van werkprocessen op maat"
  ],
  "Dedicated VIP account manager": [
    "Responsable de cuenta VIP exclusivo",
    "Referente VIP dedicato",
    "Chargé de compte VIP dédié",
    "Persönliche VIP-Kundenbetreuung",
    "Dedykowany opiekun konta VIP",
    "Dedikeret VIP-kundeansvarlig",
    "Vaste VIP-accountmanager"
  ],
  "Billing period": [
    "Periodo de facturación",
    "Periodo di fatturazione",
    "Périodicité de facturation",
    "Abrechnungszeitraum",
    "Okres rozliczeniowy",
    "Faktureringsperiode",
    "Facturatieperiode"
  ]
};
export function translatePlanText(locale: string, text: string, fields: Readonly<Record<string,string>> = {}): string {
  const lang = locale.split("-")[0] as keyof typeof localeColumns;
  const column = Object.hasOwn(localeColumns,lang) ? localeColumns[lang] : undefined;
  const selected = column !== undefined && Object.hasOwn(phrases,text) ? phrases[text][column] : undefined;
  return (selected || text).replace(/\{(\w+)\}/g, (original, key) => Object.hasOwn(fields,key) ? fields[key] : original);
}
