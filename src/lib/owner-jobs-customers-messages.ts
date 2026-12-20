import { translateOwner } from "./owner-messages";

// Ordered like the established Owner catalogue: English, es, it, fr, de, pl, da, nl.
export const ownerJobCustomerMessages = [
  ["Loading owner workspace…","Cargando el espacio de trabajo…","Caricamento dell’area di lavoro…","Chargement de l’espace de travail…","Arbeitsbereich wird geladen…","Wczytywanie obszaru roboczego…","Indlæser arbejdsområde…","Werkruimte laden…"],
  ["Owner company is unavailable.","La empresa no está disponible.","L’azienda non è disponibile.","L’entreprise n’est pas disponible.","Das Unternehmen ist nicht verfügbar.","Firma jest niedostępna.","Virksomheden er ikke tilgængelig.","Het bedrijf is niet beschikbaar."],
  ["Owner workspace is unavailable.","El espacio de trabajo no está disponible.","L’area di lavoro non è disponibile.","L’espace de travail n’est pas disponible.","Der Arbeitsbereich ist nicht verfügbar.","Obszar roboczy jest niedostępny.","Arbejdsområdet er ikke tilgængeligt.","De werkruimte is niet beschikbaar."],
  ["Your workspace is unavailable.","Tu espacio de trabajo no está disponible.","La tua area di lavoro non è disponibile.","Votre espace de travail n’est pas disponible.","Dein Arbeitsbereich ist nicht verfügbar.","Twój obszar roboczy jest niedostępny.","Dit arbejdsområde er ikke tilgængeligt.","Je werkruimte is niet beschikbaar."],
  ["Live job schedule • updates automatically","Calendario de servicios • se actualiza automáticamente","Calendario degli interventi • aggiornato automaticamente","Planning des interventions • mise à jour automatique","Einsatzplan • wird automatisch aktualisiert","Harmonogram zleceń • aktualizuje się automatycznie","Opgaveplan • opdateres automatisk","Opdrachtenplanning • wordt automatisch bijgewerkt"],
  ["Add New Job","Añadir servicio","Aggiungi intervento","Ajouter une intervention","Einsatz hinzufügen","Dodaj zlecenie","Tilføj opgave","Opdracht toevoegen"],
  ["Cancelled jobs","Servicios cancelados","Interventi annullati","Interventions annulées","Stornierte Einsätze","Anulowane zlecenia","Aflyste opgaver","Geannuleerde opdrachten"],
  ["Show all jobs","Ver todos los servicios","Mostra tutti gli interventi","Afficher toutes les interventions","Alle Einsätze anzeigen","Pokaż wszystkie zlecenia","Vis alle opgaver","Alle opdrachten tonen"],
  ["Couldn't load jobs","No se pudieron cargar los servicios","Impossibile caricare gli interventi","Impossible de charger les interventions","Einsätze konnten nicht geladen werden","Nie można wczytać zleceń","Opgaverne kunne ikke indlæses","Opdrachten konden niet worden geladen"],
  ["Loading jobs…","Cargando servicios…","Caricamento degli interventi…","Chargement des interventions…","Einsätze werden geladen…","Wczytywanie zleceń…","Indlæser opgaver…","Opdrachten laden…"],
  ["No cancelled jobs.","No hay servicios cancelados.","Nessun intervento annullato.","Aucune intervention annulée.","Keine stornierten Einsätze.","Brak anulowanych zleceń.","Ingen aflyste opgaver.","Geen geannuleerde opdrachten."],
  ["No jobs scheduled yet. Add your first job.","Aún no hay servicios programados. Añade el primero.","Nessun intervento in programma. Aggiungi il primo.","Aucune intervention planifiée. Ajoutez la première.","Noch keine Einsätze geplant. Füge den ersten hinzu.","Brak zaplanowanych zleceń. Dodaj pierwsze.","Ingen planlagte opgaver endnu. Tilføj den første.","Nog geen opdrachten gepland. Voeg je eerste opdracht toe."],
  ["No client","Sin cliente","Nessun cliente","Aucun client","Kein Kunde","Brak klienta","Ingen kunde","Geen klant"],
  ["Checklist","Lista de tareas","Lista di controllo","Liste de contrôle","Checkliste","Lista kontrolna","Tjekliste","Checklist"],
  ["No tasks recorded for this job.","No hay tareas registradas para este servicio.","Nessuna attività registrata per questo intervento.","Aucune tâche enregistrée pour cette intervention.","Für diesen Einsatz sind keine Aufgaben erfasst.","Nie zapisano zadań dla tego zlecenia.","Der er ikke registreret nogen punkter for denne opgave.","Er zijn geen taken vastgelegd voor deze opdracht."],
  ["Check in","Registrar entrada","Registra l’arrivo","Pointer à l’arrivée","Einchecken","Zarejestruj wejście","Tjek ind","Inchecken"],
  ["Check out","Registrar salida","Registra l’uscita","Pointer au départ","Auschecken","Zarejestruj wyjście","Tjek ud","Uitchecken"],
  ["Job added","Servicio añadido","Intervento aggiunto","Intervention ajoutée","Einsatz hinzugefügt","Zlecenie dodane","Opgave tilføjet","Opdracht toegevoegd"],
  ["Loading customers and staff…","Cargando clientes y personal…","Caricamento di clienti e personale…","Chargement des clients et du personnel…","Kunden und Personal werden geladen…","Wczytywanie klientów i pracowników…","Indlæser kunder og medarbejdere…","Klanten en medewerkers laden…"],
  ["Couldn't load customers and staff","No se pudieron cargar los clientes y el personal","Impossibile caricare clienti e personale","Impossible de charger les clients et le personnel","Kunden und Personal konnten nicht geladen werden","Nie można wczytać klientów i pracowników","Kunder og medarbejdere kunne ikke indlæses","Klanten en medewerkers konden niet worden geladen"],
  ["No customers found.","No se encontraron clientes.","Nessun cliente trovato.","Aucun client trouvé.","Keine Kunden gefunden.","Nie znaleziono klientów.","Ingen kunder fundet.","Geen klanten gevonden."],
  ["No active linked cleaner accounts found.","No se encontraron cuentas activas de personal de limpieza vinculadas.","Nessun account di addetto alle pulizie attivo e collegato.","Aucun compte actif lié à un agent de nettoyage.","Keine aktiven, verknüpften Konten für Reinigungskräfte gefunden.","Nie znaleziono aktywnych, powiązanych kont pracowników sprzątających.","Ingen aktive, tilknyttede rengøringskonti fundet.","Geen actieve, gekoppelde schoonmakersaccounts gevonden."],
  ["Job title","Nombre del servicio","Titolo dell’intervento","Intitulé de l’intervention","Einsatzname","Nazwa zlecenia","Opgavens navn","Opdrachtnaam"],
  ["Select client","Selecciona un cliente","Seleziona un cliente","Sélectionner un client","Kunden auswählen","Wybierz klienta","Vælg kunde","Klant selecteren"],
  ["Select staff member","Selecciona una persona del equipo","Seleziona un membro del personale","Sélectionner un membre du personnel","Mitarbeiter auswählen","Wybierz pracownika","Vælg medarbejder","Medewerker selecteren"],
  ["Scheduled date (London time)","Fecha programada (hora de Londres)","Data programmata (ora di Londra)","Date prévue (heure de Londres)","Geplanter Termin (Londoner Zeit)","Planowany termin (czas londyński)","Planlagt tidspunkt (London-tid)","Geplande datum (Londense tijd)"],
  ["Service location coordinates (200 m GPS check-in)","Coordenadas del lugar del servicio (registro GPS a 200 m)","Coordinate del luogo dell’intervento (check-in GPS entro 200 m)","Coordonnées du site d’intervention (pointage GPS à 200 m)","Koordinaten des Einsatzorts (GPS-Check-in im Umkreis von 200 m)","Współrzędne miejsca usługi (wejście GPS w promieniu 200 m)","Opgavestedets koordinater (GPS-tjek ind inden for 200 m)","Coördinaten van de werklocatie (GPS-inchecken binnen 200 m)"],
  ["Site latitude","Latitud del sitio","Latitudine del sito","Latitude du site","Breitengrad des Standorts","Szerokość geograficzna obiektu","Stedets breddegrad","Breedtegraad van de locatie"],
  ["Site longitude","Longitud del sitio","Longitudine del sito","Longitude du site","Längengrad des Standorts","Długość geograficzna obiektu","Stedets længdegrad","Lengtegraad van de locatie"],
  ["Latitude","Latitud","Latitudine","Latitude","Breitengrad","Szerokość geograficzna","Breddegrad","Breedtegraad"],
  ["Longitude","Longitud","Longitudine","Longitude","Längengrad","Długość geograficzna","Længdegrad","Lengtegraad"],
  ["If omitted, customer coordinates are used. Without coordinates, check-in requires a registered site NFC/QR tag.","Si no se indican, se utilizan las coordenadas del cliente. Sin coordenadas, el registro de entrada requiere una etiqueta NFC o QR registrada en el sitio.","Se non specificate, si usano le coordinate del cliente. Senza coordinate, per registrare l’arrivo serve un tag NFC o QR registrato sul sito.","Si elles ne sont pas renseignées, les coordonnées du client sont utilisées. Sans coordonnées, le pointage nécessite un tag NFC ou QR enregistré sur le site.","Ohne Angabe werden die Kundenkoordinaten verwendet. Sind keine Koordinaten vorhanden, ist zum Einchecken ein registrierter NFC- oder QR-Tag vor Ort nötig.","Jeśli ich nie podasz, użyjemy współrzędnych klienta. Bez współrzędnych wejście wymaga zarejestrowanego na miejscu znacznika NFC lub kodu QR.","Hvis de ikke angives, bruges kundens koordinater. Uden koordinater kræver tjek ind et registreret NFC- eller QR-mærke på stedet.","Als je niets invult, worden de klantcoördinaten gebruikt. Zonder coördinaten is voor het inchecken een geregistreerde NFC- of QR-tag op locatie nodig."],
  ["Notes (optional)","Notas (opcional)","Note (facoltative)","Notes (facultatif)","Notizen (optional)","Notatki (opcjonalne)","Noter (valgfrit)","Notities (optioneel)"],
  ["Add job","Añadir servicio","Aggiungi intervento","Ajouter l’intervention","Einsatz hinzufügen","Dodaj zlecenie","Tilføj opgave","Opdracht toevoegen"],
  ["Enter both site coordinates.","Introduce ambas coordenadas del sitio.","Inserisci entrambe le coordinate del sito.","Indiquez les deux coordonnées du site.","Gib beide Standortkoordinaten ein.","Wprowadź obie współrzędne obiektu.","Indtast begge koordinater for stedet.","Vul beide locatiecoördinaten in."],
  ["Enter valid site latitude and longitude.","Introduce una latitud y longitud válidas.","Inserisci latitudine e longitudine valide.","Indiquez une latitude et une longitude valides.","Gib einen gültigen Breiten- und Längengrad ein.","Wprowadź poprawną szerokość i długość geograficzną.","Indtast en gyldig bredde- og længdegrad.","Vul een geldige breedte- en lengtegraad in."],
  ["Enter a valid scheduled date and time.","Introduce una fecha y hora válidas.","Inserisci una data e un orario validi.","Indiquez une date et une heure valides.","Gib ein gültiges Datum und eine gültige Uhrzeit ein.","Wprowadź prawidłową datę i godzinę.","Indtast en gyldig dato og et gyldigt tidspunkt.","Vul een geldige datum en tijd in."],
  ["This time does not exist in Europe/London. Choose another time.","Esta hora no existe en Europe/London. Elige otra hora.","Questo orario non esiste in Europe/London. Scegline un altro.","Cette heure n’existe pas dans le fuseau Europe/London. Choisissez-en une autre.","Diese Uhrzeit gibt es in Europe/London nicht. Wähle eine andere Uhrzeit.","Ta godzina nie istnieje w strefie Europe/London. Wybierz inną.","Dette tidspunkt findes ikke i tidszonen Europe/London. Vælg et andet.","Dit tijdstip bestaat niet in Europe/London. Kies een ander tijdstip."],
  ["Customer list","Lista de clientes","Elenco clienti","Liste des clients","Kundenliste","Lista klientów","Kundeliste","Klantenlijst"],
  ["Archive","Archivo","Archivio","Archives","Archiv","Archiwum","Arkiv","Archief"],
  ["Customer overview","Resumen de clientes","Panoramica clienti","Vue d’ensemble des clients","Kundenübersicht","Przegląd klientów","Kundeoverblik","Klantoverzicht"],
  ["Main locations","Ubicaciones principales","Sedi principali","Sites principaux","Hauptstandorte","Główne lokalizacje","Primære lokationer","Hoofdlocaties"],
  ["Units","Unidades","Unità","Unités","Einheiten","Jednostki","Enheder","Eenheden"],
  ["Sites","Sitios","Siti","Sites","Standorte","Obiekty","Steder","Locaties"],
  ["Addresses","Direcciones","Indirizzi","Adresses","Adressen","Adresy","Adresser","Adressen"],
  ["Record updated","Registro actualizado","Scheda aggiornata","Fiche mise à jour","Eintrag aktualisiert","Rekord zaktualizowany","Post opdateret","Gegevens bijgewerkt"],
  ["Record added","Registro añadido","Scheda aggiunta","Fiche ajoutée","Eintrag hinzugefügt","Rekord dodany","Post tilføjet","Gegevens toegevoegd"],
  ["Delete this record? This cannot be undone.","¿Eliminar este registro? No se puede deshacer.","Eliminare questa scheda? L’operazione non può essere annullata.","Supprimer cette fiche ? Cette action est irréversible.","Diesen Eintrag löschen? Das kann nicht rückgängig gemacht werden.","Usunąć ten rekord? Tej operacji nie można cofnąć.","Vil du slette denne post? Handlingen kan ikke fortrydes.","Deze gegevens verwijderen? Dit kan niet ongedaan worden gemaakt."],
  ["Record deleted","Registro eliminado","Scheda eliminata","Fiche supprimée","Eintrag gelöscht","Rekord usunięty","Post slettet","Gegevens verwijderd"],
  ["Customer duplicated","Cliente duplicado","Cliente duplicato","Fiche client dupliquée","Kundeneintrag dupliziert","Utworzono kopię klienta","Kunde kopieret","Klant gedupliceerd"],
  ["Loading workspace…","Cargando el espacio de trabajo…","Caricamento dell’area di lavoro…","Chargement de l’espace de travail…","Arbeitsbereich wird geladen…","Wczytywanie obszaru roboczego…","Indlæser arbejdsområde…","Werkruimte laden…"],
  ["Workspace unavailable.","El espacio de trabajo no está disponible.","L’area di lavoro non è disponibile.","L’espace de travail n’est pas disponible.","Der Arbeitsbereich ist nicht verfügbar.","Obszar roboczy jest niedostępny.","Arbejdsområdet er ikke tilgængeligt.","De werkruimte is niet beschikbaar."],
  ["Add Customer","Añadir cliente","Aggiungi cliente","Ajouter un client","Kunden hinzufügen","Dodaj klienta","Tilføj kunde","Klant toevoegen"],
  ["Add location","Añadir ubicación","Aggiungi sede","Ajouter un site","Standort hinzufügen","Dodaj lokalizację","Tilføj lokation","Locatie toevoegen"],
  ["Search customers, sites, addresses...","Buscar clientes, sitios y direcciones…","Cerca clienti, siti e indirizzi…","Rechercher des clients, des sites ou des adresses…","Kunden, Standorte und Adressen suchen…","Szukaj klientów, obiektów i adresów…","Søg efter kunder, steder og adresser…","Zoek klanten, locaties en adressen…"],
  ["Customers below need a contact email address or phone number before notifications can be sent.","Para recibir notificaciones, los clientes de abajo necesitan un correo electrónico o un teléfono de contacto.","Per ricevere notifiche, ai clienti qui sotto serve un indirizzo e-mail o un numero di telefono.","Pour recevoir des notifications, les clients ci-dessous doivent avoir une adresse e-mail ou un numéro de téléphone de contact.","Für Benachrichtigungen benötigen die folgenden Kunden eine Kontakt-E-Mail-Adresse oder Telefonnummer.","Aby wysyłać powiadomienia, poniżsi klienci muszą mieć adres e-mail lub numer telefonu do kontaktu.","Kunderne nedenfor skal have en e-mailadresse eller et telefonnummer, før der kan sendes notifikationer.","Klanten hieronder hebben een e-mailadres of telefoonnummer nodig om meldingen te ontvangen."],
  ["Location number","Número de ubicación","Numero della sede","Numéro du site","Standortnummer","Numer lokalizacji","Lokationsnummer","Locatienummer"],
  ["Location","Ubicación","Sede","Site","Standort","Lokalizacja","Lokation","Locatie"],
  ["Address","Dirección","Indirizzo","Adresse","Adresse","Adres","Adresse","Adres"],
  ["Actions","Acciones","Azioni","Actions","Aktionen","Akcje","Handlinger","Acties"],
  ["Customer number","Número de cliente","Numero cliente","Numéro client","Kundennummer","Numer klienta","Kundenummer","Klantnummer"],
  ["Customer information","Datos del cliente","Dati del cliente","Informations client","Kundeninformationen","Dane klienta","Kundeoplysninger","Klantgegevens"],
  ["Locations","Ubicaciones","Sedi","Sites","Standorte","Lokalizacje","Lokationer","Locaties"],
  ["Contact person","Persona de contacto","Referente","Personne à contacter","Kontaktperson","Osoba kontaktowa","Kontaktperson","Contactpersoon"],
  ["Edit location","Editar ubicación","Modifica sede","Modifier le site","Standort bearbeiten","Edytuj lokalizację","Redigér lokation","Locatie bewerken"],
  ["Delete location","Eliminar ubicación","Elimina sede","Supprimer le site","Standort löschen","Usuń lokalizację","Slet lokation","Locatie verwijderen"],
  ["No address recorded","Sin dirección registrada","Nessun indirizzo registrato","Aucune adresse renseignée","Keine Adresse hinterlegt","Brak zapisanego adresu","Ingen adresse registreret","Geen adres vastgelegd"],
  ["{count} site","{count} sitio","{count} sito","{count} site","{count} Standort","Liczba obiektów: {count}","{count} sted","{count} locatie"],
  ["{count} sites","{count} sitios","{count} siti","{count} sites","{count} Standorte","Liczba obiektów: {count}","{count} steder","{count} locaties"],
  ["No main location","Sin ubicación principal","Nessuna sede principale","Aucun site principal","Kein Hauptstandort","Brak głównej lokalizacji","Ingen primær lokation","Geen hoofdlocatie"],
  ["Language not set","Idioma sin configurar","Lingua non impostata","Langue non renseignée","Keine Sprache festgelegt","Nie ustawiono języka","Sprog ikke angivet","Geen taal ingesteld"],
  ["Edit customer","Editar cliente","Modifica cliente","Modifier le client","Kunden bearbeiten","Edytuj klienta","Redigér kunde","Klant bewerken"],
  ["Delete customer","Eliminar cliente","Elimina cliente","Supprimer le client","Kunden löschen","Usuń klienta","Slet kunde","Klant verwijderen"],
  ["Duplicate customer","Duplicar cliente","Duplica cliente","Dupliquer le client","Kunden duplizieren","Utwórz kopię klienta","Kopiér kunde","Klant dupliceren"],
  ["Customer jobs","Servicios del cliente","Interventi del cliente","Interventions du client","Kundeneinsätze","Zlecenia klienta","Kundens opgaver","Opdrachten van de klant"],
  ["Open map","Abrir mapa","Apri la mappa","Ouvrir la carte","Karte öffnen","Otwórz mapę","Åbn kort","Kaart openen"],
  ["Restore customer","Restaurar cliente","Ripristina cliente","Restaurer le client","Kunden wiederherstellen","Przywróć klienta","Gendan kunde","Klant herstellen"],
  ["Archive customer","Archivar cliente","Archivia cliente","Archiver le client","Kunden archivieren","Archiwizuj klienta","Arkivér kunde","Klant archiveren"],
  ["More customer actions","Más acciones para el cliente","Altre azioni per il cliente","Autres actions client","Weitere Kundenaktionen","Więcej działań dla klienta","Flere kundehandlinger","Meer klantacties"],
  ["Loading customer data…","Cargando datos de clientes…","Caricamento dei dati dei clienti…","Chargement des données clients…","Kundendaten werden geladen…","Wczytywanie danych klientów…","Indlæser kundedata…","Klantgegevens laden…"],
  ["No archived customers.","No hay clientes archivados.","Nessun cliente archiviato.","Aucun client archivé.","Keine archivierten Kunden.","Brak zarchiwizowanych klientów.","Ingen arkiverede kunder.","Geen gearchiveerde klanten."],
  ["No matching records.","No hay registros que coincidan.","Nessuna scheda corrispondente.","Aucune fiche correspondante.","Keine passenden Einträge.","Brak pasujących rekordów.","Ingen matchende poster.","Geen overeenkomende gegevens."],
  ["No customer records yet.","Aún no hay registros de clientes.","Nessuna scheda cliente ancora.","Aucune fiche client pour le moment.","Noch keine Kundeneinträge.","Nie ma jeszcze rekordów klientów.","Ingen kundeposter endnu.","Nog geen klantgegevens."],
  ["Select customer","Selecciona un cliente","Seleziona un cliente","Sélectionner un client","Kunden auswählen","Wybierz klienta","Vælg kunde","Klant selecteren"],
  ["Name","Nombre","Nome","Nom","Name","Nazwa","Navn","Naam"],
  ["City","Ciudad","Città","Ville","Stadt","Miejscowość","By","Plaats"],
  ["Email","Correo electrónico","E-mail","E-mail","E-Mail","E-mail","E-mail","E-mail"],
  ["Phone","Teléfono","Telefono","Téléphone","Telefon","Telefon","Telefon","Telefoonnummer"],
  ["Contact language","Idioma de contacto","Lingua di contatto","Langue de contact","Kontaktsprache","Język kontaktu","Kontaktsprog","Contacttaal"],
  ["Label","Nombre de la ubicación","Nome della sede","Nom du site","Standortname","Nazwa lokalizacji","Lokationsnavn","Locatienaam"],
  ["Postcode","Código postal","CAP","Code postal","Postleitzahl","Kod pocztowy","Postnummer","Postcode"],
  ["Main location","Ubicación principal","Sede principale","Site principal","Hauptstandort","Główna lokalizacja","Primær lokation","Hoofdlocatie"],
  ["Add record","Añadir registro","Aggiungi scheda","Ajouter la fiche","Eintrag hinzufügen","Dodaj rekord","Tilføj post","Gegevens toevoegen"],
  ["Save changes","Guardar cambios","Salva modifiche","Enregistrer les modifications","Änderungen speichern","Zapisz zmiany","Gem ændringer","Wijzigingen opslaan"],
  ["Cancel","Cancelar","Annulla","Annuler","Abbrechen","Anuluj","Annuller","Annuleren"],
  ["Saving…","Guardando…","Salvataggio…","Enregistrement…","Wird gespeichert…","Zapisywanie…","Gemmer…","Opslaan…"],
  ["Try again","Volver a intentar","Riprova","Réessayer","Erneut versuchen","Spróbuj ponownie","Prøv igen","Opnieuw proberen"],
  ["Customer","Cliente","Cliente","Client","Kunde","Klient","Kunde","Klant"],
  ["Check-out","Registro de salida","Registrazione uscita","Pointage de départ","Auschecken","Rejestracja wyjścia","Udtjekning","Uitchecken"],
  ["You’ve reached your plan limit. View your upgrade options or contact support for more capacity.","Has alcanzado el límite de tu plan. Consulta las opciones de mejora o contacta con soporte para ampliar la capacidad.","Hai raggiunto il limite del piano. Consulta le opzioni di upgrade o contatta l’assistenza per aumentare la capacità.","Vous avez atteint la limite de votre forfait. Consultez les options de mise à niveau ou contactez l’assistance pour augmenter votre capacité.","Du hast das Limit deines Tarifs erreicht. Sieh dir die Upgrade-Optionen an oder kontaktiere den Support.","Osiągnięto limit planu. Sprawdź opcje zmiany planu lub skontaktuj się z pomocą, aby zwiększyć limit.","Du har nået grænsen for dit abonnement. Se mulighederne for opgradering, eller kontakt support for at øge kapaciteten.","Je hebt de limiet van je abonnement bereikt. Bekijk de upgradeopties of neem contact op met support voor meer capaciteit."],
  ["{count} customer records · live from your workspace","Registros de clientes: {count} · datos actualizados","Schede cliente: {count} · dati aggiornati","Fiches clients : {count} · données à jour","Kundeneinträge: {count} · aktuelle Daten","Rekordy klientów: {count} · aktualne dane","Kundeposter: {count} · opdateres løbende","Klantgegevens: {count} · live bijgewerkt"],
] as const;
const indexed = new Map<string, (typeof ownerJobCustomerMessages)[number]>(ownerJobCustomerMessages.map(row => [row[0], row]));
const columns = { es: 1, it: 2, fr: 3, de: 4, pl: 5, da: 6, nl: 7 } as const;
type Replacements = Readonly<Partial<Record<string, string | number>>>;
export function translateOwnerJobCustomer(locale: string, message: string, values: Replacements = {}): string {
  const key = message.endsWith(":") ? message.slice(0, -1) : message;
  const row = indexed.get(key);
  if (!row) return translateOwner(locale, message, values);
  const lang = locale.split("-")[0] ?? "en";
  const index = Object.hasOwn(columns, lang) ? columns[lang as keyof typeof columns] : 0;
  let output: string = row[index];
  if (locale === "de-CH") output = output.replaceAll("ß", "ss");
  if (key !== message) output += lang === "fr" ? "\u00a0:" : ":";
  return output.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = Object.hasOwn(values, name) ? values[name] : undefined;
    return value === undefined ? match : String(value);
  });
}

// Display locale changes, but attendance and schedule stay pinned to London.
export function formatOwnerJobTime(value: string | null, locale: string) {
  if (value === null) return "—";
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(timestamp);
}
