import Link from "next/link";
import type { ReactNode } from "react";
import { Room } from "@/components/scene/room";

/** Il guscio dell'area admin: la stessa stanza del sito, con la testata "Sgreeners Admin". */
export function AdminShell({ menu, children }: { menu?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="testata pt-safe sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-1.5">
            {menu}
            <Link href="/admin" className="display pt-0.5 text-2xl leading-none">
              Sgreeners <span className="text-primary">Admin</span>
            </Link>
          </div>
          <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-muted hover:text-text">
            Vai al sito
          </Link>
        </div>
      </header>
      <div className="palazzetto">
        <div className="fondale" aria-hidden />
        <Room />
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</div>
      </div>
    </>
  );
}
