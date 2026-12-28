"use client";

import { startTransition, useActionState, useEffect, type ReactNode } from "react";
import type { ActionState } from "@/lib/admin/forms";
import { DoneButton, useDone } from "../done-button";
import { cx } from "../ui";

type Action = (prev: ActionState | null, fd: FormData) => Promise<ActionState>;

/**
 * Form collegato a una server action: mostra esito e disabilita i campi durante l'invio.
 * L'azione viene invocata da onSubmit (non da `action`) così React non svuota i campi:
 * dopo un errore l'utente ritrova quello che aveva scritto.
 */
export function ActionForm({ action, children, className, submitLabel = "Salva", encType }: { action: Action; children: ReactNode; className?: string; submitLabel?: string; encType?: "multipart/form-data" }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [done, showDone] = useDone();
  useEffect(() => {
    if (state?.ok) showDone();
  }, [state, showDone]);
  const reloadTo = state?.ok ? state.reloadTo : undefined;
  useEffect(() => {
    // navigazione completa, non del router: nessuna pagina in cache scaricata prima dell'azione
    if (reloadTo) window.location.replace(reloadTo);
  }, [reloadTo]);
  return (
    <form
      className={cx("space-y-3", className)}
      encType={encType}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      <fieldset disabled={pending} className="space-y-3">
        {children}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <DoneButton type="submit" done={done && !pending} doneLabel="Fatto" quiet disabled={pending} className="bottone !mx-0 disabled:opacity-50">
          {pending ? "Salvataggio…" : submitLabel}
        </DoneButton>
        {state && (
          <p role="status" className={cx("text-sm", state.ok ? "text-win" : "text-loss")}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

export function ConfirmButton({ children, message, className }: { children: ReactNode; message: string; className?: string }) {
  return (
    <button
      type="submit"
      className={cx("tasto-piccolo text-loss", className)}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
