# Sicurezza

Come teniamo al sicuro il sito, il database e i dati delle persone. Vale per chiunque lavori sul progetto, compresi gli assistenti AI.
Ultimo controllo completo: 14/12/2026 (controllo di Supabase, intestazioni, permessi, dipendenze, richieste verso altri siti).

## 01 Scopo

Il sito è pubblico, ma dietro ci sono un'area admin, un'area squadra con dati privati (date di nascita, paste, accessi) e una chat aperta a tutti.
Questa guida dice cosa non si fa mai, dove stanno i controlli e cosa verificare prima di ogni merge.

## 02 Principi

- **Il database decide i permessi**, non il browser: ogni tabella ha la RLS (Row Level Security, le regole su chi legge e chi scrive ogni riga) e le funzioni controllano il ruolo al loro interno.
- **Minimo privilegio:** ruoli `admin` (tutto), `stats` (diretta e grafiche), `team` (area squadra). Chi non è loggato legge solo i dati pubblici.
- **Pochi dati:** raccogliamo solo quello che serve (vedi la pagina `/privacy`, da aggiornare quando si raccoglie qualcosa di nuovo).
- **Niente servizi esterni senza motivo:** ogni nuovo dominio da cui il sito carica qualcosa va in privacy e, se traccia, dietro il consenso.

## 03 Accesso e permessi

- Login con **Supabase Auth** (email e password), cookie di sessione `httpOnly` gestiti da `@supabase/ssr`.
- Le pagine riservate passano dal proxy (`src/proxy.ts`: `/admin`, `/area-squadra`, `/giocatori`) e **ogni server action** chiama `requireAdmin()` o `requireStaff()` (`src/lib/admin/auth.ts`), direttamente o tramite `run()` in `src/lib/admin/actions.ts`.
- Le funzioni del database `security definer` che fanno cose da admin controllano `is_admin()` / `is_staff()` all'inizio (es. `admin_set_role`, `import_live_report`, `live_chat_moderate`, `set_stats_password`).
- Quelle chiamabili da chiunque sono volute: `is_admin()` e simili (per un visitatore rispondono `false`), `live_chat_send` (con filtri e limiti), `push_subscribe`/`push_unsubscribe`, `check_stats_password` e `stats_unlock_token` (limitate, vedi sotto), `check_stats_token`, `release_stats`.
- **Tifosi registrati** (Google o email con conferma): un account qui non ha nessun ruolo. La tabella `profiles` si scrive solo per il proprio `id` e solo nella colonna `nickname`; `delete_my_account()` cancella l'account e non vale per chi ha un ruolo. I redirect dopo il login accettano solo percorsi interni (`safeNext`).
- **Account veri sul sito di produzione non si creano per prova**: per provare l'area admin c'è il database locale (`docs/note/database-locale.md`).
- Da attivare nella dashboard di Supabase se il piano lo permette: *Leaked password protection* (rifiuta le password già finite in fughe di dati).

**Regola:** una server action nuova comincia sempre con `requireAdmin()`/`requireStaff()`; una funzione `security definer` nuova controlla il ruolo e ha `set search_path`.

## 04 Variabili e segreti

- La **chiave service role** di Supabase sta solo in `.env.local` (sul server di casa) e nei secrets di GitHub Actions. Mai su Vercel, mai nel codice del sito, mai in chat o nei commit. Il codice in `src/` non la usa: la usano solo gli script.
- Su Vercel ci sono solo variabili pubbliche (`NEXT_PUBLIC_*`: URL e chiave anon di Supabase, ID di Clarity) e `REVALIDATE_SECRET`.
- Il repository è **pubblico**: niente chiavi, password, email private o dati personali nei file. Quello che serve al browser lo dà una route (es. `src/app/head-basket/config.json/route.ts`).
- `.env*` e `data/private/` sono in `.gitignore`. Prima di ogni commit: `git status` e controllo dei file nuovi.
- Se una chiave finisce per sbaglio in un commit: si **ruota subito** (nuova chiave su Supabase o Vercel), poi si toglie dal codice. Cancellare il commit non basta.

