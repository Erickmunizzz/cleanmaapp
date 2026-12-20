import { translateOwner } from "./owner-messages";

// Owner Safety & Compliance UI only. Columns: English key, es, it, fr, de, pl, da, nl.
export const ownerSafetyMessages = [
  ["Review scheduled services and record safety incidents.","Revisa los servicios programados y registra incidentes de seguridad.","Consulta gli interventi programmati e registra gli incidenti di sicurezza.","Consultez les prestations planifiées et signalez les incidents de sécurité.","Prüfe geplante Einsätze und erfasse Sicherheitsvorfälle.","Przejrzyj zaplanowane usługi i zarejestruj incydenty związane z bezpieczeństwem.","Gennemgå planlagte ydelser, og registrér sikkerhedshændelser.","Bekijk de geplande diensten en registreer veiligheidsincidenten."],
  ["Services (Jobs)","Servicios (trabajos)","Servizi (interventi)","Prestations (interventions)","Leistungen (Aufträge)","Usługi (zlecenia)","Ydelser (opgaver)","Diensten (opdrachten)"],
  ["Jobs in this company workspace.","Trabajos de este espacio de la empresa.","Interventi nell’area di lavoro dell’azienda.","Interventions dans l’espace de travail de cette entreprise.","Aufträge im Arbeitsbereich dieses Unternehmens.","Zlecenia w obszarze roboczym tej firmy.","Opgaver i denne virksomheds arbejdsområde.","Opdrachten in de werkruimte van dit bedrijf."],
  ["Reported Incidents","Incidentes notificados","Incidenti segnalati","Incidents signalés","Gemeldete Vorfälle","Zgłoszone incydenty","Indberettede hændelser","Gemelde incidenten"],
  ["Incident reports are scoped to this company and update in real time.","Los avisos de incidentes de esta empresa se actualizan en tiempo real.","Le segnalazioni riguardano solo questa azienda e si aggiornano in tempo reale.","Les signalements concernent uniquement cette entreprise et s’actualisent en temps réel.","Die Meldungen betreffen nur dieses Unternehmen und werden in Echtzeit aktualisiert.","Zgłoszenia dotyczą tylko tej firmy i są aktualizowane na bieżąco.","Hændelsesrapporter vedrører kun denne virksomhed og opdateres i realtid.","Meldingen hebben alleen betrekking op dit bedrijf en worden in realtime bijgewerkt."],
  ["Loading incidents…","Cargando incidentes…","Caricamento degli incidenti…","Chargement des incidents…","Vorfälle werden geladen…","Wczytywanie incydentów…","Indlæser hændelser…","Incidenten laden…"],
  ["Incidents could not be loaded","No se pudieron cargar los incidentes","Impossibile caricare gli incidenti","Impossible de charger les incidents","Vorfälle konnten nicht geladen werden","Nie udało się wczytać incydentów","Hændelserne kunne ikke indlæses","Incidenten konden niet worden geladen"],
  ["Type","Tipo","Tipo","Type","Typ","Typ","Type","Type"],
  ["Description","Descripción","Descrizione","Description","Beschreibung","Opis","Beskrivelse","Beschrijving"],
  ["Reported by","Notificado por","Segnalato da","Signalé par","Gemeldet von","Zgłoszone przez","Indberettet af","Gemeld door"],
  ["Reported","Notificado","Segnalato il","Date du signalement","Meldedatum","Data zgłoszenia","Indberettet","Gemeld op"],
  ["Actions","Acciones","Azioni","Actions","Aktionen","Działania","Handlinger","Acties"],
  ["Job unavailable","Trabajo no disponible","Intervento non disponibile","Intervention indisponible","Auftrag nicht verfügbar","Zlecenie niedostępne","Opgave ikke tilgængelig","Opdracht niet beschikbaar"],
  ["No job linked","Sin trabajo vinculado","Nessun intervento collegato","Aucune intervention liée","Kein Auftrag verknüpft","Brak powiązanego zlecenia","Ingen opgave tilknyttet","Geen opdracht gekoppeld"],
  ["Workspace member","Miembro del espacio de trabajo","Membro dell’area di lavoro","Membre de l’espace de travail","Mitglied des Arbeitsbereichs","Członek obszaru roboczego","Medlem af arbejdsområdet","Lid van de werkruimte"],
  ["Edit {type} incident","Editar incidente ({type})","Modifica incidente ({type})","Modifier l’incident ({type})","Vorfall bearbeiten ({type})","Edytuj incydent ({type})","Redigér hændelse ({type})","Incident bewerken ({type})"],
  ["Delete {type} incident","Eliminar incidente ({type})","Elimina incidente ({type})","Supprimer l’incident ({type})","Vorfall löschen ({type})","Usuń incydent ({type})","Slet hændelse ({type})","Incident verwijderen ({type})"],
  ["Delete this {type} incident?","¿Eliminar este incidente ({type})?","Eliminare questo incidente ({type})?","Supprimer cet incident ({type}) ?","Diesen Vorfall löschen ({type})?","Usunąć ten incydent ({type})?","Vil du slette denne hændelse ({type})?","Dit incident verwijderen ({type})?"],
  ["The incident could not be deleted.","No se pudo eliminar el incidente.","Impossibile eliminare l’incidente.","Impossible de supprimer l’incident.","Der Vorfall konnte nicht gelöscht werden.","Nie udało się usunąć incydentu.","Hændelsen kunne ikke slettes.","Het incident kon niet worden verwijderd."],
  ["No incidents reported.","No se han notificado incidentes.","Nessun incidente segnalato.","Aucun incident signalé.","Keine Vorfälle gemeldet.","Nie zgłoszono incydentów.","Ingen hændelser rapporteret.","Geen incidenten gemeld."],
  ["Showing {from}–{to} of {total}","Mostrando {from}–{to} de {total}","Da {from} a {to} di {total}","De {from} à {to} sur {total}","{from}–{to} von {total}","Wyświetlono {from}–{to} z {total}","Viser {from}–{to} af {total}","{from}–{to} van {total}"],
  ["No records","Sin registros","Nessuna voce","Aucun enregistrement","Keine Einträge","Brak wpisów","Ingen poster","Geen records"],
  ["Previous page","Página anterior","Pagina precedente","Page précédente","Vorherige Seite","Poprzednia strona","Forrige side","Vorige pagina"],
  ["Next page","Página siguiente","Pagina successiva","Page suivante","Nächste Seite","Następna strona","Næste side","Volgende pagina"],
  ["Report Incident","Notificar incidente","Segnala incidente","Signaler un incident","Vorfall melden","Zgłoś incydent","Indberet hændelse","Incident melden"],
  ["Enter a description before submitting.","Introduce una descripción antes de enviar.","Inserisci una descrizione prima di inviare.","Saisissez une description avant l’envoi.","Gib vor dem Absenden eine Beschreibung ein.","Wpisz opis przed wysłaniem.","Angiv en beskrivelse, før du sender.","Vul een beschrijving in voordat je verzendt."],
  ["Incident updated","Incidente actualizado","Incidente aggiornato","Incident mis à jour","Vorfall aktualisiert","Zaktualizowano incydent","Hændelse opdateret","Incident bijgewerkt"],
  ["Incident reported","Incidente notificado","Incidente segnalato","Incident signalé","Vorfall gemeldet","Zgłoszono incydent","Hændelse indberettet","Incident gemeld"],
  ["The incident could not be saved.","No se pudo guardar el incidente.","Impossibile salvare l’incidente.","Impossible d’enregistrer l’incident.","Der Vorfall konnte nicht gespeichert werden.","Nie udało się zapisać incydentu.","Hændelsen kunne ikke gemmes.","Het incident kon niet worden opgeslagen."],
  ["Edit Incident","Editar incidente","Modifica incidente","Modifier l’incident","Vorfall bearbeiten","Edytuj incydent","Redigér hændelse","Incident bewerken"],
  ["Record what happened and optionally link a job.","Describe lo sucedido y, si quieres, vincula un trabajo.","Descrivi l’accaduto e, se vuoi, collega un intervento.","Décrivez ce qui s’est passé et associez une intervention si nécessaire.","Beschreibe, was passiert ist, und verknüpfe bei Bedarf einen Auftrag.","Opisz, co się stało, i w razie potrzeby powiąż zlecenie.","Beskriv, hvad der skete, og tilknyt eventuelt en opgave.","Beschrijf wat er gebeurd is en koppel eventueel een opdracht."],
  ["Incident type","Tipo de incidente","Tipo di incidente","Type d’incident","Vorfallart","Typ incydentu","Hændelsestype","Type incident"],
  ["Describe what happened and any immediate action taken.","Describe lo sucedido y las medidas que se tomaron de inmediato.","Descrivi l’accaduto e le eventuali misure adottate subito.","Décrivez ce qui s’est passé et les mesures prises immédiatement.","Beschreibe, was passiert ist und welche Sofortmaßnahmen ergriffen wurden.","Opisz, co się stało i jakie działania podjęto od razu.","Beskriv, hvad der skete, og hvilke tiltag der straks blev iværksat.","Beschrijf wat er gebeurd is en welke maatregelen direct zijn genomen."],
  ["Related job (optional)","Trabajo relacionado (opcional)","Intervento collegato (facoltativo)","Intervention associée (facultatif)","Zugehöriger Auftrag (optional)","Powiązane zlecenie (opcjonalnie)","Relateret opgave (valgfrit)","Gerelateerde opdracht (optioneel)"],
  ["Cancel","Cancelar","Annulla","Annuler","Abbrechen","Anuluj","Annuller","Annuleren"],
  ["Saving…","Guardando…","Salvataggio…","Enregistrement…","Wird gespeichert…","Zapisywanie…","Gemmer…","Bezig met opslaan…"],
  ["Save Changes","Guardar cambios","Salva modifiche","Enregistrer les modifications","Änderungen speichern","Zapisz zmiany","Gem ændringer","Wijzigingen opslaan"],
  ["Submit Report","Enviar informe","Invia segnalazione","Envoyer le signalement","Meldung absenden","Wyślij zgłoszenie","Send indberetning","Melding verzenden"],
  ["accident","accidente","infortunio","accident","Unfall","wypadek","ulykke","ongeval"],
  ["damage","daño","danno","dommage","Schaden","uszkodzenie","skade","schade"],
  ["complaint","queja","reclamo","plainte","Beschwerde","skarga","klage","klacht"],
  ["other","otro","altro","autre","Sonstiges","inny","andet","overig"],
] as const;

const columns = { es: 1, it: 2, fr: 3, de: 4, pl: 5, da: 6, nl: 7 } as const;
const byKey = new Map<string, (typeof ownerSafetyMessages)[number]>(ownerSafetyMessages.map(row => [row[0], row]));
type Values = Readonly<Partial<Record<string, string | number>>>;

export function translateOwnerSafety(locale: string, message: string, values: Values = {}) {
  const suffix = message.endsWith(":") ? ":" : "";
  const row = byKey.get(suffix ? message.slice(0, -1) : message);
  if (!row) return translateOwner(locale, message, values);
  const language = locale.split("-")[0] ?? "en";
  const index = Object.hasOwn(columns, language) ? columns[language as keyof typeof columns] : 0;
  const translated = locale === "de-CH" ? row[index].replaceAll("ß", "ss") : row[index];
  const text = translated + (suffix && language === "fr" ? "\u00a0:" : suffix);
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(values, name) && values[name] !== undefined ? String(values[name]) : match,
  );
}
