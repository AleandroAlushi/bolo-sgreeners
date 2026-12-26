"use client";

import { useState, type ReactNode } from "react";
import { link, myName, saveName, share } from "@/lib/tiro/online";

/** Il nome con cui ti vedono gli altri. Si ricorda sul telefono. */
export function NameForm({ button, busy, onGo, children }: { button: string; busy: boolean; onGo(name: string): void; children?: ReactNode }) {
  const [name, setName] = useState(myName);
  const ok = name.trim().length >= 2;
  return (
    <form
      className="tiro-nome"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok || busy) return;
        saveName(name);
        onGo(name.trim());
      }}
    >
      <label htmlFor="tiro-nome">Il tuo nome</label>
      <input id="tiro-nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} autoComplete="nickname" placeholder="Come ti chiamano in campo" />
      {children}
      <button type="submit" className="bottone" disabled={!ok || busy}>
        {busy ? "Un attimo…" : button}
      </button>
      <p className="tiro-variante">Il nome si vede nelle sfide e in classifica.</p>
    </form>
  );
}

export function ShareButton({ kind, id, text, label }: { kind: "sfida" | "bolo"; id: string; text: string; label: string }) {
  const [state, setState] = useState<"" | "copiato" | "no">("");
  const url = link(kind, id);
  return (
    <div className="tiro-condividi">
      <button
        type="button"
        className="bottone"
        onClick={async () => {
          const r = await share(text, url);
          setState(r === "copiato" ? "copiato" : r === "no" ? "no" : "");
        }}
      >
        {state === "copiato" ? "Link copiato" : label}
      </button>
      {state === "no" && <input readOnly value={url} aria-label="Link da mandare" onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}
