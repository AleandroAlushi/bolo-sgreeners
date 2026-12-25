# Squadra, staff e area squadra

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Area squadra: calendario e paste (dal 25/11/2026)

- **Calendario mensile** (frecce per cambiare mese): allenamenti con orario (lunedì 22:00–23:30, giovedì 21:30–23:00, colonna `training_schedule.times`), partite con orario e durata ipotizzata di 1h30, "Auguri <soprannome>!", paste e pause. Codice: `src/components/team-calendar.tsx`, `src/lib/domain/team-calendar.ts`.
- **Pause:** Natale (24/12–6/1) e Pasqua (25–30/3/2027), come le scuole dell'Emilia-Romagna, perché ci si allena in una scuola. Le vacanze scolastiche si aggiungono in *Admin → Area squadra*.
- **Turni delle paste 2026-27** (decisi con l'utente, migration `20261125000400`): 3 per mese da dicembre a maggio. Vicino al compleanno chi lo compie in stagione (Teo 7/12, Simo 21/1, Macca 25/2, Dede 22/3, Triso 5/4); gli altri (compleanno già passato o estivo) riempiono i mesi: Peppo 10/12, Speedy 17/12, Pony 7/1, King 14/1, Bertuz 4/2, Sammy 15/2, Biolco 4/3, Giamma 11/3, J 15/4 (a marzo forse non è a Bologna), Cesare 26/4, Caro 6/5, Aleandro 17/5, Marçelo 27/5. Già portate: Cassa e Chicco.
  - Il giorno delle paste resta `paste_day` ("mm-gg"); se diventa giorno di partita (es. playoff), il turno slitta da solo al primo allenamento libero.
  - **Portate:** casella "Paste portate nel <stagione>" nella scheda del giocatore o dello staff in Admin (`private_profiles.paste_done_season`).
  - **Tutti i turni insieme (dal 12/12/2026):** *Admin → Area squadra → Turni delle paste*: una riga per persona, in ordine di turno, con giorno (gg/mm), "Portate" ed "Esente"; si salva tutto con un pulsante e si scrivono solo le righe cambiate (`savePasteTurns`).
  - **Paste extra (dal 12/12/2026):** oltre al turno dell'anno, per espulsioni, tecnici o feste (la prima: Simo espulso, poi Giamma e Simo insieme per tecnico ed espulsione). *Admin → Area squadra → Paste extra*: giorno fisso (proposto il primo allenamento libero), una o più persone, motivo, "Portate". Non spostano i turni normali. Tabella `paste_extras` (`player_ids`/`staff_ids`); nell'area squadra compaiono con la scritta "extra" nei turni, nel calendario, nel messaggio WhatsApp e nell'immagine (`withExtras` in `src/lib/domain/paste.ts`).
- **WhatsApp:** nella sezione dei turni, "Messaggio" (testo con i mesi in grassetto) e "Immagine" (storia 1080×1920 da `/grafiche/paste`, solo per chi entra nell'area squadra).
- **Compleanni** da gennaio a dicembre, divisi per mese.
- Soprannomi dello staff in `staff_members.nickname` (Peppo, Cassa, Ceso).
- **Playoff:** a fine novembre 2026 il CSI non li ha ancora pubblicati; negli anni scorsi quarti ad aprile, semifinali a metà maggio, finale a inizio giugno.

## Giocatori e staff

- **Staff:** in tutte le stagioni Pietro Venturi è dirigente accompagnatore e Aleandro Alushi fa le statistiche.
- **Chi è giocatore e staff** (oggi Aleandro) è una persona sola: `staff_members.player_id` lo collega al giocatore.
  - Nella pagina *Giocatori* sta tra i giocatori, con "Staff · ruolo"; sotto c'è la sezione *Staff* con gli altri.
  - Il suo profilo conta e mostra anche le stagioni da staff, con le loro foto e video.
  - **2026-27:** è nel roster con il **69** ma **non attivo** (dal 13/12/2026, gioca quando mancano giocatori): c'è nella diretta (non spuntato in automatico tra i convocati), nel box score e nelle statistiche, ma non ha la figurina nella pagina Squadra. Regola generale: chi non è attivo nel roster non compare nella pagina Squadra.