## 05 Protezione dei dati

- Validazione degli input con **zod** nelle server action e **vincoli nel database** (lunghezze, valori ammessi) per tutto ciò che si può scrivere senza account (feedback, chat).
- Query solo tramite il client di Supabase (niente SQL composto a mano con i dati dell'utente).
- Tutto passa in HTTPS; Vercel aggiunge HSTS (il browser usa sempre HTTPS).
- Date di nascita e dati dell'area squadra: solo in `private_profiles`, leggibili da chi entra nell'area squadra. Gli originali in `data/private/`, fuori da GitHub.
- Messaggi d'errore generici verso il pubblico ("Invio non riuscito, riprova"), mai dettagli del database.
- **Backup:** il piano gratuito di Supabase non dà backup scaricabili. Le migration ricostruiscono la struttura, gli script di import i dati storici; per i dati inseriti a mano (diretta, admin) conviene un dump periodico dal server di casa (da organizzare).

## 06 API e backend

- **Limiti contro gli abusi** (nel database, così valgono anche chiamando direttamente l'API):
  - chat: un messaggio ogni 3 secondi e 8 al minuto per telefono, filtro parolacce e link, blocco del telefono;
  - feedback: al massimo 20 messaggi in 10 minuti da tutto il sito, più il campo trappola (honeypot) per i bot;
  - password delle statistiche: dopo 20 tentativi sbagliati in 10 minuti la verifica si ferma per qualche minuto. Il cookie di sblocco contiene un gettone (l'impronta salata della password), non la password.
- `/api/revalidate` è protetta da `REVALIDATE_SECRET`, confrontato in tempo costante.
- **Intestazioni di sicurezza** (`next.config.ts`): il sito non si apre dentro siti altrui (`frame-ancestors 'self'`, `X-Frame-Options`), niente "indovinare" il tipo dei file (`nosniff`), `Referrer-Policy`, niente fotocamera, microfono o posizione (`Permissions-Policy`).
- Da valutare più avanti: una Content-Security-Policy completa per gli script (richiede i nonce di Next.js e va provata pagina per pagina).

## 07 Dipendenze e infrastruttura

- Prima di ogni PR che tocca `package.json`: `npm audit --omit=dev`. Le vulnerabilità di sole librerie di sviluppo si valutano caso per caso (oggi: `uuid` tramite `exceljs`, accettata). Mai `npm audit fix --force` senza leggere cosa cambia.
- Niente librerie nuove se una già presente basta; quelle nuove devono essere mantenute e diffuse.
- Hosting su Vercel (HTTPS e HSTS automatici), database Supabase in Irlanda (UE).
- **Prima di pubblicare una pagina nuova:** controllare che non carichi nulla da altri domini prima del consenso (font compresi: i nostri sono in `src/app/fonts`, mai da Google Fonts). Oggi, senza consenso, il sito chiama solo il nostro Supabase e Vercel.
- Controllo periodico: *Advisors → Security* nella dashboard di Supabase (o il tool `get_advisors`).

## 08 Segnalare un problema

- Chi trova una falla scrive a **aleandroalushi@gmail.com**, non in pubblico (niente issue su GitHub, niente chat).
- Nel messaggio: cosa succede, come rifarlo, che pagina.
- Chi gestisce il sito risponde appena possibile, chiude la falla, ruota le chiavi se serve e, se sono stati toccati dati personali, valuta se avvisare le persone e il Garante (entro 72 ore, come chiede il GDPR).

## Prima di ogni merge

- [ ] Server action nuove: `requireAdmin()`/`requireStaff()`
- [ ] Tabelle nuove: RLS attiva e policy scritte; funzioni `security definer` con controllo del ruolo e `search_path`
- [ ] Nessun segreto o dato personale nei file
- [ ] Input validati (zod) e vincoli nel database
- [ ] Nessun nuovo dominio esterno senza aggiornare `/privacy` (e il consenso, se traccia)
- [ ] `npm audit --omit=dev`, typecheck, lint e test
