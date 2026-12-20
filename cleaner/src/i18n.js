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
  "Set a new password": ["Elige una contraseña nueva", "Imposta una nuova password", "Choisissez un nouveau mot de passe", "Lege ein neues Passwort fest", "Ustaw nowe hasło", "Vælg en ny adgangskode", "Stel een nieuw wachtwoord in"],
  "Reset your password": ["Restablecer contraseña", "Reimposta la password", "Réinitialisez votre mot de passe", "Passwort zurücksetzen", "Zresetuj hasło", "Nulstil din adgangskode", "Stel je wachtwoord opnieuw in"],
  "Checking the reset link…": ["Comprobando el enlace de restablecimiento…", "Verifica del link di ripristino…", "Vérification du lien de réinitialisation…", "Der Link zum Zurücksetzen wird geprüft…", "Sprawdzanie linku do resetowania…", "Kontrollerer nulstillingslinket…", "De resetlink wordt gecontroleerd…"],
  "This link is invalid or has expired. Request a new link below.": ["Este enlace no es válido o ha caducado. Solicita otro abajo.", "Il link non è valido o è scaduto. Richiedine uno nuovo qui sotto.", "Ce lien est invalide ou a expiré. Demandez-en un nouveau ci-dessous.", "Dieser Link ist ungültig oder abgelaufen. Fordere unten einen neuen an.", "Link jest nieprawidłowy lub wygasł. Poproś poniżej o nowy.", "Linket er ugyldigt eller udløbet. Bed om et nyt nedenfor.", "Deze link is ongeldig of verlopen. Vraag hieronder een nieuwe aan."],
  "Password updated. Sign in with your new password.": ["Contraseña actualizada. Inicia sesión con tu nueva contraseña.", "Password aggiornata. Accedi con la nuova password.", "Mot de passe mis à jour. Connectez-vous avec le nouveau mot de passe.", "Passwort aktualisiert. Melde dich mit deinem neuen Passwort an.", "Hasło zostało zmienione. Zaloguj się nowym hasłem.", "Adgangskoden er opdateret. Log ind med din nye adgangskode.", "Wachtwoord bijgewerkt. Log in met je nieuwe wachtwoord."],
  "If that email has an account, check your inbox and spam folder for a reset link.": ["Si ese correo está asociado a una cuenta, busca el enlace en la bandeja de entrada y en el correo no deseado.", "Se l’e-mail è associata a un account, cerca il link nella posta in arrivo e nello spam.", "Si cette adresse est associée à un compte, vérifiez votre boîte de réception et vos indésirables.", "Wenn zu dieser E-Mail-Adresse ein Konto gehört, prüfe den Posteingang und den Spam-Ordner auf den Link.", "Jeśli konto istnieje dla tego adresu, sprawdź skrzynkę odbiorczą i spam.", "Hvis e-mailen er tilknyttet en konto, skal du tjekke indbakken og spam for et link.", "Als er een account bij dit adres hoort, controleer dan je inbox en spam op een resetlink."],
  "Save password": ["Guardar contraseña", "Salva password", "Enregistrer le mot de passe", "Passwort speichern", "Zapisz hasło", "Gem adgangskode", "Wachtwoord opslaan"],
  "Send reset link": ["Enviar enlace de restablecimiento", "Invia il link di ripristino", "Envoyer le lien de réinitialisation", "Link zum Zurücksetzen senden", "Wyślij link do resetowania", "Send nulstillingslink", "Verstuur resetlink"],
  "Back to sign in": ["Volver al inicio de sesión", "Torna all’accesso", "Retour à la connexion", "Zurück zur Anmeldung", "Wróć do logowania", "Tilbage til login", "Terug naar inloggen"],
  "Use at least 12 characters and type the same password in both fields.": ["Usa al menos 12 caracteres y escribe la misma contraseña en ambos campos.", "Usa almeno 12 caratteri e inserisci la stessa password in entrambi i campi.", "Utilisez au moins 12 caractères et saisissez le même mot de passe dans les deux champs.", "Verwende mindestens 12 Zeichen und gib dasselbe Passwort in beide Felder ein.", "Użyj co najmniej 12 znaków i wpisz to samo hasło w obu polach.", "Brug mindst 12 tegn, og indtast den samme adgangskode i begge felter.", "Gebruik minstens 12 tekens en vul in beide velden hetzelfde wachtwoord in."],
  "This reset session is no longer active. Request a new link.": ["La sesión de restablecimiento ya no está activa. Solicita un enlace nuevo.", "La sessione di ripristino non è più attiva. Richiedi un nuovo link.", "Cette session de réinitialisation n’est plus active. Demandez un nouveau lien.", "Diese Sitzung zum Zurücksetzen ist nicht mehr aktiv. Fordere einen neuen Link an.", "Sesja resetowania nie jest już aktywna. Poproś o nowy link.", "Denne nulstillingssession er ikke længere aktiv. Bed om et nyt link.", "Deze resetsessie is niet meer actief. Vraag een nieuwe link aan."],
  "Could not save the new password. Choose a different password or request a fresh link.": ["No se ha podido guardar la nueva contraseña. Elige otra o solicita un nuevo enlace.", "Impossibile salvare la nuova password. Scegline un’altra oppure richiedi un nuovo link.", "Impossible d’enregistrer le nouveau mot de passe. Choisissez-en un autre ou demandez un nouveau lien.", "Das neue Passwort konnte nicht gespeichert werden. Wähle ein anderes oder fordere einen neuen Link an.", "Nie udało się zapisać nowego hasła. Wybierz inne lub poproś o nowy link.", "Kunne ikke gemme den nye adgangskode. Vælg en anden, eller bed om et nyt link.", "Het nieuwe wachtwoord kon niet worden opgeslagen. Kies een ander wachtwoord of vraag een nieuwe link aan."],
  "Could not request a reset email. Please try again later.": ["No se ha podido solicitar el correo de restablecimiento. Inténtalo más tarde.", "Impossibile richiedere l’e-mail di ripristino. Riprova più tardi.", "Impossible de demander l’e-mail de réinitialisation. Réessayez plus tard.", "Die E-Mail zum Zurücksetzen konnte nicht angefordert werden. Versuche es später erneut.", "Nie udało się zamówić wiadomości z linkiem do resetowania. Spróbuj ponownie później.", "Kunne ikke anmode om en nulstillingsmail. Prøv igen senere.", "De resetmail kon niet worden aangevraagd. Probeer het later opnieuw."],

  "Cleaner sign in": ["Acceso del personal de limpieza", "Accesso addetti alle pulizie", "Connexion du personnel de nettoyage", "Anmeldung für Reinigungskräfte", "Logowanie personelu sprzątającego", "Login for rengøringspersonale", "Inloggen voor schoonmakers"],
  "Create account": ["Crear cuenta", "Crea un account", "Créer un compte", "Konto erstellen", "Utwórz konto", "Opret konto", "Account aanmaken"],
  "Remember me": ["Recordarme", "Ricordami", "Se souvenir de moi", "Angemeldet bleiben", "Zapamiętaj mnie", "Husk mig", "Onthoud mij"],
  "Please wait…": ["Espera un momento…", "Attendi…", "Veuillez patienter…", "Bitte warten…", "Poczekaj…", "Vent venligst…", "Even geduld…"],
  "No account yet? Create one": ["¿No tienes cuenta? Crea una", "Non hai un account? Creane uno", "Pas encore de compte ? Créez-en un", "Noch kein Konto? Jetzt erstellen", "Nie masz konta? Utwórz je", "Ingen konto endnu? Opret en", "Nog geen account? Maak er een aan"],
  "Already have an account? Sign in": ["¿Ya tienes cuenta? Inicia sesión", "Hai già un account? Accedi", "Vous avez déjà un compte ? Connectez-vous", "Schon ein Konto? Melde dich an", "Masz już konto? Zaloguj się", "Har du allerede en konto? Log ind", "Heb je al een account? Log in"],
  "Check your email to confirm your account.": ["Confirma tu cuenta desde el correo que te enviamos.", "Controlla l’e-mail per confermare l’account.", "Consultez vos e-mails pour confirmer votre compte.", "Bestätige dein Konto über die E-Mail in deinem Postfach.", "Sprawdź pocztę, aby potwierdzić konto.", "Tjek din e-mail for at bekræfte din konto.", "Controleer je e-mail om je account te bevestigen."],
  "Email ou senha incorretos": ["Correo electrónico o contraseña incorrectos", "E-mail o password errati", "Adresse e-mail ou mot de passe incorrect", "E-Mail-Adresse oder Passwort falsch", "Nieprawidłowy adres e-mail lub hasło", "Forkert e-mail eller adgangskode", "Onjuist e-mailadres of wachtwoord"],
  "Your account does not have an active workspace profile.": ["Tu cuenta no tiene un perfil activo en este espacio de trabajo.", "Il tuo account non ha un profilo attivo nell’area di lavoro.", "Votre compte ne possède pas de profil actif dans cet espace de travail.", "Dein Konto hat kein aktives Profil in diesem Arbeitsbereich.", "Twoje konto nie ma aktywnego profilu w obszarze roboczym.", "Din konto har ingen aktiv profil i arbejdsområdet.", "Je account heeft geen actief profiel in de werkomgeving."],
  "Unable to sign in. Please try again.": ["No se ha podido iniciar sesión. Inténtalo de nuevo.", "Impossibile accedere. Riprova.", "Connexion impossible. Réessayez.", "Anmeldung fehlgeschlagen. Bitte versuche es erneut.", "Nie udało się zalogować. Spróbuj ponownie.", "Kunne ikke logge ind. Prøv igen.", "Inloggen is niet gelukt. Probeer opnieuw."],
  "Your email was confirmed but the workspace is not available. Please try signing in again.": ["Tu correo está confirmado, pero el espacio de trabajo no está disponible. Vuelve a iniciar sesión.", "E-mail confermata, ma l’area di lavoro non è disponibile. Prova ad accedere di nuovo.", "Votre adresse est confirmée, mais l’espace de travail est indisponible. Réessayez de vous connecter.", "Deine E-Mail-Adresse ist bestätigt, aber der Arbeitsbereich ist nicht verfügbar. Melde dich erneut an.", "Adres e-mail został potwierdzony, ale obszar roboczy nie jest dostępny. Spróbuj zalogować się ponownie.", "Din e-mail er bekræftet, men arbejdsområdet er ikke tilgængeligt. Prøv at logge ind igen.", "Je e-mailadres is bevestigd, maar de werkomgeving is niet beschikbaar. Probeer opnieuw in te loggen."],
  "Set your Cleaner password": ["Elige tu contraseña de personal de limpieza", "Imposta la password per il personale di pulizia", "Créez votre mot de passe pour l’espace nettoyage", "Lege dein Passwort als Reinigungskraft fest", "Ustaw hasło do konta pracownika sprzątającego", "Vælg din adgangskode som rengøringsmedarbejder", "Stel je wachtwoord als schoonmaker in"],
  "Opening your invitation…": ["Abriendo tu invitación…", "Apertura dell’invito…", "Ouverture de votre invitation…", "Deine Einladung wird geöffnet…", "Otwieranie zaproszenia…", "Åbner din invitation…", "Je uitnodiging wordt geopend…"],
  "Open the original invitation email, or ask your manager for a new link.": ["Abre el correo de invitación original o pide un enlace nuevo a tu responsable.", "Apri l’e-mail di invito originale oppure chiedi un nuovo link al tuo responsabile.", "Ouvrez l’e-mail d’invitation d’origine ou demandez un nouveau lien à votre responsable.", "Öffne die ursprüngliche Einladungs-E-Mail oder bitte deine Leitung um einen neuen Link.", "Otwórz oryginalną wiadomość z zaproszeniem lub poproś kierownika o nowy link.", "Åbn den oprindelige invitation i din e-mail, eller bed din leder om et nyt link.", "Open de oorspronkelijke uitnodigingsmail of vraag je leidinggevende om een nieuwe link."],
  "New password (at least 10 characters)": ["Nueva contraseña (al menos 10 caracteres)", "Nuova password (almeno 10 caratteri)", "Nouveau mot de passe (10 caractères minimum)", "Neues Passwort (mindestens 10 Zeichen)", "Nowe hasło (co najmniej 10 znaków)", "Ny adgangskode (mindst 10 tegn)", "Nieuw wachtwoord (minstens 10 tekens)"],
  "Confirm password": ["Confirmar contraseña", "Conferma password", "Confirmer le mot de passe", "Passwort bestätigen", "Potwierdź hasło", "Bekræft adgangskode", "Bevestig wachtwoord"],
  "Set my password": ["Guardar mi contraseña", "Imposta la mia password", "Enregistrer mon mot de passe", "Mein Passwort festlegen", "Zapisz moje hasło", "Gem min adgangskode", "Sla mijn wachtwoord op"],
  "Go to Cleaner sign-in": ["Ir al acceso del personal de limpieza", "Vai all’accesso addetti alle pulizie", "Accéder à l’espace de connexion du personnel", "Zur Anmeldung für Reinigungskräfte", "Przejdź do logowania personelu sprzątającego", "Gå til login for rengøringspersonale", "Ga naar de inlogpagina voor schoonmakers"],
  "The passwords must match.": ["Las contraseñas deben coincidir.", "Le password devono coincidere.", "Les mots de passe doivent être identiques.", "Die Passwörter müssen übereinstimmen.", "Hasła muszą być identyczne.", "Adgangskoderne skal være ens.", "De wachtwoorden moeten overeenkomen."],
  "Unable to confirm activation. Try signing in, or contact your manager.": ["No se ha podido confirmar la activación. Intenta iniciar sesión o contacta con tu responsable.", "Impossibile confermare l’attivazione. Prova ad accedere o contatta il tuo responsabile.", "Impossible de confirmer l’activation. Essayez de vous connecter ou contactez votre responsable.", "Die Aktivierung konnte nicht bestätigt werden. Melde dich an oder wende dich an deine Leitung.", "Nie udało się potwierdzić aktywacji. Spróbuj się zalogować lub skontaktuj się z kierownikiem.", "Aktiveringen kunne ikke bekræftes. Prøv at logge ind, eller kontakt din leder.", "Activering kon niet worden bevestigd. Probeer in te loggen of neem contact op met je leidinggevende."],
  "Your password was saved. Sign in to CleanMa with your email and new password.": ["Se ha guardado tu contraseña. Entra en CleanMa con tu correo y la nueva contraseña.", "Password salvata. Accedi a CleanMa con la tua e-mail e la nuova password.", "Votre mot de passe a été enregistré. Connectez-vous à CleanMa avec votre adresse e-mail et votre nouveau mot de passe.", "Dein Passwort wurde gespeichert. Melde dich mit deiner E-Mail-Adresse und deinem neuen Passwort bei CleanMa an.", "Hasło zostało zapisane. Zaloguj się do CleanMa przy użyciu adresu e-mail i nowego hasła.", "Din adgangskode er gemt. Log ind på CleanMa med din e-mail og nye adgangskode.", "Je wachtwoord is opgeslagen. Log in bij CleanMa met je e-mailadres en nieuwe wachtwoord."],
  "Your password was saved. Please sign in below.": ["Se ha guardado tu contraseña. Inicia sesión abajo.", "Password salvata. Accedi qui sotto.", "Votre mot de passe a été enregistré. Connectez-vous ci-dessous.", "Dein Passwort wurde gespeichert. Melde dich unten an.", "Hasło zostało zapisane. Zaloguj się poniżej.", "Din adgangskode er gemt. Log ind nedenfor.", "Je wachtwoord is opgeslagen. Log hieronder in."],
  "Unable to confirm activation. Try signing in, or reopen your invitation and try again.": ["No se ha podido confirmar la activación. Intenta iniciar sesión o vuelve a abrir tu invitación e inténtalo de nuevo.", "Impossibile confermare l’attivazione. Prova ad accedere oppure riapri l’invito e riprova.", "Impossible de confirmer l’activation. Essayez de vous connecter ou rouvrez votre invitation et réessayez.", "Die Aktivierung konnte nicht bestätigt werden. Melde dich an oder öffne deine Einladung erneut.", "Nie udało się potwierdzić aktywacji. Spróbuj się zalogować albo ponownie otwórz zaproszenie.", "Aktiveringen kunne ikke bekræftes. Prøv at logge ind, eller åbn din invitation igen.", "Activering kon niet worden bevestigd. Probeer in te loggen of open je uitnodiging opnieuw."],
  "CleanMa employee workspace": ["Espacio de trabajo del personal de CleanMa", "Area di lavoro dipendenti CleanMa", "Espace de travail du personnel CleanMa", "CleanMa-Arbeitsbereich für Mitarbeitende", "Obszar roboczy pracownika CleanMa", "CleanMa-arbejdsområde for medarbejdere", "CleanMa-werkomgeving voor medewerkers"],
  "Restoring your session…": ["Restaurando tu sesión…", "Ripristino della sessione…", "Restauration de votre session…", "Deine Sitzung wird wiederhergestellt…", "Przywracanie sesji…", "Gendanner din session…", "Je sessie wordt hersteld…"],
  "Unable to verify your workspace. Your session has been kept. Please try again.": ["No se ha podido verificar tu espacio de trabajo. Tu sesión sigue activa. Inténtalo de nuevo.", "Impossibile verificare l’area di lavoro. La sessione è stata mantenuta. Riprova.", "Impossible de vérifier l’espace de travail. Votre session a été conservée. Réessayez.", "Dein Arbeitsbereich konnte nicht überprüft werden. Deine Sitzung bleibt bestehen. Versuche es erneut.", "Nie udało się zweryfikować obszaru roboczego. Sesja została zachowana. Spróbuj ponownie.", "Arbejdsområdet kunne ikke bekræftes. Din session er bevaret. Prøv igen.", "De werkomgeving kon niet worden geverifieerd. Je sessie is behouden. Probeer opnieuw."],
  "Unable to verify your workspace. Please try again.": ["No se ha podido verificar tu espacio de trabajo. Inténtalo de nuevo.", "Impossibile verificare l’area di lavoro. Riprova.", "Impossible de vérifier l’espace de travail. Réessayez.", "Dein Arbeitsbereich konnte nicht überprüft werden. Versuche es erneut.", "Nie udało się zweryfikować obszaru roboczego. Spróbuj ponownie.", "Arbejdsområdet kunne ikke bekræftes. Prøv igen.", "De werkomgeving kon niet worden geverifieerd. Probeer opnieuw."],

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
