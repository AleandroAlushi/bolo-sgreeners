import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginPanel } from "@/components/account/login-panel";
import { LoadingBlock } from "@/components/loading";
import { getAccount, safeNext } from "@/lib/account/session";

export const metadata: Metadata = {
  title: "Accedi",
  description: "Entra o registrati sul sito dei Bolo Sgreeners con Google o con email e password.",
  robots: { index: false },
};

const ERRORS: Record<string, string> = {
  google: "L'accesso con Google non è andato a buon fine: riprova.",
  link: "Il link non è valido o è scaduto: rifai la richiesta.",
  configurazione: "Il sito non è collegato al database: riprova più tardi.",
};

async function Panel({ searchParams }: { searchParams: PageProps<"/accedi">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (await getAccount()) redirect(next);
  const error = typeof sp.errore === "string" ? ERRORS[sp.errore] : undefined;
  return <LoginPanel next={next} error={error} />;
}

export default function LoginPage({ searchParams }: PageProps<"/accedi">) {
  return (
    <div className="mx-auto max-w-sm py-6">
      <p className="eyebrow text-secondary">Il tuo profilo Sgreeners</p>
      <h1 className="display mt-1 text-5xl leading-none">Accedi</h1>
      <p className="mb-6 mt-3 text-muted">Con un profilo potrai partecipare ai pronostici delle partite.</p>
      <Suspense fallback={<LoadingBlock rows={4} />}>
        <Panel searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
