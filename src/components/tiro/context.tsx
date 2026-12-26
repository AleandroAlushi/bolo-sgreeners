"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type RefObject } from "react";
import { freshSave, type Player, type Save } from "@/game/tiro/career";
import type { Game, ShotInfo } from "@/game/tiro/game";
import type { Grade } from "@/game/tiro/sim";
import { onSave, readSave } from "@/game/tiro/save";

export type Screen = "menu" | "giocatore" | "campetti" | "migliora" | "spogliatoio" | "negozio" | "carriera" | "bolo" | "sfida" | "classifica";

/** quello che la schermata aperta vuole sapere dal campo */
export interface Listener {
  shot?(grade: Grade, s: Pick<ShotInfo, "d" | "a" | "held">): void;
  result?(s: ShotInfo): void;
  ready?(): void;
}
export interface Tiro {
  game: Game;
  players: Player[];
  /** chi si è scelto; null la prima volta */
  player: Player | null;
  go(s: Screen): void;
  listenerRef: RefObject<Listener>;
  /** veste chi tira: la maglia di un giocatore e gli oggetti di chi gioca */
  dress(who: 0 | 1, p: Player): Promise<void>;
  /** porta il focus sul campo: da lì la barra spaziatrice tira */
  focus(): void;
  /** se c'è una frase, uscire con la X la chiede prima */
  leaveRef: RefObject<string | null>;
  /** parola grande sotto il segnapunti */
  say(text: string, tone: "bene" | "male" | "oro", small?: string): void;
}
export const TiroContext = createContext<Tiro | null>(null);
export const useTiro = () => useContext(TiroContext)!;

const empty = freshSave();
export const useSave = (): Save => useSyncExternalStore(onSave, readSave, () => empty);

/** Ascolta il campo finché la schermata è aperta. */
export function useCourt(l: Listener) {
  const { listenerRef } = useTiro();
  useEffect(() => {
    listenerRef.current = l;
  });
  useEffect(
    () => () => {
      listenerRef.current = {};
    },
    [listenerRef],
  );
}
