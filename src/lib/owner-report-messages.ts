import { translateOwner } from "./owner-messages";

// Owner Reports UI only. Columns: English key, es, it, fr, de, pl, da, nl.
export const ownerReportMessages = [
  ["Enter a title and description.","Introduce un título y una descripción.","Inserisci un titolo e una descrizione.","Saisissez un titre et une description.","Gib einen Titel und eine Beschreibung ein.","Wpisz tytuł i opis.","Angiv en titel og en beskrivelse.","Vul een titel en een beschrijving in."],
  ["Report saved","Informe guardado","Report salvato","Rapport enregistré","Bericht gespeichert","Zapisano raport","Rapport gemt","Rapport opgeslagen"],
  ["Report could not be saved.","No se pudo guardar el informe.","Impossibile salvare il report.","Impossible d’enregistrer le rapport.","Der Bericht konnte nicht gespeichert werden.","Nie udało się zapisać raportu.","Rapporten kunne ikke gemmes.","Het rapport kon niet worden opgeslagen."],
  ["Add Report","Añadir informe","Aggiungi report","Ajouter un rapport","Bericht hinzufügen","Dodaj raport","Tilføj rapport","Rapport toevoegen"],
  ["Create a general management report. Record incidents in Safety & Compliance.","Crea un informe general de gestión. Registra los incidentes en Seguridad y cumplimiento.","Crea un report generale di gestione. Registra gli incidenti in Sicurezza e conformità.","Créez un rapport de gestion général. Consignez les incidents dans Sécurité et conformité.","Erstelle einen allgemeinen Managementbericht. Erfasse Vorfälle unter Sicherheit und Compliance.","Utwórz ogólny raport zarządczy. Zgłaszaj incydenty w sekcji Bezpieczeństwo i zgodność.","Opret en generel ledelsesrapport. Registrer hændelser under Sikkerhed og overholdelse.","Maak een algemeen managementrapport. Registreer incidenten onder Veiligheid en naleving."],
  ["Title","Título","Titolo","Titre","Titel","Tytuł","Titel","Titel"],
  ["Description","Descripción","Descrizione","Description","Beschreibung","Opis","Beskrivelse","Beschrijving"],
  ["Cancel","Cancelar","Annulla","Annuler","Abbrechen","Anuluj","Annuller","Annuleren"],
  ["Saving…","Guardando…","Salvataggio…","Enregistrement…","Wird gespeichert…","Zapisywanie…","Gemmer…","Bezig met opslaan…"],
  ["Save Report","Guardar informe","Salva report","Enregistrer le rapport","Bericht speichern","Zapisz raport","Gem rapport","Rapport opslaan"],
  ["Incidents from Safety & Compliance","Incidentes de Seguridad y cumplimiento","Incidenti da Sicurezza e conformità","Incidents de Sécurité et conformité","Vorfälle aus Sicherheit und Compliance","Incydenty z sekcji Bezpieczeństwo i zgodność","Hændelser fra Sikkerhed og overholdelse","Incidenten uit Veiligheid en naleving"],
  ["All Reports","Todos los informes","Tutti i report","Tous les rapports","Alle Berichte","Wszystkie raporty","Alle rapporter","Alle rapporten"],
  ["Management reports are available with Growth and Scale.","Los informes de gestión están disponibles con los planes Growth y Scale.","I report di gestione sono disponibili con i piani Growth e Scale.","Les rapports de gestion sont disponibles avec les offres Growth et Scale.","Managementberichte sind in den Tarifen Growth und Scale verfügbar.","Raporty zarządcze są dostępne w planach Growth i Scale.","Ledelsesrapporter er tilgængelige med Growth og Scale.","Managementrapporten zijn beschikbaar bij Growth en Scale."],
  ["Unlock management reports","Desbloquear informes de gestión","Sblocca i report di gestione","Débloquer les rapports de gestion","Managementberichte freischalten","Odblokuj raporty zarządcze","Lås ledelsesrapporter op","Managementrapporten ontgrendelen"],
  ["Read only. Create and manage incidents in Safety & Compliance.","Solo lectura. Crea y gestiona incidentes en Seguridad y cumplimiento.","Sola lettura. Crea e gestisci gli incidenti in Sicurezza e conformità.","Lecture seule. Créez et gérez les incidents dans Sécurité et conformité.","Schreibgeschützt. Erstelle und verwalte Vorfälle unter Sicherheit und Compliance.","Tylko do odczytu. Twórz i zarządzaj incydentami w sekcji Bezpieczeństwo i zgodność.","Skrivebeskyttet. Opret og administrer hændelser under Sikkerhed og overholdelse.","Alleen-lezen. Maak en beheer incidenten onder Veiligheid en naleving."],
  ["Type","Tipo","Tipo","Type","Typ","Typ","Type","Type"],
  ["No incidents reported.","No se han notificado incidentes.","Nessun incidente segnalato.","Aucun incident signalé.","Keine Vorfälle gemeldet.","Nie zgłoszono incydentów.","Ingen hændelser rapporteret.","Geen incidenten gemeld."],
  ["No reports created.","No se han creado informes.","Nessun report creato.","Aucun rapport créé.","Keine Berichte erstellt.","Nie utworzono żadnych raportów.","Ingen rapporter oprettet.","Geen rapporten gemaakt."],
  ["{n} record","{n} registro","{n} voce","{n} entrée","{n} Eintrag","{n} rekord","{n} post","{n} record"],
  ["{n} records","{n} registros","{n} voci","{n} entrées","{n} Einträge","Liczba rekordów: {n}","{n} poster","{n} records"],
] as const;

const columns = { es: 1, it: 2, fr: 3, de: 4, pl: 5, da: 6, nl: 7 } as const;
const byKey = new Map<string, (typeof ownerReportMessages)[number]>(ownerReportMessages.map(row => [row[0], row]));
type Values = Readonly<Partial<Record<string, string | number>>>;

export function translateOwnerReport(locale: string, message: string, values: Values = {}) {
  const row = byKey.get(message);
  if (!row) return translateOwner(locale, message, values);
  const language = locale.split("-")[0] ?? "en";
  const index = Object.hasOwn(columns, language) ? columns[language as keyof typeof columns] : 0;
  const text = locale === "de-CH" ? row[index].replaceAll("ß", "ss") : row[index];
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(values, name) && values[name] !== undefined ? String(values[name]) : match,
  );
}
