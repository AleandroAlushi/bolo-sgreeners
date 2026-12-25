# Privacy, account e sicurezza

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Privacy, cookie, analytics e sicurezza (dal 14/12/2026)

- **Titolare dei dati:** Aleandro Alushi (non esiste un'associazione), contatto la sua email. Pagina `/privacy` (`src/app/(site)/privacy/page.tsx`): va aggiornata, con la data, ogni volta che il sito raccoglie dati nuovi o usa un servizio esterno nuovo (es. la registrazione per i pronostici).
- **Vercel Web Analytics e Speed Insights** (nel layout principale): senza cookie, niente consenso. Vanno accesi una volta nella dashboard di Vercel (Analytics e Speed Insights → Enable).
- **Microsoft Clarity**: solo con il consenso, mai in `/admin` e `/area-squadra`. Parte solo se su Vercel c'è `NEXT_PUBLIC_CLARITY_ID`; senza, niente banner. Nella dashboard di Clarity va messo il mascheramento "Strict".
- **Banner dei cookie** (`src/components/cookie-consent.tsx`, `src/lib/consent.ts`): "Rifiuta" uguale ad "Accetta", la X vale come rifiuto, la scelta dura 6 mesi, si cambia da "Preferenze cookie" nel footer (ora visibile anche dal telefono). Aggiungendo un servizio che traccia: alzare `CONSENT_VERSION`, così il banner ricompare a tutti.
- **Niente partita IVA**: non è un'attività. I font sono già nel sito (nessuna richiesta a Google).
- **Profili dei tifosi (base per i pronostici):** `/accedi` (Google, oppure email e password con conferma), `/account` (soprannome, password, esci, elimina account), icona del profilo nell'intestazione. Tabella `profiles` (soprannome pubblico, unico, filtrato con `chat_is_offensive`; date di conferma 14 anni e privacy), funzione `delete_my_account` (non vale per chi ha un ruolo). Codice in `src/lib/account/`, route `src/app/auth/callback` (Google) e `src/app/auth/conferma` (link delle email). Niente Apple: serve l'Apple Developer Program (99 €/anno), scelta dell'utente.
  - **Configurazione nella dashboard di Supabase** (Authentication):
    - *Sign In / Providers → Email*: registrazioni aperte, "Confirm email" attivo, password minima 8.
    - *Pulsante Google*: è quello ufficiale di Google (`src/components/account/google-sign-in.tsx`, ID token + `signInWithIdToken`), così la finestra mostra "per continuare su bolo-sgreeners.vercel.app" e non l'indirizzo di Supabase. Serve `NEXT_PUBLIC_GOOGLE_CLIENT_ID` su Vercel e ogni dominio del sito tra le *Origini JavaScript autorizzate* del client (gli asterischi non valgono: le anteprime vanno aggiunte per intero). Senza, resta il pulsante di riserva che passa da Supabase.
    - *Providers → Google*: Client ID e Secret dal progetto Google Cloud (OAuth, tipo "Applicazione web", URI di reindirizzamento `https://vszjqlfgxegxcayzqchx.supabase.co/auth/v1/callback`, schermata di consenso con il link a `/privacy`).
    - *URL Configuration*: Site URL `https://bolo-sgreeners.vercel.app`; Redirect URLs `https://bolo-sgreeners.vercel.app/**`, `https://bolo-sgreeners-git-*-aleandrini.vercel.app/**`, `http://100.111.155.39:3010/**`.
    - *SMTP*: Gmail (`smtp.gmail.com`, porta 587, utente aleandroalushi@gmail.com, password = "password per le app" di Google, non quella vera), mittente "Bolo Sgreeners". Limite circa 500 email al giorno. Brevo provato e scartato il 14/12/2026: con un mittente @gmail.com le email verso Gmail/Outlook/Yahoo vengono bloccate (DMARC). Per un mittente "vero" (es. noreply@bolosgreeners.it) serve un dominio, da collegare a Brevo. Il servizio email interno di Supabase manda solo a pochi indirizzi autorizzati.
    - *Email Templates*: i link usano `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` (conferma) e `...&type=recovery` (password), così funzionano anche aprendo l'email su un altro telefono e sulle anteprime.
  - Le prove vere (registrazione, email) si fanno sull'anteprima della PR con il proprio account: account di prova sul database di produzione non se ne creano.
- **Sicurezza:** regole e controlli in `docs/SECURITY.md`. Il 14/12/2026: intestazioni di sicurezza in `next.config.ts`, limite ai tentativi della password delle statistiche (il cookie ora ha un gettone, non la password) e al feedback, `npm audit fix` (css-what).
