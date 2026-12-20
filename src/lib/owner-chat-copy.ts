// Fixed interface text only. Never translate people’s names or chat contents.
import { translateOwner } from "@/lib/owner-messages";

const columns = { es: 0, it: 1, fr: 2, de: 3, pl: 4, da: 5, nl: 6 } as const;
const messages: Readonly<Record<string, readonly string[]>> = {
  "Messages": ["Mensajes", "Messaggi", "Messages", "Nachrichten", "Wiadomości", "Beskeder", "Berichten"],
  "Staff messages": ["Mensajes del personal", "Messaggi del personale", "Messages du personnel", "Nachrichten der Mitarbeitenden", "Wiadomości personelu", "Personalebeskeder", "Personeelsberichten"],
  "Messages are delivered in the cleaner app.": ["Los mensajes llegan a la aplicación del personal de limpieza.", "I messaggi vengono recapitati nell’app degli addetti alle pulizie.", "Les messages sont transmis dans l’application du personnel de nettoyage.", "Nachrichten werden in der App für Reinigungskräfte zugestellt.", "Wiadomości trafiają do aplikacji personelu sprzątającego.", "Beskeder leveres i appen til rengøringspersonalet.", "Berichten worden bezorgd in de app voor schoonmakers."],
  "Cleaner": ["Personal de limpieza", "Addetto alle pulizie", "Personnel de nettoyage", "Reinigungskraft", "Pracownik sprzątający", "Rengøringsmedarbejder", "Schoonmaker"],
  "Loading messages…": ["Cargando mensajes…", "Caricamento dei messaggi…", "Chargement des messages…", "Nachrichten werden geladen…", "Wczytywanie wiadomości…", "Indlæser beskeder…", "Berichten worden geladen…"],
  "Loading staff…": ["Cargando personal…", "Caricamento del personale…", "Chargement du personnel…", "Mitarbeitende werden geladen…", "Wczytywanie personelu…", "Indlæser personale…", "Medewerkers worden geladen…"],
  "Staff unavailable": ["Personal no disponible", "Personale non disponibile", "Personnel indisponible", "Mitarbeitende nicht verfügbar", "Personel niedostępny", "Personale ikke tilgængeligt", "Medewerkers niet beschikbaar"],
  "No linked cleaner accounts": ["No hay cuentas de limpieza vinculadas", "Nessun account addetto collegato", "Aucun compte de personnel de nettoyage associé", "Keine verknüpften Konten für Reinigungskräfte", "Brak połączonych kont personelu sprzątającego", "Ingen tilknyttede konti til rengøringspersonale", "Geen gekoppelde accounts voor schoonmakers"],
  "No active staff account is linked to a cleaner profile yet.": ["Todavía no hay ninguna cuenta de personal activa vinculada a un perfil de limpieza.", "Nessun account attivo del personale è ancora collegato a un profilo addetto alle pulizie.", "Aucun compte actif n’est encore associé à un profil de personnel de nettoyage.", "Noch kein aktives Mitarbeiterkonto ist mit einem Profil für Reinigungskräfte verknüpft.", "Żadne aktywne konto pracownika nie jest jeszcze powiązane z profilem personelu sprzątającego.", "Ingen aktiv medarbejderkonto er endnu knyttet til en rengøringsprofil.", "Er is nog geen actief personeelsaccount gekoppeld aan een schoonmakersprofiel."],
  "Conversation with {name}": ["Conversación con {name}", "Conversazione con {name}", "Conversation avec {name}", "Unterhaltung mit {name}", "Rozmowa z: {name}", "Samtale med {name}", "Gesprek met {name}"],
  "Conversation": ["Conversación", "Conversazione", "Conversation", "Unterhaltung", "Rozmowa", "Samtale", "Gesprek"],
  "Select a cleaner to view messages.": ["Selecciona una persona del equipo de limpieza para ver sus mensajes.", "Seleziona un addetto alle pulizie per visualizzare i messaggi.", "Sélectionnez une personne pour consulter ses messages.", "Wähle eine Reinigungskraft aus, um Nachrichten zu sehen.", "Wybierz pracownika sprzątającego, aby wyświetlić wiadomości.", "Vælg en rengøringsmedarbejder for at se beskeder.", "Selecteer een schoonmaker om berichten te bekijken."],
  "No conversation selected.": ["No hay ninguna conversación seleccionada.", "Nessuna conversazione selezionata.", "Aucune conversation sélectionnée.", "Keine Unterhaltung ausgewählt.", "Nie wybrano rozmowy.", "Ingen samtale valgt.", "Geen gesprek geselecteerd."],
  "Loading conversation…": ["Cargando la conversación…", "Caricamento della conversazione…", "Chargement de la conversation…", "Unterhaltung wird geladen…", "Wczytywanie rozmowy…", "Indlæser samtalen…", "Gesprek wordt geladen…"],
  "No messages yet. Start the conversation.": ["Aún no hay mensajes. Empieza la conversación.", "Non ci sono ancora messaggi. Inizia la conversazione.", "Pas encore de messages. Lancez la conversation.", "Noch keine Nachrichten. Beginne die Unterhaltung.", "Nie ma jeszcze wiadomości. Rozpocznij rozmowę.", "Endnu ingen beskeder. Start samtalen.", "Nog geen berichten. Start het gesprek."],
  "Write a message to {name}…": ["Escribe un mensaje a {name}…", "Scrivi un messaggio a {name}…", "Écrire un message à {name}…", "Nachricht an {name} schreiben…", "Napisz wiadomość do: {name}…", "Skriv en besked til {name}…", "Schrijf een bericht aan {name}…"],
  "Write a message…": ["Escribe un mensaje…", "Scrivi un messaggio…", "Écrire un message…", "Nachricht schreiben…", "Napisz wiadomość…", "Skriv en besked…", "Schrijf een bericht…"],
  "Couldn't load owner workspace: {detail}": ["No se ha podido cargar el espacio de la empresa: {detail}", "Impossibile caricare l’area di lavoro aziendale: {detail}", "Impossible de charger l’espace de travail de l’entreprise : {detail}", "Der Unternehmensarbeitsbereich konnte nicht geladen werden: {detail}", "Nie udało się wczytać obszaru roboczego właściciela: {detail}", "Virksomhedens arbejdsområde kunne ikke indlæses: {detail}", "De bedrijfswerkomgeving kon niet worden geladen: {detail}"],
  "Couldn't load staff: {detail}": ["No se ha podido cargar el personal: {detail}", "Impossibile caricare il personale: {detail}", "Impossible de charger le personnel : {detail}", "Die Mitarbeitenden konnten nicht geladen werden: {detail}", "Nie udało się wczytać personelu: {detail}", "Personalet kunne ikke indlæses: {detail}", "Medewerkers konden niet worden geladen: {detail}"],
  "Couldn't load messages: {detail}": ["No se han podido cargar los mensajes: {detail}", "Impossibile caricare i messaggi: {detail}", "Impossible de charger les messages : {detail}", "Die Nachrichten konnten nicht geladen werden: {detail}", "Nie udało się wczytać wiadomości: {detail}", "Beskederne kunne ikke indlæses: {detail}", "Berichten konden niet worden geladen: {detail}"],
  "Owner session is unavailable.": ["La sesión de la empresa no está disponible.", "La sessione aziendale non è disponibile.", "La session de l’entreprise est indisponible.", "Die Unternehmenssitzung ist nicht verfügbar.", "Sesja właściciela jest niedostępna.", "Virksomhedens session er ikke tilgængelig.", "De bedrijfssessie is niet beschikbaar."],
  "Message sent": ["Mensaje enviado", "Messaggio inviato", "Message envoyé", "Nachricht gesendet", "Wiadomość wysłana", "Besked sendt", "Bericht verzonden"],
  "Message": ["Mensaje", "Messaggio", "Message", "Nachricht", "Wiadomość", "Besked", "Bericht"],
  "Send": ["Enviar", "Invia", "Envoyer", "Senden", "Wyślij", "Send", "Versturen"],
};

type Values = Readonly<Partial<Record<string, string | number>>>;
export function translateOwnerChat(locale: string, source: string, values: Values = {}) {
  if (!Object.hasOwn(messages, source)) return translateOwner(locale, source, values);
  const language = locale.split("-")[0] ?? "en";
  const index = Object.hasOwn(columns, language) ? columns[language as keyof typeof columns] : undefined;
  const result = index === undefined ? source : messages[source]?.[index] ?? source;
  const copy = locale === "de-CH" ? result.replaceAll("ß", "ss") : result;
  return copy.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key] ?? match) : match);
}
