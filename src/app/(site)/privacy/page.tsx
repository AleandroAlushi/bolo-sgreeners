import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy e cookie",
  description: "Quali dati tratta il sito dei Bolo Sgreeners, perché, per quanto tempo e come chiederne la cancellazione.",
};

/*
 * Informativa privacy e cookie. Va aggiornata (con la data) quando il sito inizia a trattare dati
 * nuovi: un servizio esterno, un modulo, la registrazione. L'elenco dei dati segue il codice:
 * feedback (tabella feedback), chat della diretta (live_chat_messages, codice casuale sul telefono),
 * gioco del tiro (tiro_prove, tiro_bolo, codice casuale sul telefono; carriera solo in localStorage),
 * notifiche (push_subscriptions), login e profili (Supabase Auth, profiles; Google; email inviate da Gmail),
 * Vercel Web Analytics, Microsoft Clarity.
 */
const UPDATED = "26 dicembre 2026";
const OWNER = "Aleandro Alushi";
const EMAIL = "aleandroalushi@gmail.com";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="display text-3xl leading-none">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-muted [&_b]:font-semibold [&_b]:text-text [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  );
}

export default function PrivacyPage() {
  const mail = (
    <a href={`mailto:${EMAIL}`} className="text-text underline underline-offset-2">
      {EMAIL}
    </a>
  );
  return (
    <div className="mx-auto max-w-2xl py-4">
      <p className="eyebrow text-secondary">Aggiornata il {UPDATED}</p>
      <h1 className="display mt-1 text-5xl leading-none">Privacy e cookie</h1>
      <p className="mt-3 text-muted">
        Bolo Sgreeners è una squadra amatoriale di basket CSI di Bologna. Questo sito non vende niente e non fa pubblicità. Qui spieghiamo in
        modo semplice quali dati tratta, perché e cosa puoi chiedere.
      </p>

      <Section title="Chi è il titolare">
        <p>
          Il titolare del trattamento è <b>{OWNER}</b>, che gestisce il sito. Per qualsiasi domanda o richiesta sui tuoi dati scrivi a {mail}.
        </p>
      </Section>

      <Section title="Cosa raccogliamo e perché">
        <ul>
          <li>
            <b>Visite al sito.</b> Usiamo Vercel Web Analytics e Speed Insights per sapere quante persone visitano le pagine, da che tipo di
            dispositivo e quanto è veloce il sito. Non usano cookie e non ci permettono di riconoscerti: ogni visitatore è contato con un codice
            che cambia ogni giorno. Base: il nostro interesse a far funzionare bene il sito.
          </li>
          <li>
            <b>Funzionamento e sicurezza.</b> Il sito è ospitato da Vercel, che come ogni server registra per pochi giorni l&apos;indirizzo IP e il
            browser di chi si collega, per proteggere il sito da abusi.
          </li>
          <li>
            <b>Microsoft Clarity, solo con il tuo consenso.</b> Se accetti, registra in forma anonima come si usa il sito (dove si tocca, fin dove
            si scorre, dove qualcosa non funziona), con i campi di testo nascosti. Non è mai attivo nelle pagine riservate (area squadra e admin).
            Le registrazioni restano 30 giorni, i dati aggregati fino a 13 mesi. Se rifiuti non parte niente.
          </li>
          <li>
            <b>Chat della diretta.</b> Se scrivi, salviamo il nome che scegli, il messaggio, l&apos;orario e un codice casuale creato sul tuo
            telefono, che serve solo a limitare lo spam e a bloccare chi insulta. Non salviamo il tuo indirizzo IP. I messaggi sono visibili a
            tutti durante la diretta.
          </li>
          <li>
            <b>Il gioco Solo retina.</b> La carriera resta solo sul tuo telefono. Se giochi una sfida o una partita online salviamo il nome
            che scegli, il giocatore, i tuoi tiri con l&apos;orario e un codice casuale creato sul tuo telefono, che serve a riconoscerti. Nome e punti si
            vedono nelle sfide e nella classifica. Le sfide si cancellano dopo circa 60 giorni, le partite online dopo circa 30 giorni senza mosse; puoi
            togliere tutto subito dalla classifica del gioco.
          </li>
          <li>
            <b>Feedback.</b> Se ci mandi un&apos;idea o una segnalazione, salviamo il messaggio, la pagina da cui scrivi, il tipo di browser e, solo
            se lo scrivi tu, un contatto per risponderti. Li legge solo l&apos;admin.
          </li>
          <li>
            <b>Notifiche.</b> Se le attivi, salviamo l&apos;indirizzo tecnico che il tuo browser ci dà per mandarle e il tipo di dispositivo. Le
            spegni quando vuoi dallo stesso pulsante o dalle impostazioni del telefono, e l&apos;iscrizione si cancella.
          </li>
          <li>
            <b>Profilo del sito.</b> Se ti registri salviamo la tua email, il soprannome che scegli (visibile agli altri tifosi sul
            sito), la data di iscrizione e quando hai confermato di avere almeno 14 anni e di aver letto questa pagina. Con email e
            password, la password è salvata cifrata e nessuno può leggerla. Con Google riceviamo da Google solo nome, email e foto del
            profilo: la foto non la usiamo. Il pulsante di Google nella pagina di accesso lo carica Google stesso. Le email di conferma e per cambiare password partono dal nostro indirizzo Gmail. Base: il servizio che ci chiedi
            registrandoti.
          </li>
          <li>
            <b>Accesso riservato.</b> Chi entra nell&apos;area squadra o nell&apos;admin usa un account con email e password, gestito da Supabase.
          </li>
          <li>
            <b>Giocatori e staff.</b> Pubblichiamo nomi, soprannomi, numeri di maglia, statistiche, foto, caricature e video della squadra. I dati
            privati (per esempio le date di nascita) sono visibili solo a chi entra nell&apos;area squadra. Se compari sul sito e vuoi togliere
            qualcosa, scrivici.
          </li>
        </ul>
      </Section>

      <Section title="Cookie e memoria del telefono">
        <p>
          Senza il tuo consenso usiamo solo strumenti <b>tecnici</b>, che servono a far funzionare il sito e non ti tracciano:
        </p>
        <ul>
          <li>i cookie dell&apos;accesso, se entri nel tuo profilo o nell&apos;area riservata;</li>
          <li>
            la memoria del browser (localStorage) per ricordare le novità già viste, il nome e il codice della chat e del
            gioco, i tuoi progressi nel gioco, i minigiochi sbloccati e la tua scelta sui cookie.
          </li>
        </ul>
        <p>
          L&apos;unico strumento che chiede il consenso è <b>Microsoft Clarity</b>. La tua scelta vale 6 mesi e la cambi quando vuoi con
          &quot;Preferenze cookie&quot; in fondo a ogni pagina.
        </p>
      </Section>

      <Section title="Dove stanno i dati">
        <ul>
          <li>
            <b>Supabase</b> (database, foto, accessi e profili): server in Irlanda, nell&apos;Unione Europea.
          </li>
          <li>
            <b>Google</b>: le email dell&apos;account partono da Gmail; e, solo se scegli &quot;Continua con Google&quot;, per l&apos;accesso vale
            anche l&apos;informativa di Google. Google aderisce al Data Privacy Framework tra Unione Europea e Stati Uniti.
          </li>
          <li>
            <b>Vercel</b> (sito e statistiche delle visite) e <b>Microsoft</b> (Clarity): aziende statunitensi che aderiscono al Data Privacy
            Framework tra Unione Europea e Stati Uniti.
          </li>
        </ul>
        <p>Non vendiamo e non cediamo i dati a nessuno.</p>
      </Section>

      <Section title="Per quanto tempo">
        <p>
          Teniamo i dati finché servono allo scopo per cui li abbiamo raccolti: i messaggi della chat restano con la partita, il feedback finché lo
          gestiamo, le iscrizioni alle notifiche finché non le spegni, il profilo finché non lo elimini. Dal tuo profilo puoi eliminare
          l&apos;account in qualsiasi momento: cancelliamo subito email, soprannome e quello che hai fatto sul sito. Su richiesta cancelliamo
          prima anche il resto.
        </p>
      </Section>

      <Section title="I tuoi diritti">
        <p>
          Puoi chiedere di vedere i tuoi dati, correggerli, cancellarli, limitarne l&apos;uso, opporti, riceverne una copia e ritirare il consenso
          quando vuoi. Scrivi a {mail}: rispondiamo entro 30 giorni. Se pensi che i tuoi dati siano trattati male puoi rivolgerti al{" "}
          <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer" className="text-text underline underline-offset-2">
            Garante per la protezione dei dati personali
          </a>
          .
        </p>
        <p>
          Per registrarsi bisogna avere almeno 14 anni. Chi ha meno di 14 anni può scrivere in chat, giocare online o mandare feedback solo con il permesso di
          un genitore.
        </p>
      </Section>

      <p className="mt-10 text-sm text-muted">
        Hai un&apos;idea o hai trovato un problema sul sito?{" "}
        <Link href="/feedback" className="text-text underline underline-offset-2">
          Scrivici
        </Link>
        .
      </p>
    </div>
  );
}
