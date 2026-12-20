import { translateOwnerSettings } from "./owner-settings-messages";

export const ownerInventoryKeysMessages = [
  ["Inventory","Inventario","Magazzino","Inventaire","Bestand","Magazyn","Lager","Voorraad"],
  ["Product requests","Solicitudes de productos","Richieste di prodotti","Demandes de produits","Produktanfragen","Wnioski o produkty","Produktanmodninger","Productaanvragen"],
  ["Product transfers","Traslados de productos","Trasferimenti di prodotti","Transferts de produits","Produktumlagerungen","Przesunięcia produktów","Produktoverførsler","Productoverdrachten"],
  ["Statistics","Estadísticas","Statistiche","Statistiques","Statistik","Statystyki","Statistik","Statistieken"],
  ["Storage administration","Gestión del almacén","Gestione del magazzino","Gestion du stockage","Lagerverwaltung","Zarządzanie magazynem","Lageradministration","Magazijnbeheer"],
  ["Product updated","Producto actualizado","Prodotto aggiornato","Produit mis à jour","Produkt aktualisiert","Zaktualizowano produkt","Produkt opdateret","Product bijgewerkt"],
  ["Product added","Producto añadido","Prodotto aggiunto","Produit ajouté","Produkt hinzugefügt","Dodano produkt","Produkt tilføjet","Product toegevoegd"],
  ["Delete this product?","¿Eliminar este producto?","Eliminare questo prodotto?","Supprimer ce produit ?","Dieses Produkt löschen?","Usunąć ten produkt?","Slet dette produkt?","Dit product verwijderen?"],
  ["Product deleted","Producto eliminado","Prodotto eliminato","Produit supprimé","Produkt gelöscht","Usunięto produkt","Produkt slettet","Product verwijderd"],
  ["Product request added","Solicitud de producto añadida","Richiesta di prodotto aggiunta","Demande de produit ajoutée","Produktanfrage hinzugefügt","Dodano wniosek o produkt","Produktanmodning tilføjet","Productaanvraag toegevoegd"],
  ["Transfer recorded","Traslado registrado","Trasferimento registrato","Transfert enregistré","Umlagerung erfasst","Zapisano przesunięcie","Overførsel registreret","Overdracht vastgelegd"],
  ["Delete this record?","¿Eliminar este registro?","Eliminare questa scheda?","Supprimer cette fiche ?","Diesen Eintrag löschen?","Usunąć ten rekord?","Slet denne post?","Deze gegevens verwijderen?"],
  ["Storage / Inventory","Almacén e inventario","Magazzino e inventario","Stock et inventaire","Lager und Bestand","Magazyn i zapasy","Lager og beholdning","Magazijn en voorraad"],
  ["{count} products · live from your workspace","Productos: {count} · datos actualizados","Prodotti: {count} · dati aggiornati","Produits : {count} · données à jour","Produkte: {count} · aktuelle Daten","Produkty: {count} · aktualne dane","Produkter: {count} · opdateres løbende","Producten: {count} · live bijgewerkt"],
  ["Add Product","Añadir producto","Aggiungi prodotto","Ajouter un produit","Produkt hinzufügen","Dodaj produkt","Tilføj produkt","Product toevoegen"],
  ["Search product...","Buscar producto…","Cerca un prodotto…","Rechercher un produit…","Produkt suchen…","Szukaj produktu…","Søg efter et produkt…","Zoek een product…"],
  ["{count} replenishment candidates from current stock levels","Productos para reponer según el inventario actual: {count}","Prodotti da rifornire in base alle scorte attuali: {count}","Produits à réapprovisionner selon le stock actuel : {count}","Produkte mit Nachfüllbedarf laut aktuellem Bestand: {count}","Produkty do uzupełnienia według aktualnych zapasów: {count}","Produkter til genopfyldning ud fra den aktuelle beholdning: {count}","Producten om aan te vullen op basis van de huidige voorraad: {count}"],
  ["Products","Productos","Prodotti","Produits","Produkte","Produkty","Produkter","Producten"],
  ["Low stock","Pocas existencias","Scorte basse","Stock faible","Niedriger Bestand","Niski stan","Lav beholdning","Lage voorraad"],
  ["Storage locations","Ubicaciones de almacén","Posizioni di stoccaggio","Emplacements de stockage","Lagerorte","Miejsca składowania","Lagerplaceringer","Opslaglocaties"],
  ["Storage areas are managed through each product’s Storage location field below. Add or edit a product to assign an area.","Las zonas se gestionan en el campo Ubicación de almacén de cada producto. Añade o edita un producto para asignarle una zona.","Le aree di stoccaggio si gestiscono dal campo Posizione di stoccaggio di ogni prodotto. Aggiungi o modifica un prodotto per assegnargli un’area.","Le champ Emplacement de stockage de chaque produit définit sa zone. Ajoutez ou modifiez un produit pour attribuer une zone.","Der Lagerort wird im Feld Lagerort des jeweiligen Produkts verwaltet. Füge ein Produkt hinzu oder bearbeite es, um einen Lagerort zuzuweisen.","Miejscem składowania zarządza się w polu Miejsce składowania danego produktu. Dodaj lub edytuj produkt, aby przypisać mu miejsce.","Lagerområdet administreres i feltet Lagerplacering for det enkelte produkt. Tilføj eller redigér et produkt for at tildele et område.","Beheer de opslagruimte via het veld Opslaglocatie van elk product. Voeg een product toe of bewerk het om een ruimte toe te wijzen."],
  ["Create request","Crear solicitud","Crea richiesta","Créer une demande","Anfrage erstellen","Utwórz wniosek","Opret anmodning","Aanvraag aanmaken"],
  ["Product","Producto","Prodotto","Produit","Produkt","Produkt","Produkt","Product"],
  ["Quantity","Cantidad","Quantità","Quantité","Menge","Ilość","Antal","Aantal"],
  ["Request status","Estado de la solicitud","Stato della richiesta","Statut de la demande","Anfragestatus","Status wniosku","Anmodningsstatus","Aanvraagstatus"],
  ["Fulfilled","Completada","Evasa","Traitée","Erfüllt","Zrealizowany","Opfyldt","Afgehandeld"],
  ["Rejected","Rechazada","Rifiutata","Refusée","Abgelehnt","Odrzucony","Afvist","Afgewezen"],
  ["No product requests yet.","Aún no hay solicitudes de productos.","Non ci sono ancora richieste di prodotti.","Aucune demande de produit pour le moment.","Noch keine Produktanfragen.","Nie ma jeszcze wniosków o produkty.","Ingen produktanmodninger endnu.","Nog geen productaanvragen."],
  ["Record transfer","Registrar traslado","Registra trasferimento","Enregistrer un transfert","Umlagerung erfassen","Zapisz przesunięcie","Registrér overførsel","Overdracht vastleggen"],
  ["From","Origen","Da","Départ","Von","Z miejsca","Fra","Van"],
  ["To","Destino","A","Destination","Nach","Do miejsca","Til","Naar"],
  ["No product transfers recorded.","No hay traslados de productos registrados.","Nessun trasferimento di prodotti registrato.","Aucun transfert de produit enregistré.","Keine Produktumlagerungen erfasst.","Nie zapisano przesunięć produktów.","Ingen produktoverførsler registreret.","Geen productoverdrachten vastgelegd."],
  ["Product number","Número de producto","Numero prodotto","Numéro de produit","Produktnummer","Numer produktu","Produktnummer","Productnummer"],
  ["Category","Categoría","Categoria","Catégorie","Kategorie","Kategoria","Kategori","Categorie"],
  ["Stock","Existencias","Scorte","Stock","Bestand","Zapas","Beholdning","Voorraad"],
  ["Minimum","Mínimo","Minimo","Minimum","Minimum","Minimum","Minimum","Minimum"],
  ["Unit","Unidad","Unità","Unité","Einheit","Jednostka","Enhed","Eenheid"],
  ["Storage location","Ubicación de almacén","Posizione di stoccaggio","Emplacement de stockage","Lagerort","Miejsce składowania","Lagerplacering","Opslaglocatie"],
  ["Edit product","Editar producto","Modifica prodotto","Modifier le produit","Produkt bearbeiten","Edytuj produkt","Redigér produkt","Product bewerken"],
  ["Restore product","Restaurar producto","Ripristina prodotto","Restaurer le produit","Produkt wiederherstellen","Przywróć produkt","Gendan produkt","Product herstellen"],
  ["Archive product","Archivar producto","Archivia prodotto","Archiver le produit","Produkt archivieren","Archiwizuj produkt","Arkivér produkt","Product archiveren"],
  ["Delete product","Eliminar producto","Elimina prodotto","Supprimer le produit","Produkt löschen","Usuń produkt","Slet produkt","Product verwijderen"],
  ["Loading inventory…","Cargando inventario…","Caricamento dell’inventario…","Chargement de l’inventaire…","Bestand wird geladen…","Wczytywanie zapasów…","Indlæser beholdning…","Voorraad laden…"],
  ["No archived products.","No hay productos archivados.","Nessun prodotto archiviato.","Aucun produit archivé.","Keine archivierten Produkte.","Brak zarchiwizowanych produktów.","Ingen arkiverede produkter.","Geen gearchiveerde producten."],
  ["No products found.","No se encontraron productos.","Nessun prodotto trovato.","Aucun produit trouvé.","Keine Produkte gefunden.","Nie znaleziono produktów.","Ingen produkter fundet.","Geen producten gevonden."],
  ["Create product request","Crear solicitud de producto","Crea richiesta di prodotto","Créer une demande de produit","Produktanfrage erstellen","Utwórz wniosek o produkt","Opret produktanmodning","Productaanvraag aanmaken"],
  ["{name} · stock {count}","{name} · existencias: {count}","{name} · scorte: {count}","{name} · stock : {count}","{name} · Bestand: {count}","{name} · zapas: {count}","{name} · beholdning: {count}","{name} · voorraad: {count}"],
  ["Save request","Guardar solicitud","Salva richiesta","Enregistrer la demande","Anfrage speichern","Zapisz wniosek","Gem anmodning","Aanvraag opslaan"],
  ["Record product transfer","Registrar traslado de producto","Registra trasferimento di prodotto","Enregistrer un transfert de produit","Produktumlagerung erfassen","Zapisz przesunięcie produktu","Registrér produktoverførsel","Productoverdracht vastleggen"],
  ["From location","Ubicación de origen","Posizione di origine","Emplacement d’origine","Ausgangslager","Miejsce źródłowe","Fra placering","Van locatie"],
  ["To location","Ubicación de destino","Posizione di destinazione","Emplacement de destination","Ziellager","Miejsce docelowe","Til placering","Naar locatie"],
  ["Save transfer","Guardar traslado","Salva trasferimento","Enregistrer le transfert","Umlagerung speichern","Zapisz przesunięcie","Gem overførsel","Overdracht opslaan"],
  ["Stock quantity","Cantidad en existencias","Quantità in magazzino","Quantité en stock","Bestandsmenge","Ilość w magazynie","Lagerantal","Voorraadaantal"],
  ["Minimum stock","Existencias mínimas","Scorta minima","Stock minimum","Mindestbestand","Minimalny zapas","Mindstebeholdning","Minimumvoorraad"],
  ["Delete key “{key}”?","¿Eliminar la llave «{key}»?","Eliminare la chiave «{key}»?","Supprimer la clé « {key} » ?","Schlüssel „{key}“ löschen?","Usunąć klucz „{key}”?","Slet nøglen »{key}«?","Sleutel ‘{key}’ verwijderen?"],
  ["Track keys held by staff and stored at the office.","Controla las llaves en poder del personal y las que están en la oficina.","Tieni traccia delle chiavi presso il personale e in ufficio.","Suivez les clés détenues par le personnel et celles conservées au bureau.","Verfolge, welche Schlüssel das Personal hat und welche im Büro liegen.","Sprawdzaj, które klucze mają pracownicy, a które są w biurze.","Hold styr på nøgler hos medarbejdere og på kontoret.","Houd bij welke sleutels medewerkers hebben en welke op kantoor liggen."],
  ["Add Key","Añadir llave","Aggiungi chiave","Ajouter une clé","Schlüssel hinzufügen","Dodaj klucz","Tilføj nøgle","Sleutel toevoegen"],
  ["All customers","Todos los clientes","Tutti i clienti","Tous les clients","Alle Kunden","Wszyscy klienci","Alle kunder","Alle klanten"],
  ["All statuses","Todos los estados","Tutti gli stati","Tous les statuts","Alle Status","Wszystkie statusy","Alle statusser","Alle statussen"],
  ["Key","Llave","Chiave","Clé","Schlüssel","Klucz","Nøgle","Sleutel"],
  ["Assigned staff","Personal asignado","Personale assegnato","Personnel affecté","Zugewiesenes Personal","Przydzielony pracownik","Tildelt medarbejder","Toegewezen medewerker"],
  ["Picked up","Recogida","Ritirata","Récupérée","Abgeholt","Odebrano","Afhentet","Opgehaald"],
  ["Customer unavailable","Cliente no disponible","Cliente non disponibile","Client indisponible","Kunde nicht verfügbar","Klient niedostępny","Kunde ikke tilgængelig","Klant niet beschikbaar"],
  ["Staff unavailable","Personal no disponible","Personale non disponibile","Personnel indisponible","Personal nicht verfügbar","Pracownik niedostępny","Medarbejder ikke tilgængelig","Medewerker niet beschikbaar"],
  ["No keys match these filters.","No hay llaves que coincidan con estos filtros.","Nessuna chiave corrisponde a questi filtri.","Aucune clé ne correspond à ces filtres.","Keine Schlüssel entsprechen diesen Filtern.","Żadne klucze nie pasują do tych filtrów.","Ingen nøgler matcher disse filtre.","Geen sleutels komen overeen met deze filters."],
  ["Showing {start}–{end} of {total}","Mostrando {start}–{end} de {total}","Risultati {start}–{end} di {total}","Affichage de {start} à {end} sur {total}","{start}–{end} von {total} angezeigt","Wyniki {start}–{end} z {total}","Viser {start}–{end} af {total}","{start}–{end} van {total} weergegeven"],
  ["No records","No hay registros","Nessuna scheda","Aucune fiche","Keine Einträge","Brak rekordów","Ingen poster","Geen gegevens"],
  ["Previous page","Página anterior","Pagina precedente","Page précédente","Vorherige Seite","Poprzednia strona","Forrige side","Vorige pagina"],
  ["Next page","Página siguiente","Pagina successiva","Page suivante","Nächste Seite","Następna strona","Næste side","Volgende pagina"],
  ["Edit Key","Editar llave","Modifica chiave","Modifier la clé","Schlüssel bearbeiten","Edytuj klucz","Redigér nøgle","Sleutel bewerken"],
  ["Key label or code","Etiqueta o código de la llave","Etichetta o codice della chiave","Libellé ou code de la clé","Schlüsselbezeichnung oder -code","Etykieta lub kod klucza","Nøglens mærke eller kode","Sleutellabel of -code"],
  ["e.g. Front door — Flat 2","p. ej., puerta principal, piso 2","ad es. portone, appartamento 2","p. ex. porte d’entrée, appartement 2","z. B. Haustür, Wohnung 2","np. drzwi wejściowe, mieszkanie 2","f.eks. hoveddør, lejlighed 2","bijv. voordeur, appartement 2"],
  ["Select a customer","Selecciona un cliente","Seleziona un cliente","Sélectionner un client","Kunden auswählen","Wybierz klienta","Vælg kunde","Klant selecteren"],
  ["Staff member","Empleado","Membro del personale","Membre du personnel","Mitarbeiter","Pracownik","Medarbejder","Medewerker"],
  ["Select staff","Selecciona un empleado","Seleziona un membro del personale","Sélectionner un membre du personnel","Mitarbeiter auswählen","Wybierz pracownika","Vælg medarbejder","Medewerker selecteren"],
  ["Close","Cerrar","Chiudi","Fermer","Schließen","Zamknij","Luk","Sluiten"],
] as const;
const columns = { es: 1, it: 2, fr: 3, de: 4, pl: 5, da: 6, nl: 7 } as const;
const byKey = new Map<string, (typeof ownerInventoryKeysMessages)[number]>(ownerInventoryKeysMessages.map(row => [row[0],row]));
export type InventoryKeysValues = Readonly<Partial<Record<string,string|number>>>;
export function translateInventoryKeys(locale: string, message:string, values:InventoryKeysValues = {}) {
  const key = message.endsWith(":") ? message.slice(0, -1) : message;
  const row = byKey.get(key);
  if (!row) return translateOwnerSettings(locale,message,values);
  const lang = locale.split("-")[0] ?? "en";
  const i = Object.hasOwn(columns,lang) ? columns[lang as keyof typeof columns] : 0;
  let text:string = row[i];
  if (locale === "de-CH") text = text.replaceAll("ß","ss");
  if (key !== message) text += lang === "fr" ? "\u00a0:" : ":";
  return text.replace(/\{(\w+)\}/g,(match,name:string)=>Object.hasOwn(values,name) && values[name] !== undefined ? String(values[name]) : match);
}
