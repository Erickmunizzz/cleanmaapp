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
  ["Page not found","Página no encontrada","Pagina non trovata","Page introuvable","Seite nicht gefunden","Nie znaleziono strony","Siden blev ikke fundet","Pagina niet gevonden"]] as const;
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
